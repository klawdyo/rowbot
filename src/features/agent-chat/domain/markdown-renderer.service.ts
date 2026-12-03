import DOMPurify from 'dompurify';
import { Marked, type Tokens } from 'marked';

const ALLOWED_MARKDOWN_TAGS = [
  'p',
  'br',
  'strong',
  'b',
  'em',
  'i',
  'del',
  's',
  'code',
  'pre',
  'blockquote',
  'ul',
  'ol',
  'li',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'a',
  'hr',
  'table',
  'thead',
  'tbody',
  'tr',
  'th',
  'td',
];

const ALLOWED_MARKDOWN_ATTRS = ['href', 'title', 'target', 'rel'];

const SAFE_LINK_PROTOCOLS = new Set(['http:', 'https:', 'mailto:']);

/**
 * Escapa caracteres HTML brutos para impedir renderização de tags arbitrárias vindas do Markdown.
 */
function escapeRawHtml(value: string): string {
  // Substitui delimitadores HTML por entidades seguras
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Verifica se a URL de um link Markdown utiliza protocolo seguro permitido.
 */
function isSafeLinkHref(href: string | null | undefined): boolean {
  // Rejeita URLs vazias ou apenas com espaços
  if (!href || href.trim().length === 0) {
    return false;
  }

  const trimmed = href.trim();

  // Permite âncoras locais ou caminhos relativos simples sem esquema
  if (trimmed.startsWith('#') || trimmed.startsWith('/')) {
    return true;
  }

  // Valida o protocolo contra a lista branca permitida
  try {
    const parsed = new URL(trimmed);
    return SAFE_LINK_PROTOCOLS.has(parsed.protocol);
  } catch {
    return false;
  }
}

const chatMarkedInstance = new Marked({
  gfm: true,
  breaks: true,
  renderer: {
    // Escapa qualquer HTML bruto embutido no texto Markdown
    html({ text }: Tokens.HTML | Tokens.Tag): string {
      return escapeRawHtml(text);
    },
    // Renderiza links apenas com protocolos seguros e atributos de isolamento
    link({ href, title, tokens }: Tokens.Link): string {
      const innerText = this.parser.parseInline(tokens);
      if (!isSafeLinkHref(href)) {
        return innerText;
      }

      const safeHref = escapeRawHtml(href);
      const titleAttr = title ? ` title="${escapeRawHtml(title)}"` : '';
      return `<a href="${safeHref}"${titleAttr} target="_blank" rel="noopener noreferrer">${innerText}</a>`;
    },
  },
});

/**
 * Converte uma string em Markdown (GFM) para HTML sanitizado pronto para exibição segura no chat.
 */
export function renderChatMarkdown(rawMarkdown: string): string {
  // Evita processamento quando a mensagem está vazia ou contém apenas espaços
  if (!rawMarkdown || rawMarkdown.trim().length === 0) {
    return '';
  }

  // Converte o conteúdo Markdown de forma síncrona respeitando quebras de linha, tabelas GFM e bloqueio de HTML bruto
  const rawHtml = chatMarkedInstance.parse(rawMarkdown, { async: false });

  // Retorna o HTML já seguro quando o ambiente não possui DOM para o DOMPurify
  if (!DOMPurify.isSupported) {
    return rawHtml;
  }

  // Aplica DOMPurify como segunda camada de defesa no navegador/Electron
  return DOMPurify.sanitize(rawHtml, {
    ALLOWED_TAGS: ALLOWED_MARKDOWN_TAGS,
    ALLOWED_ATTR: ALLOWED_MARKDOWN_ATTRS,
    ALLOW_DATA_ATTR: false,
  });
}
