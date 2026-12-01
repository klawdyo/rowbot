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

/**
 * Extrai a(s) chave(s) crua(s) de permissão de um comando shell ignorando flags e argumentos, sem permitir bypass por encadeamento.
 */
export function extractShellPermissionKeys(rawCommand: string): string[] {
  // Separa pipelines e comandos encadeados para exigir aprovação de cada comando base distinto
  const segments = splitShellSegments(rawCommand);
  const keys = new Set<string>();

  for (const segment of segments) {
    const executable = extractExecutableToken(segment);
    if (executable) {
      keys.add(`shell:${executable}`);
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
