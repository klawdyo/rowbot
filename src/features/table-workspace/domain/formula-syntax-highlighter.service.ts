// Palavras-chave e construtores padrão de JavaScript/TypeScript reconhecidos no editor de fórmulas
const JS_KEYWORDS = new Set([
  'return',
  'const',
  'let',
  'var',
  'if',
  'else',
  'true',
  'false',
  'null',
  'undefined',
  'typeof',
  'instanceof',
  'new',
  'throw',
  'Error',
  'Math',
  'Number',
  'String',
  'Boolean',
  'Date',
  'Array',
]);

// Helpers nativos injetados pelo avaliador de fórmulas do Rowbot
const FORMULA_HELPERS = new Set(['row', 'num', 'str']);

// Expressão regular única para tokenização léxica rápida sem dependências externas
const TOKEN_PATTERN =
  /("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`)|\b(\d+(?:\.\d+)?)\b|\b([A-Za-z_$][A-Za-z0-9_$]*)\b|(===|!==|==|!=|<=|>=|=>|&&|\|\||\?\?|[?:+\-*/%<>!])|([()[\]{},.])/g;

/**
 * Escapa caracteres especiais HTML para renderização segura no overlay colorido do editor.
 */
function escapeHtml(text: string): string {
  // Substitui caracteres reservados de HTML para impedir injeção de tags
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

/**
 * Converte uma expressão JS/TS de fórmula em HTML seguro com classes de destaque sintático leve.
 */
export function highlightFormulaSyntax(source: string): string {
  // Retorna string vazia quando não há código digitado
  if (!source) {
    return '';
  }

  let output = '';
  let lastIndex = 0;

  // Percorre os tokens reconhecidos preservando espaços e texto intermediário escapados
  TOKEN_PATTERN.lastIndex = 0;
  let match: RegExpExecArray | null = TOKEN_PATTERN.exec(source);

  while (match !== null) {
    if (match.index > lastIndex) {
      output += escapeHtml(source.slice(lastIndex, match.index));
    }

    const [fullMatch, stringLit, numberLit, identifier, operator, punctuation] = match;
    const safeToken = escapeHtml(fullMatch);

    if (stringLit !== undefined) {
      output += `<span class="tok-string">${safeToken}</span>`;
    } else if (numberLit !== undefined) {
      output += `<span class="tok-number">${safeToken}</span>`;
    } else if (identifier !== undefined) {
      if (FORMULA_HELPERS.has(identifier)) {
        output += `<span class="tok-helper">${safeToken}</span>`;
      } else if (JS_KEYWORDS.has(identifier)) {
        output += `<span class="tok-keyword">${safeToken}</span>`;
      } else {
        output += `<span class="tok-ident">${safeToken}</span>`;
      }
    } else if (operator !== undefined) {
      output += `<span class="tok-operator">${safeToken}</span>`;
    } else if (punctuation !== undefined) {
      output += `<span class="tok-punct">${safeToken}</span>`;
    } else {
      output += safeToken;
    }

    lastIndex = match.index + fullMatch.length;
    match = TOKEN_PATTERN.exec(source);
  }

  // Acrescenta qualquer trecho final após o último token encontrado
  if (lastIndex < source.length) {
    output += escapeHtml(source.slice(lastIndex));
  }

  return output;
}
