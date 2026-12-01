import type { IToolRegistryPort } from '../../agent-tools/ports/tool-registry.port.interface';
import type { IWebToolsDeps } from './web-tools-deps.interface';

/**
 * Registra as ferramentas web.search e web.fetch protegidas pelo motor de permissões cruas.
 */
export function registerWebTools(registry: IToolRegistryPort, deps: IWebToolsDeps): void {
  // 1. Pesquisa web com chave crua web.search
  registry.register<{ query: string; maxResults?: number }>({
    id: 'web.search',
    title: 'Pesquisar na internet',
    category: 'web',
    privacy: 'internet',
    description:
      'Executa uma pesquisa na internet para consultar domínios institucionais, formatos de documentos ou referências externas.',
    requiresPermission: true,
    permissionKeyHint: 'web.search',
    parameters: [
      { name: 'query', type: 'string', required: true, description: 'Consulta de pesquisa desejada.' },
      { name: 'maxResults', type: 'number', required: false, description: 'Quantidade máxima de resultados (1 a 10).' },
    ],
    examplePrompts: [
      'Pesquisar na internet o domínio oficial de e-mail do IFRN',
      'Buscar na web a tabela de DDDs válidos do Rio Grande do Norte',
    ],
    formatActionPreview: (args) => `Pesquisar na web: "${String(args.query)}"`,
    execute: async (args) => {
      const items = await deps.webSearch.search(
        String(args.query),
        typeof args.maxResults === 'number' ? args.maxResults : 5,
      );
      return {
        ok: true,
        status: 'executed',
        summary: `${items.length} resultado(s) retornado(s) para "${String(args.query)}".`,
        stepLabel: `web.search (${items.length} resultados)`,
        data: items,
      };
    },
  });

  // 2. Leitura sanitizada de página web com chave crua web.fetch
  registry.register<{ url: string; maxChars?: number }>({
    id: 'web.fetch',
    title: 'Ler conteúdo de página web',
    category: 'web',
    privacy: 'internet',
    description:
      'Baixa uma página HTTP/HTTPS pública, remove scripts e tags HTML e devolve o texto limpo para consulta.',
    requiresPermission: true,
    permissionKeyHint: 'web.fetch',
    parameters: [
      { name: 'url', type: 'string', required: true, description: 'Endereço HTTP ou HTTPS da página.' },
      { name: 'maxChars', type: 'number', required: false, description: 'Limite máximo de caracteres retornados.' },
    ],
    examplePrompts: ['Ler a página oficial do edital em https://portal.ifrn.edu.br'],
    formatActionPreview: (args) => `Ler URL: ${String(args.url)}`,
    execute: async (args) => {
      const doc = await deps.webSearch.fetchPage(
        String(args.url),
        typeof args.maxChars === 'number' ? args.maxChars : 12_000,
      );
      return {
        ok: doc.status >= 200 && doc.status < 400,
        status: doc.status >= 200 && doc.status < 400 ? 'executed' : 'error',
        summary: `Página "${doc.title}" lida (HTTP ${doc.status}, ${doc.contentText.length} caracteres).`,
        stepLabel: `web.fetch (HTTP ${doc.status})`,
        data: doc,
      };
    },
  });
}
