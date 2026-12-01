/**
 * Representa um item retornado por uma pesquisa na internet.
 */
export interface IWebSearchItem {
  title: string;
  url: string;
  snippet: string;
}

/**
 * Representa o texto limpo extraído de uma página web consultada.
 */
export interface IWebFetchDocument {
  url: string;
  status: number;
  title: string;
  contentText: string;
  truncated: boolean;
}

/**
 * Define a porta hexagonal para pesquisas na internet e leitura sanitizada de páginas HTTP/HTTPS.
 */
export interface IWebSearchPort {
  search(query: string, maxResults?: number): Promise<IWebSearchItem[]>;
  fetchPage(url: string, maxChars?: number): Promise<IWebFetchDocument>;
}
