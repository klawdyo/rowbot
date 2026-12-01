# T17 — Botão de Ajuda e Índice Interativo de Ferramentas e Permissões (`/impeccable`)

- **Status**: Pendente
- **Dependências**: `T12`, `T13`, `T14`, `T15`, `T16`
- **Especificações**: `.specs/08-ui-ux-and-branding.md`, `.specs/09-agent-tools-permissions-and-help.md`

## Resumo
Adicionar o **botão de Ajuda (`?`)** na Title Bar / Activity Bar (atalho `F1`) abrindo um painel pesquisável auto-gerado a partir do `IToolRegistryPort`, documentando todas as ferramentas que o Extract fornece ao modelo (o que fazem, exemplos práticos em PT-BR, escopo de privacidade local/máquina/rede) e permitindo gerenciar/revogar permissões de projeto e de máquina em 1 clique.

## Plano TDD e Critérios de Aceite
- [ ] Criar store `useToolsHelpStore` e componente `ToolsHelpDrawer.vue` na feature `agent-tools`.
- [ ] Consumir dinamicamente a lista de ferramentas do `IToolRegistryPort` via IPC (nunca lista estática duplicada manualmente).
- [ ] Exibir busca instantânea, filtros por categoria (Tabelas & Formatação, Projetos & Cache, Máquina & Arquivos, Pesquisa Web, Permissões Ativas), exemplos copiáveis/clicáveis para testar no chat e controle direto de revogação de permissões (`project` / `machine`).
- [ ] Escrever testes unitários da store/componente (busca, filtro por categoria, revogação de permissão).
- [ ] **Obrigatório**: validar a nova tela/drawer com `/impeccable` (inspeção visual temas claro/escuro, `impeccable detect --json`, finish review e atualização de `DESIGN.md`).
- [ ] Incrementar versão semântica em commit `feat(tools-help): ...`.
