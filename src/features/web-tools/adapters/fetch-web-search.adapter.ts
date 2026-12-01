import type {
  IWebFetchDocument,
  IWebSearchItem,
  IWebSearchPort,
} from '../ports/web-search.port.interface';

/**
 * Remove scripts, estilos e tags HTML convertendo uma página em texto limpo legível.
 */
export function stripHtmlToReadableText(rawHtml: string): string {
  // Descarta blocos não textuais (script, style, noscript) antes de remover marcações HTML
  return rawHtml
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Extrai títulos, URLs limpas e resumos da resposta HTML simplificada do DuckDuckGo.
 */
export function parseDuckDuckGoHtmlResults(html: string, maxResults = 5): IWebSearchItem[] {
  // Captura âncoras de resultados e seus respectivos trechos de descrição
  const results: IWebSearchItem[] = [];
  const linkPattern = /<a[^>]*class="[^"]*result__a[^"]*"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi;
  const snippetPattern = /<a[^>]*class="[^"]*result__snippet[^"]*"[^>]*>([\s\S]*?)<\/a>/gi;

  const snippets: string[] = [];
  let snippetMatch: RegExpExecArray | null = snippetPattern.exec(html);
  while (snippetMatch) {
    snippets.push(stripHtmlToReadableText(snippetMatch[1]));
    snippetMatch = snippetPattern.exec(html);
  }

  let match: RegExpExecArray | null = linkPattern.exec(html);
  let idx = 0;
  while (match && results.length < maxResults) {
    const rawHref = match[1];
    const title = stripHtmlToReadableText(match[2]);
    let cleanUrl = rawHref;

    // Decodifica redirecionamentos uddg do DuckDuckGo quando presentes
    const uddgMatch = rawHref.match(/[?&]uddg=([^&]+)/);
    if (uddgMatch) {
      try {
        cleanUrl = decodeURIComponent(uddgMatch[1]);
      } catch {
        cleanUrl = rawHref;
      }
    }

    if (title && cleanUrl) {
      results.push({
        title,
        url: cleanUrl,
        snippet: snippets[idx] ?? '',
      });
    }
    idx += 1;
    match = linkPattern.exec(html);
  }

  return results;
}

/**
 * Implementa busca na internet e leitura HTTP/HTTPS com timeout, validação de protocolo e sanitização de HTML.
 */
export class FetchWebSearchAdapter implements IWebSearchPort {
  private readonly fetchImpl: typeof fetch;

  /**
   * Permite injetar uma implementação customizada de fetch em testes mantendo globalThis.fetch como padrão.
   */
  constructor(customFetch?: typeof fetch) {
    // Armazena a função de requisição HTTP injetada ou nativa do Node/Electron
    this.fetchImpl = customFetch ?? globalThis.fetch;
  }

  /**
   * Realiza busca web via endpoint HTML do DuckDuckGo respeitando timeout e limite de resultados.
   */
  public async search(query: string, maxResults = 5): Promise<IWebSearchItem[]> {
    const encoded = encodeURIComponent(query.trim());
    const endpoint = `https://html.duckduckgo.com/html/?q=${encoded}`;

    const response = await this.fetchImpl(endpoint, {
      method: 'GET',
      headers: {
        'User-Agent': 'ExtractDesktop/1.0 (https://localhost)',
        'Accept-Language': 'pt-BR,pt;q=0.9,en;q=0.7',
      },
      signal: AbortSignal.timeout(10_000),
    });

    if (!response.ok) {
      throw new Error(`Falha na pesquisa web (HTTP ${response.status}).`);
    }

    const html = await response.text();
    return parseDuckDuckGoHtmlResults(html, Math.max(1, Math.min(10, maxResults)));
  }

  /**
   * Baixa uma página HTTP/HTTPS autorizada, remove scripts/tags HTML e retorna texto limpo limitado.
   */
  public async fetchPage(url: string, maxChars = 12_000): Promise<IWebFetchDocument> {
    // Valida protocolo para impedir acesso a esquemas locais (file://, javascript:, etc.)
    const parsed = new URL(url);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      throw new Error(`Protocolo não permitido em web.fetch: ${parsed.protocol}`);
    }

    const response = await this.fetchImpl(parsed.toString(), {
      method: 'GET',
      headers: {
        'User-Agent': 'ExtractDesktop/1.0',
      },
      signal: AbortSignal.timeout(10_000),
    });

    const rawBody = await response.text();
    const titleMatch = rawBody.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    const title = titleMatch ? stripHtmlToReadableText(titleMatch[1]) : parsed.hostname;
    const cleanText = stripHtmlToReadableText(rawBody);
    const truncated = cleanText.length > maxChars;

    return {
      url: parsed.toString(),
      status: response.status,
      title,
      contentText: truncated ? cleanText.slice(0, maxChars) : cleanText,
      truncated,
    };
  }
}
