// Versionamento semântico cronológico e geração de notas de release a partir de Conventional Commits.
// Sem dependências externas: utiliza apenas `git` via child_process.

import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// Política do Rowbot: na fase inicial não utilizamos commits de breaking change (major permanece 0)
export const BREAKING = 'none';

export const TYPES = [
  'feat',
  'fix',
  'perf',
  'refactor',
  'docs',
  'style',
  'test',
  'build',
  'ci',
  'chore',
  'revert',
];

// Títulos das seções do changelog em PT-BR, na ordem de exibição na GitHub Release
export const SECTIONS = [
  ['breaking', 'Mudanças incompatíveis'],
  ['feat', 'Novidades'],
  ['fix', 'Correções'],
  ['perf', 'Desempenho'],
  ['refactor', 'Refatoração'],
  ['docs', 'Documentação'],
  ['test', 'Testes'],
  ['build', 'Build'],
  ['ci', 'CI'],
  ['style', 'Estilo'],
  ['chore', 'Manutenção'],
  ['revert', 'Reversões'],
];

const SUBJECT_PATTERN = /^([a-z]+)(?:\(([^)\s]+)\))?(!)?: (\S.*)$/;
const SEMVER_PATTERN = /^(\d+)\.(\d+)\.(\d+)$/;
const TAG_PATTERN = /^v(\d+\.\d+\.\d+)$/;

/**
 * Interpreta um commit bruto no padrão Conventional Commits retornando tipo, escopo, descrição e validade.
 */
export function parseCommit(commit) {
  // Verifica correspondência com o formato padrão "<tipo>(<escopo opcional>): <descrição>"
  const match = SUBJECT_PATTERN.exec(commit.subject);
  if (!match || !TYPES.includes(match[1])) {
    return { ...commit, valid: false };
  }

  // Detecta eventual marcador de breaking change no cabeçalho ou corpo do commit
  const breaking = Boolean(match[3]) || /^BREAKING[ -]CHANGE: /m.test(commit.body ?? '');
  return {
    ...commit,
    valid: true,
    type: match[1],
    scope: match[2] ?? null,
    breaking,
    desc: match[4],
  };
}

/**
 * Converte uma string semântica "X.Y.Z" em objeto numérico { major, minor, patch }.
 */
export function parseVersion(version) {
  // Rejeita strings fora do formato semântico estrito
  const match = SEMVER_PATTERN.exec(version);
  if (!match) {
    throw new Error(`Versão inválida: ${version}`);
  }
  return { major: Number(match[1]), minor: Number(match[2]), patch: Number(match[3]) };
}

/**
 * Formata um objeto { major, minor, patch } de volta para a string "X.Y.Z".
 */
export function fmtVersion(version) {
  // Concatena os três componentes numéricos separados por ponto
  return `${version.major}.${version.minor}.${version.patch}`;
}

/**
 * Determina o incremento semântico ('major' | 'minor' | 'patch' | null) provocado por um commit interpretado.
 */
export function bumpOf(parsedCommit, breakingMode = BREAKING) {
  // Ignora commits inválidos ou que não alteram a versão
  if (!parsedCommit.valid) {
    return null;
  }
  if (parsedCommit.breaking && breakingMode !== 'none') {
    return breakingMode;
  }
  if (parsedCommit.type === 'feat') {
    return 'minor';
  }
  if (parsedCommit.type === 'fix') {
    return 'patch';
  }
  return null;
}

/**
 * Calcula a próxima versão aplicando sequencialmente cada commit em ordem cronológica (mais antigo → mais novo).
 */
export function nextVersion(base, commits, breakingMode = BREAKING) {
  // Inicializa o acumulador com a versão base
  const current = parseVersion(base);

  // Aplica cada commit individualmente para preservar a conferência cronológica estrita
  for (const commit of commits) {
    const bump = bumpOf(parseCommit(commit), breakingMode);
    if (bump === 'major') {
      current.major += 1;
      current.minor = 0;
      current.patch = 0;
    } else if (bump === 'minor') {
      current.minor += 1;
      current.patch = 0;
    } else if (bump === 'patch') {
      current.patch += 1;
    }
  }

  return fmtVersion(current);
}

/**
 * Retorna a lista de commits que não seguem Conventional Commits para diagnóstico informativo.
 */
export function invalidCommits(commits) {
  // Filtra apenas commits marcados como inválidos pelo parser
  return commits.map(parseCommit).filter((parsed) => !parsed.valid);
}

/**
 * Encontra a maior versão semântica vX.Y.Z em uma lista de nomes de tags Git.
 */
export function lastVersion(tags) {
  // Extrai versões válidas e ordena da maior para a menor
  const versions = tags
    .map((tag) => TAG_PATTERN.exec(tag)?.[1])
    .filter(Boolean)
    .sort((a, b) => {
      const parsedA = parseVersion(a);
      const parsedB = parseVersion(b);
      return (
        parsedB.major - parsedA.major ||
        parsedB.minor - parsedA.minor ||
        parsedB.patch - parsedA.patch
      );
    });
  return versions[0] ?? null;
}

/**
 * Gera notas de release em Markdown agrupadas por seção em PT-BR com escopo e hash curto de cada commit.
 */
export function generateNotes(commits, version, date = null) {
  // Interpreta e filtra apenas commits válidos
  const parsedList = commits.map(parseCommit).filter((parsed) => parsed.valid);
  const groups = new Map();

  // Agrupa commits por tipo preservando a ordem cronológica original
  for (const parsed of parsedList) {
    if (parsed.breaking && BREAKING !== 'none') {
      groups.set('breaking', [...(groups.get('breaking') ?? []), parsed]);
    }
    groups.set(parsed.type, [...(groups.get(parsed.type) ?? []), parsed]);
  }

  // Monta o cabeçalho e as seções não vazias na ordem definida em SECTIONS
  const heading = `## v${version}${date ? ` (${date})` : ''}`;
  const lines = [heading];
  for (const [key, title] of SECTIONS) {
    const items = groups.get(key);
    if (!items) {
      continue;
    }
    lines.push('', `### ${title}`, '');
    for (const item of items) {
      const scope = item.scope ? `**${item.scope}:** ` : '';
      const shortHash = item.hash ? ` (${item.hash.slice(0, 7)})` : '';
      lines.push(`- ${scope}${item.desc}${shortHash}`);
    }
  }

  // Fallback limpo quando não houver commits convencionais no intervalo
  if (lines.length === 1) {
    lines.push('', 'Sem mudanças relevantes.');
  }

  return `${lines.join('\n')}\n`;
}

/**
 * Substitui o campo "version" em um arquivo JSON mantendo indentação de 2 espaços e quebra final.
 */
export function setJsonVersion(text, version) {
  // Analisa o JSON original, sobrescreve apenas o campo version e reserializa formatado
  return `${JSON.stringify({ ...JSON.parse(text), version }, null, 2)}\n`;
}

/**
 * Interpreta a saída de `git log` delimitada pelos separadores \x1f (campo) e \x1e (registro).
 */
export function parseLog(rawOutput) {
  // Divide em registros individuais e extrai hash, parents, subject e body
  return rawOutput
    .split('\x1e')
    .map((record) => record.replace(/^\n/, ''))
    .filter((record) => record.trim())
    .map((record) => {
      const [hash, parents, subject, body] = record.split('\x1f');
      return {
        hash,
        parents: parents ? parents.split(' ') : [],
        subject,
        body,
      };
    });
}

/**
 * Executa um comando git síncrono retornando a saída em UTF-8.
 */
function runGit(...args) {
  // Invoca o executável git diretamente sem shell intermediário
  return execFileSync('git', args, { encoding: 'utf8', maxBuffer: 64 << 20 });
}

/**
 * Lê os commits de um intervalo Git em ordem cronológica (mais antigo → mais novo).
 */
function readLog(range) {
  // Usa caracteres de controle ASCII para evitar colisões com o texto dos commits
  const format = '%H%x1f%P%x1f%s%x1f%b%x1e';
  const args = ['log', '--reverse', `--format=${format}`];
  return parseLog(runGit(...(range ? [...args, range] : [...args, 'HEAD'])));
}

/**
 * Coleta a última versão tagueada alcançável a partir do HEAD e todos os commits desde ela.
 */
function loadGitContext() {
  // Lista tags v* já mescladas no histórico do HEAD atual
  const tags = runGit('tag', '--merged', 'HEAD', '--list', 'v*')
    .split('\n')
    .filter(Boolean);
  const base = lastVersion(tags);
  return {
    base: base ?? '0.0.0',
    commits: readLog(base ? `v${base}..HEAD` : null),
  };
}

/**
 * Aplica uma versão semântica no package.json do Rowbot.
 */
function applyVersionToManifest(version) {
  // Lê, atualiza e grava o package.json preservando as demais propriedades
  const updated = setJsonVersion(readFileSync('package.json', 'utf8'), version);
  writeFileSync('package.json', updated, 'utf8');
}

/**
 * Ponto de entrada CLI: suporta os subcomandos base, next, notes, check <range> e apply <X.Y.Z>.
 */
function main(argv) {
  const [command, arg] = argv;
  if (command === 'next') {
    const { base, commits } = loadGitContext();
    console.log(nextVersion(base, commits));
  } else if (command === 'base') {
    console.log(loadGitContext().base);
  } else if (command === 'notes') {
    const { base, commits } = loadGitContext();
    const today = new Date().toISOString().slice(0, 10);
    process.stdout.write(generateNotes(commits, nextVersion(base, commits), today));
  } else if (command === 'check') {
    if (!arg) {
      throw new Error('Uso: version.mjs check <range>');
    }
    const invalid = invalidCommits(readLog(arg));
    for (const item of invalid) {
      console.log(`Ignorado: ${item.hash.slice(0, 7)} ${item.subject}`);
    }
    console.log(`${invalid.length} commit(s) fora do padrão (ignorados no cálculo e nas notas).`);
  } else if (command === 'apply') {
    if (!SEMVER_PATTERN.test(arg ?? '')) {
      throw new Error('Uso: version.mjs apply X.Y.Z');
    }
    applyVersionToManifest(arg);
  } else {
    console.error('Uso: version.mjs next | base | notes | check <range> | apply X.Y.Z');
    process.exit(2);
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main(process.argv.slice(2));
}
