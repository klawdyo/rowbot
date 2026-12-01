# 06 — Exportação de Planilhas `.xls` e `.xlsx`

Este documento especifica a geração de arquivos de planilha válidos a partir das tabelas extraídas e revisadas no **Extract**.

---

## 1. Formatos Suportados

- **`.xls` (BIFF8 — Microsoft Excel 97–2003 Workbook)** — formato padrão inicial atendendo diretamente à exigência de exportar um XLS válido.
- **`.xlsx` (Office Open XML Workbook)** — opção secundária disponível no mesmo seletor de formato para maior compatibilidade moderna.
- Adaptador de escrita (`SheetJsWriterAdapter`) implementado via biblioteca SheetJS (`xlsx`) atrás da porta `ISpreadsheetWriterPort`.

---

## 2. Opções de Configuração de Exportação (`IExportOptions`)

O painel de exportação (`ExportDrawer.vue`) permite configurar:

1. **Formato do arquivo**: `.xls` (BIFF8) ou `.xlsx` (OpenXML).
2. **Cabeçalho (`includeHeader: boolean`)**:
   - **Com cabeçalho** (padrão): primeira linha da planilha recebe os nomes das colunas selecionadas na ordem escolhida.
   - **Sem cabeçalho**: exporta apenas as linhas de dados (útil para importação direta em sistemas legados/ERP).
3. **Seleção de colunas (`columns: IExportColumnConfig[]`)**:
   - Checkbox individual para incluir/excluir cada coluna.
   - Botões rápidos: **Selecionar todas** / **Apenas colunas identificadas (Email/CPF/Telefone)**.
   - Validação: impedir exportação se zero colunas estiverem selecionadas, exibindo aviso inline.
4. **Reordenação de colunas**:
   - Suporte a **drag-and-drop** na lista de colunas do painel de exportação.
   - Suporte completo por **teclado e botões** (Mover para cima `↑` / Mover para baixo `↓`) garantindo acessibilidade.
   - Prévia instantânea em linha da ordem final das colunas (`1. Nome → 2. CPF → 3. E-mail → 4. Telefone`).
5. **Escopo de linhas (`rowScope`)**:
   - **Todas as linhas** (padrão) — exporta todas as linhas da tabela ativa.
   - **Somente linhas válidas** — exclui linhas que contenham inconsistências em Email, CPF ou Telefone.
   - **Somente linhas filtradas atualmente** — respeita a busca/filtro ativo na grade.
6. **Escopo de tabelas (quando houver múltiplas tabelas separadas)**:
   - Exportar apenas a tabela da aba ativa **ou** exportar todas as tabelas em abas (worksheets) separadas dentro do mesmo arquivo `.xls`/`.xlsx`.

---

## 3. Integridade dos Dados Exportados

- **Preservação de zeros à esquerda**: colunas classificadas como `'cpf'` ou `'phone'` (ou valores numéricos com zero à esquerda, como `01234567890`) são gravadas explicitamente como células do tipo texto (`t: 's'`) no SheetJS para impedir que o Excel/LibreOffice corrompa o CPF/telefone removendo zeros iniciais ou convertendo para notação científica.
- **Largura automática de colunas (`!cols`)**: calcula largura sugerida com base no maior texto de cada coluna (limitada entre `12` e `48` caracteres) para que a planilha abra legível.
- **Diálogo nativo de salvamento**: via Electron `dialog.showSaveDialog` sugerindo `<nome-do-pdf>-<nome-da-tabela>.xls` (ou `.xlsx`), exibindo notificação discreta com ação "Abrir pasta" após concluir com sucesso.
