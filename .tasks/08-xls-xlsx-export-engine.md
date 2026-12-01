# T08 — Motor de Exportação `.xlsx` (OpenXML)

- **Status**: Concluída
- **Dependências**: `T05`, `T06`
- **Especificações**: `.specs/06-xls-export.md`

## Resumo
Implementar via TDD o adaptador `ExcelJsWriterAdapter` (`exceljs`, instalado via `npm install exceljs`) atrás da porta `ISpreadsheetWriterPort`, gerando planilhas `.xlsx` válidas com cabeçalho opcional, seleção e reordenação de colunas, escopo de linhas, múltiplas abas quando houver mais de uma tabela e preservação de zeros à esquerda em CPFs e telefones.

## Plano TDD e Critérios de Aceite
- [x] Instalar `exceljs` pela versão mais nova via `npm install exceljs`.
- [x] Definir porta `ISpreadsheetWriterPort` em `src/features/xls-export/ports/spreadsheet-writer.port.interface.ts`.
- [x] Escrever testes TDD (Red → Green → Refactor) verificando:
  - Geração de arquivo `.xlsx` válido relido com sucesso pelo próprio `exceljs`.
  - Respeito estrito a `includeHeader: true | false`.
  - Respeito à seleção e ordem customizada de colunas.
  - Preservação de zeros à esquerda em CPFs (ex.: `01234567890`) como texto (`numFmt = '@'`).
  - Exportação de múltiplas tabelas em worksheets separados no mesmo `.xlsx`.
- [x] Incrementar versão semântica em commit `feat(xlsx-export): ...`.


## Status Consolidado (v0.20.1 — 2026-12-01)

**Situação**: Concluída

**Commits**:
- 63e83ac (v0.5.0)
- feeb659 (v0.12.0 exportação multi-aba)

**Entregue**:
- `ExcelJsWriterAdapter` + `ExportTableSpreadsheetUseCase`: `.xlsx` válido, cabeçalho opcional, seleção/reordenação de colunas, apenas linhas válidas, zeros à esquerda (`@`), multi-aba, respeitando `displayFormat`.
- `ExportDrawer.vue`: escopo "Apenas esta tabela" × "Todas do arquivo (N abas)".
- Formato **somente `.xlsx`** (`.xls` descartado por decisão do usuário).

**Pendências e pontos de atenção**:
- Abrir o `.xlsx` gerado em Excel/LibreOffice real (validado só por leitura via ExcelJS nos testes).
