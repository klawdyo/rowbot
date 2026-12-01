/**
 * Divide uma linha de comando shell em segmentos separados por operadores de encadeamento respeitando aspas.
 */
function splitShellSegments(rawCommand: string): string[] {
  const segments: string[] = [];
  let current = '';
  let quoteChar: '"' | "'" | null = null;

  // Percorre caractere a caractere para não dividir operadores dentro de strings entre aspas
  for (let i = 0; i < rawCommand.length; i += 1) {
    const ch = rawCommand[i];
    const next = rawCommand[i + 1] ?? '';

    if (quoteChar) {
      if (ch === quoteChar) {
        quoteChar = null;
      }
      current += ch;
      continue;
    }

    if (ch === '"' || ch === "'") {
      quoteChar = ch;
      current += ch;
      continue;
    }

    // Detecta operadores compostos &&, || e >>
    if ((ch === '&' && next === '&') || (ch === '|' && next === '|') || (ch === '>' && next === '>')) {
      if (current.trim()) {
        segments.push(current.trim());
      }
      current = '';
      i += 1;
      continue;
    }

    // Detecta operadores simples ;, |, &, > e <
    if (ch === ';' || ch === '|' || ch === '&' || ch === '>' || ch === '<' || ch === '\n') {
      if (current.trim()) {
        segments.push(current.trim());
      }
      current = '';
      continue;
    }

    current += ch;
  }

  if (current.trim()) {
    segments.push(current.trim());
  }

  return segments;
}

/**
 * Extrai o primeiro token executável de um segmento shell ignorando atribuições de variáveis de ambiente.
 */
function extractExecutableToken(segment: string): string | null {
  // Remove redirecionamentos iniciais e quebra por espaços fora de aspas
  const tokens = segment.match(/(?:[^\s"']+|"[^"]*"|'[^']*')+/g) ?? [];

  for (const token of tokens) {
    const unquoted = token.replace(/^["']|["']$/g, '').trim();
    if (!unquoted) {
      continue;
    }
    // Ignora atribuições de ambiente no estilo NODE_ENV=test antes do comando principal
    if (/^[A-Za-z_][A-Za-z0-9_]*=/.test(unquoted)) {
      continue;
    }

    // Extrai apenas o nome base do executável sem caminho ou extensão .exe/.cmd/.bat/.ps1
    const baseName = unquoted
      .split(/[\\/]/)
      .pop()
      ?.replace(/\.(exe|cmd|bat|ps1|sh)$/i, '')
      .toLowerCase();

    return baseName || null;
  }

  return null;
}

const SENSITIVE_SHELL_COMMANDS = new Set([
  'powershell',
  'pwsh',
  'cmd',
  'bash',
  'sh',
  'zsh',
  'node',
  'python',
  'python3',
  'rm',
  'del',
  'rmdir',
  'remove-item',
  'curl',
  'wget',
  'invoke-webrequest',
  'iwr',
  'reg',
  'sc',
  'net',
]);

/**
 * Indica se uma chave crua de shell representa um interpretador ou comando sensível que exige confirmação reforçada (Q03).
 */
export function isSensitiveShellKey(permissionKey: string): boolean {
  if (!permissionKey.startsWith('shell:')) {
    return false;
  }
  const baseCommand = permissionKey.slice('shell:'.length).trim().toLowerCase();
  return SENSITIVE_SHELL_COMMANDS.has(baseCommand) || baseCommand === 'env-expansion';
}

/**
 * Extrai subcomandos aninhados em substituições $(...) e crases (`...`) para impedir bypass oculto.
 */
function extractEmbeddedSubstitutions(rawCommand: string): string[] {
  const embedded: string[] = [];

  // Extrai conteúdo entre crases (`...`)
  const backtickMatches = rawCommand.matchAll(/`([^`]+)`/g);
  for (const match of backtickMatches) {
    if (match[1]?.trim()) {
      embedded.push(match[1].trim());
    }
  }

  // Extrai conteúdo balanceado dentro de $(...)
  for (let i = 0; i < rawCommand.length - 1; i += 1) {
    if (rawCommand[i] === '$' && rawCommand[i + 1] === '(') {
      let depth = 1;
      let j = i + 2;
      while (j < rawCommand.length && depth > 0) {
        if (rawCommand[j] === '(') depth += 1;
        else if (rawCommand[j] === ')') depth -= 1;
        j += 1;
      }
      const inner = rawCommand.slice(i + 2, depth === 0 ? j - 1 : j).trim();
      if (inner) {
        embedded.push(inner);
      }
    }
  }

  return embedded;
}

/**
 * Extrai a(s) chave(s) crua(s) de permissão de um comando shell ignorando flags e argumentos, sem permitir bypass por encadeamento ou substituição.
 */
export function extractShellPermissionKeys(rawCommand: string): string[] {
  // Separa pipelines e comandos encadeados para exigir aprovação de cada comando base distinto
  const segments = splitShellSegments(rawCommand);
  const keys = new Set<string>();

  for (const segment of segments) {
    const executable = extractExecutableToken(segment);
    if (executable) {
      // Sinaliza expansão de variável de ambiente (%VAR% ou $env:VAR) como chave específica
      if (/^%[^%]+%$/.test(executable) || /^\$env:/i.test(executable)) {
        keys.add('shell:env-expansion');
      } else {
        keys.add(`shell:${executable}`);
      }
    }
  }

  // Sinaliza qualquer expansão de ambiente %VAR% ou $env:VAR presente no comando
  if (/%[A-Za-z_][A-Za-z0-9_]*%/.test(rawCommand) || /\$env:[A-Za-z_][A-Za-z0-9_]*/i.test(rawCommand)) {
    keys.add('shell:env-expansion');
  }

  // Decompõe substituições de comando ($(...) e crases) recursivamente
  for (const subCommand of extractEmbeddedSubstitutions(rawCommand)) {
    for (const subKey of extractShellPermissionKeys(subCommand)) {
      keys.add(subKey);
    }
  }

  // Fallback seguro caso o comando contenha apenas símbolos vazios
  if (keys.size === 0) {
    keys.add('shell:unknown');
  }

  return Array.from(keys);
}

/**
 * Resolve a(s) chave(s) crua(s) de permissão para qualquer ferramenta nativa ou comando de terminal.
 */
export function extractBasePermissionKeys(
  toolId: string,
  args: Record<string, unknown> = {},
): string[] {
  // Para ferramentas de terminal, extrai o(s) comando(s) base (ex.: "ls -l" -> ["shell:ls"])
  if (toolId === 'shell.run_command') {
    return extractShellPermissionKeys(String(args.command ?? ''));
  }

  // Para ferramentas nativas do Extract, a chave crua é o próprio identificador da ferramenta
  return [toolId.trim()];
}
