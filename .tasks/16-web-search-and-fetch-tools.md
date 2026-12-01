# T16 — Ferramentas de Pesquisa na Internet (`web.search` e `web.fetch`)

- **Status**: Pendente
- **Dependências**: `T12`, `T13`
- **Especificações**: `.specs/09-agent-tools-permissions-and-help.md`

## Resumo
Implementar via TDD as ferramentas de rede (`web.search` e `web.fetch`) atrás da porta `IWebSearchPort`, controladas pelo motor de permissões cruas (`once` / `project` / `machine`) para que o modelo possa buscar referências públicas na internet quando solicitado pelo usuário (ex.: consultar tabela de códigos DDD, regras de validação ou padrões de órgãos públicos).

## Plano TDD e Critérios de Aceite
- [ ] Criar porta `IWebSearchPort` em `src/features/agent-tools/ports/web-search.port.interface.ts`.
- [ ] Implementar adaptador HTTP seguro no Main Process com timeout explícito, sanitização de HTML para texto limpo e bloqueio de envio automático de dados da tabela na query sem consentimento.
- [ ] Escrever testes unitários TDD com dublê da porta `IWebSearchPort` validando normalização de resultados, tratamento de erro/offline e exigência da permissão `web.search` / `web.fetch`.
- [ ] Incrementar versão semântica em commit `feat(web-tools): ...`.
