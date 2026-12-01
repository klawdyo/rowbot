# 06 — Exportação de Planilhas `.xlsx`

Este documento especifica a geração de arquivos de planilha **`.xlsx` (Office Open XML)** válidos a partir das tabelas extraídas e revisadas no **Extract**.

> **Decisão atualizada pelo usuário**: apenas **`.xlsx`** é necessário; suporte a `.xls` legado (BIFF8) foi removido para simplificar e priorizar entrega imediata da extração PDF → `.xlsx`.

---

## 1. Formato Suportado

- **`.xlsx` (Office Open XML Workbook)** — único formato oficial de saída.
- Adaptador de escrita (`ExcelJsWriterAdapter`) implementado via biblioteca `exceljs` atrás da porta `ISpreadsheetWriterPort`.

---

## 2. Opções de Configuração de Exportação (`IExportOptions`)

1. **Formato do arquivo**: `.xlsx` (OpenXML).
2. **Cabeçalho (`includeHeader: boolean`)**:
   - **Com cabeçalho** (padrão): primeira linha da planilha recebe os nomes das colunas selecionadas na ordem escolhida.
   - **Sem cabeçalho**: exporta apenas as linhas de dados (útil para importação direta em sistemas externos).
3. **Seleção de colunas (`columns: IExportColumnConfig[]`)**:
   - Checkbox individual para incluir/excluir cada coluna.
   - Botões rápidos: **Selecionar todas** / **Apenas colunas identificadas (Email/CPF/Telefone)**.
   - Validação: impedir exportação se zero colunas estiverem selecionadas.
4. **Reordenação de colunas**:
   - Suporte a drag-and-drop e botões acessíveis `↑` / `↓`.
5. **Escopo de linhas (`rowScope`)**:
   - **Todas as linhas** (padrão) ou **Somente linhas válidas** (exclui linhas com inconsistência em Email/CPF/Telefone).
6. **Múltiplas tabelas**:
   - Exportar a tabela ativa **ou** todas as tabelas extraídas em abas (worksheets) separadas dentro do mesmo arquivo `.xlsx`.

---

## 3. Integridade dos Dados Exportados

- **Preservação de zeros à esquerda**: colunas classificadas como `'cpf'` ou `'phone'` (ou valores numéricos com zero à esquerda) são gravadas explicitamente como texto (`numFmt = '@'`) para impedir que o Excel/LibreOffice remova zeros iniciais.
- **Largura automática de colunas**: calcula largura sugerida com base no maior texto de cada coluna (entre `12` e `48` caracteres) para leitura confortável imediata.
- **Diálogo nativo de salvamento**: via Electron `dialog.showSaveDialog` sugerindo `<nome-do-pdf>.xlsx`, e também via comando CLI direto (`npm run extract -- <arquivo.pdf> [saida.xlsx]`).
