import type { IWebSearchPort } from '../ports/web-search.port.interface';

/**
 * Define as dependências hexagonais injetadas ao registrar as ferramentas de busca e leitura web.
 */
export interface IWebToolsDeps {
  webSearch: IWebSearchPort;
}
