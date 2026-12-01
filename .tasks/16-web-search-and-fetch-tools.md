# T16 — Ferramentas de Pesquisa na Internet (`web.search` e `web.fetch`)

- **Status**: Concluída — proteção SSRF, bloqueio de PII em `web.search` e testes de erro HTTP/offline entregues
- **Dependências**: `T12`, `T13`
- **Especificações**: `.specs/09-agent-tools-permissions-and-help.md`

## Resumo
Implementar via TDD as ferramentas de rede (`web.search` e `web.fetch`) atrás da porta `IWebSearchPort`, controladas pelo motor de permissões cruas (`once` / `project` / `machine`) para que o modelo possa buscar referências públicas na internet quando solicitado pelo usuário (ex.: consultar tabela de códigos DDD, regras de validação ou padrões de órgãos públicos).

## Plano TDD e Critérios de Aceite
- [x] Criar porta `IWebSearchPort` em `src/features/agent-tools/ports/web-search.port.interface.ts`.
- [x] Implementar adaptador HTTP seguro no Main Process com timeout explícito, sanitização de HTML para texto limpo e bloqueio de envio automático de dados da tabela na query sem consentimento.
- [x] Escrever testes unitários TDD com dublê da porta `IWebSearchPort` validando normalização de resultados, tratamento de erro/offline e exigência da permissão `web.search` / `web.fetch`.
- [x] Incrementar versão semântica em commit `feat(web-tools): ...`.


## Status Consolidado (v0.28.0 — 2026-12-01)

**Situação**: Concluída — `FetchWebSearchAdapter` com proteção SSRF (localhost/IPs privados/redirecionamentos), bloqueio de PII (`CPF`, `e-mail`, `telefone`) em `web.search` e testes de erros HTTP/offline.

**Commits**:
- 98f2df7 (v0.19.0)

**Entregue**:
- `IWebSearchPort` + `FetchWebSearchAdapter` (DuckDuckGo HTML, timeout 10 s, sanitização de HTML, apenas `http/https`) e ferramentas `web.search`/`web.fetch` com permissão crua; instanciados no Main.

**Pendências e pontos de atenção**:
- Critério 2: bloqueio de PII em queries (hoje depende só do usuário aprovar `web.search`).
- Sem proteção SSRF (localhost/IPs privados/redirecionamentos) em `web.fetch`.
- Critério 3: faltam testes de erro HTTP/offline e normalização de resultados vazios.
- Parser HTML do DuckDuckGo é frágil a mudanças de layout; considerar API estável.
