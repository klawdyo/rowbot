# T08 — Motor de Exportação `.xls` (BIFF8) e `.xlsx`

- **Status**: Pendente
- **Dependências**: `T04`, `T06`
- **Especificações**: `.specs/06-xls-export.md`

## Resumo
Implementar via TDD o adaptador `SheetJsWriterAdapter` (instalando `xlsx` via `npm install xlsx`) atrás da porta `ISpreadsheetWriterPort`, gerando planilhas `.xls` (BIFF8) e `.xlsx` válidas com cabeçalho opcional, seleção e reordenação de colunas, filtro de linhas válidas e preservação de zeros à esquerda em CPFs e telefones.

## Plano TDD e Critérios de Aceite
- [ ] Instalar `xlsx` pela versão mais nova via `npm install xlsx`.
- [ ] Definir porta `ISpreadsheetWriterPort` em `src/features/xls-export/ports/spreadsheet-writer.port.interface.ts`.
- [ ] Escrever testes TDD (Red → Green → Refactor) verificando:
  - Geração de buffer `.xls` (BIFF8) e `.xlsx` relidos com sucesso pelo próprio SheetJS.
  - Respeito estrito a `includeHeader: true | false`.
  - Respeito à seleção e ordem customizada de colunas.
  - Preservação de zeros à esquerda em CPFs (ex.: `01234567890`) como texto (`t: 's'`).
  - Exportação de múltiplas tabelas em worksheets separados quando solicitado.
- [ ] Integrar diálogo nativo `dialog.showSaveDialog` no Electron Main.
- [ ] Incrementar versão semântica em commit `feat(xls-export): ...`.
