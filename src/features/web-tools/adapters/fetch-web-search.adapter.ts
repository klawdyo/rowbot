import { isCPF } from 'validation-br';
import type {
  IWebFetchDocument,
  IWebSearchItem,
  IWebSearchPort,
} from '../ports/web-search.port.interface';

/**
 * Verifica se um hostname ou IP aponta para rede local, loopback, metadados cloud ou endereço privado (anti-SSRF).
 */
function assertSafePublicUrl(parsed: URL): void {
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error(`Protocolo não permitido em web.fetch: ${parsed.protocol}`);
  }

  const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    host === 'localhost' ||
    host === '0.0.0.0' ||
    host === '::1' ||
    host.endsWith('.local') ||
    host.endsWith('.internal')
  ) {
    throw new Error(`Destino privado/local bloqueado por proteção SSRF: ${parsed.hostname}`);
  }

  // Bloqueia faixas IPv4 privadas, loopback e link-local (incluindo metadados 169.254.169.254)
  const ipv4Match = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4Match) {
    const [, aStr, bStr] = ipv4Match;
    const a = Number(aStr);
    const b = Number(bStr);
    const isPrivate =
      a === 10 ||
      a === 127 ||
      a === 0 ||
      (a === 169 && b === 254) ||
      (a === 192 && b === 168) ||
      (a === 172 && b >= 16 && b <= 31);
    if (isPrivate) {
      throw new Error(`IP privado/local bloqueado por proteção SSRF: ${parsed.hostname}`);
    }
  }

  // Bloqueia faixas IPv6 locais/únicas (fe80::, fc00::, fd00::)
  if (host.startsWith('fe80:') || host.startsWith('fc') || host.startsWith('fd')) {
    throw new Error(`IPv6 privado/local bloqueado por proteção SSRF: ${parsed.hostname}`);
  }
}

/**
 * Bloqueia envio acidental de dados pessoais (CPF válido, e-mail ou telefone) em consultas públicas web.search.
 */
function assertNoPiiInQuery(query: string): void {
  // Detecta endereços de e-mail na consulta
  if (/[^\s@]+@[^\s@]+\.[^\s@]{2,}/.test(query)) {
    throw new Error('Consulta web bloqueada: contém dados pessoais (PII — e-mail).');
  }

  // Detecta possíveis CPFs válidos (11 dígitos com ou sem máscara)
  const cpfCandidates = query.match(/\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b/g) ?? [];
  if (cpfCandidates.some((candidate) => isCPF(candidate))) {
    throw new Error('Consulta web bloqueada: contém dados pessoais (PII — CPF).');
  }

  // Detecta telefones com DDD explícito
  if (/(?:\+?55\s?)?\(\d{2}\)\s?\d{4,5}-?\d{4}/.test(query)) {
    throw new Error('Consulta web bloqueada: contém dados pessoais (PII — telefone).');
  }
}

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
    // Impede vazamento de PII (CPF, e-mail, telefone) em mecanismos de busca externos
    assertNoPiiInQuery(query);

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
    // Valida protocolo e bloqueia endereços locais/privados (proteção SSRF)
    const parsed = new URL(url);
    assertSafePublicUrl(parsed);

    const response = await this.fetchImpl(parsed.toString(), {
      method: 'GET',
      headers: {
        'User-Agent': 'ExtractDesktop/1.0',
      },
      signal: AbortSignal.timeout(10_000),
    });

    // Revalida URL final após eventuais redirecionamentos HTTP
    if (response.url) {
      assertSafePublicUrl(new URL(response.url));
    }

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
