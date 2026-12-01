# T14 — Ferramentas de Manipulação de Tabelas, Banco Local e Cache

- **Status**: Parcial — 15 ferramentas implementadas e testadas; ainda não executam no Electron real
- **Dependências**: `T06`, `T08`, `T12`, `T13`
- **Especificações**: `.specs/04-column-detection-and-validation.md`, `.specs/05-cache-and-storage.md`, `.specs/06-xls-export.md`, `.specs/09-agent-tools-permissions-and-help.md`

## Resumo
Implementar via TDD o conjunto completo de ferramentas determinísticas locais (`local-only`, zero envio de PII à nuvem) para que o modelo manipule tabelas extraídas, banco local e cache `~/.extract/` sob comando do usuário.

## Ferramentas Incluídas
- **Dados e Tabelas**: `table.format_column` (`CPF`/`Phone`/`Email` VOs do `validation-br` + `Name` PT-BR + ponto de extensão `@klawdyo/social`), `table.set_column_type`, `table.reorder_columns`, `table.sort_rows`, `table.filter_rows`, `table.search_cells`, `table.rename_column`, `table.merge_compatible_tables`, `table.update_cells`, `table.export_xlsx`.
- **Projetos e Cache**: `project.list`, `project.create`, `project.open`, `cache.inspect_diagnostics`, `cache.reprocess_file`.

## Plano TDD e Critérios de Aceite
- [ ] Escrever testes unitários TDD para cada ferramenta garantindo imutabilidade segura, revalidação automática via `validation-br` e persistência imediata em `working-state.json`.
- [x] Garantir que `table.sort_rows` respeite collation PT-BR (`localeCompare('pt-BR', { numeric: true })`).
- [ ] Garantir que nenhuma ferramenta `local-only` envie linhas ou dados sensíveis para a nuvem do modelo.
- [x] Incrementar versão semântica em commit `feat(agent-tools): ...`.


## Status Consolidado (v0.20.1 — 2026-12-01)

**Situação**: Parcial — 15 ferramentas implementadas e testadas; ainda não executam no Electron real

**Commits**:
- 170d487 (v0.17.0)

**Entregue**:
- `registerTableAndCacheTools`: `table.format_column`, `set_column_type`, `reorder_columns`, `sort_rows` (`localeCompare` pt-BR numérico), `filter_rows`, `search_cells`, `rename_column`, `update_cells`, `merge_compatible_tables`, `export_xlsx`; `project.list`, `project.create`, `cache.list_recent`, `cache.inspect_diagnostics`, `cache.reprocess_file`.
- Teste de integração cobre formatação não destrutiva, ordenação, reordenação, busca, exportação `.xlsx` real e criar/listar projeto.

**Pendências e pontos de atenção**:
- **No `main.ts`** as dependências de tabela ativa são stubs (`getActiveTable: () => null`, `saveActiveTable` vazio): o estado vive no Pinia do renderer; é preciso executar as ferramentas de tabela no renderer ou sincronizar estado.
- Critério 1: 1 teste para várias ferramentas; faltam testes por ferramenta (`filter_rows`, `rename_column`, `update_cells`, `merge_compatible_tables`, `set_column_type`, cache).
- `project.open` não implementada.
- Critério 3 (nenhuma ferramenta local envia dados à nuvem) vale por construção, sem teste.
