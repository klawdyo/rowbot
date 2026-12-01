# T17 — Botão de Ajuda e Índice Interativo de Ferramentas e Permissões (`/impeccable`)

- **Status**: Concluída com pendências — reverificação visual pós-ajustes e DESIGN.md
- **Dependências**: `T12`, `T13`, `T14`, `T15`, `T16`
- **Especificações**: `.specs/08-ui-ux-and-branding.md`, `.specs/09-agent-tools-permissions-and-help.md`

## Resumo
Adicionar o **botão de Ajuda (`?`)** na Title Bar / Activity Bar (atalho `F1`) abrindo um painel pesquisável auto-gerado a partir do `IToolRegistryPort`, documentando todas as ferramentas que o Extract fornece ao modelo (o que fazem, exemplos práticos em PT-BR, escopo de privacidade local/máquina/rede) e permitindo gerenciar/revogar permissões de projeto e de máquina em 1 clique.

## Plano TDD e Critérios de Aceite
- [x] Criar store `useToolsHelpStore` e componente `ToolsHelpDrawer.vue` na feature `agent-tools`.
- [x] Consumir dinamicamente a lista de ferramentas do `IToolRegistryPort` via IPC (nunca lista estática duplicada manualmente).
- [x] Exibir busca instantânea, filtros por categoria (Tabelas & Formatação, Projetos & Cache, Máquina & Arquivos, Pesquisa Web, Permissões Ativas), exemplos copiáveis/clicáveis para testar no chat e controle direto de revogação de permissões (`project` / `machine`).
- [x] Escrever testes unitários da store/componente (busca, filtro por categoria, revogação de permissão).
- [ ] **Obrigatório**: validar a nova tela/drawer com `/impeccable` (inspeção visual temas claro/escuro, `impeccable detect --json`, finish review e atualização de `DESIGN.md`).
- [x] Incrementar versão semântica em commit `feat(tools-help): ...`.


## Status Consolidado (v0.20.1 — 2026-12-01)

**Situação**: Concluída com pendências — reverificação visual pós-ajustes e DESIGN.md

**Commits**:
- 0585368 (v0.20.0)
- 0cf8f57 (v0.20.1 ajustes da revisão)

**Entregue**:
- Botão `?` na Title Bar e Activity Bar (atalho `F1`), `ToolsHelpDrawer.vue` com busca, abas (Todas/Tabelas/Projetos/Máquina/Web/Permissões), badges de privacidade, exemplos clicáveis (preenchem o chat) e gestão/revogação de permissões.
- Catálogo vem do registry via IPC `extract:list-tools-catalog` (preview usa a mesma fábrica) — sem lista duplicada. Teste da store (busca, filtro, conceder/revogar).
- Revisão `/impeccable` apontou 7 ajustes (accent-color, token de sombra, foco da busca, mono só em chaves, copy, estado do botão de tema, escopo do export) — aplicados em 0.20.1.

**Pendências e pontos de atenção**:
- Critério 5: nova rodada visual e revisão `ship` após as correções.
- Atualizar `DESIGN.md` com a gaveta de Ajuda e o cartão de permissão.
- "Testar no chat" só preenche o campo — não executa a ferramenta (depende de T12).
