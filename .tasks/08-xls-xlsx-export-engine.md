# T08 — Motor de Exportação `.xlsx` (OpenXML)

- **Status**: Pendente (Prioridade imediata)
- **Dependências**: `T05`, `T06`
- **Especificações**: `.specs/06-xls-export.md`

## Resumo
Implementar via TDD o adaptador `ExcelJsWriterAdapter` (`exceljs`, instalado via `npm install exceljs`) atrás da porta `ISpreadsheetWriterPort`, gerando planilhas `.xlsx` válidas com cabeçalho opcional, seleção e reordenação de colunas, escopo de linhas, múltiplas abas quando houver mais de uma tabela e preservação de zeros à esquerda em CPFs e telefones.

## Plano TDD e Critérios de Aceite
- [ ] Instalar `exceljs` pela versão mais nova via `npm install exceljs`.
- [ ] Definir porta `ISpreadsheetWriterPort` em `src/features/xls-export/ports/spreadsheet-writer.port.interface.ts`.
- [ ] Escrever testes TDD (Red → Green → Refactor) verificando:
  - Geração de arquivo `.xlsx` válido relido com sucesso pelo próprio `exceljs`.
  - Respeito estrito a `includeHeader: true | false`.
  - Respeito à seleção e ordem customizada de colunas.
  - Preservação de zeros à esquerda em CPFs (ex.: `01234567890`) como texto (`numFmt = '@'`).
  - Exportação de múltiplas tabelas em worksheets separados no mesmo `.xlsx`.
- [ ] Incrementar versão semântica em commit `feat(xlsx-export): ...`.
