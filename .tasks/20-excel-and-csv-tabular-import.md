# T20 — Importação de Planilhas Excel (`.xlsx`/`.xls`) e `.csv` por Adaptadores de Tipo de Arquivo

- **Status**: Concluída — `ITabularFileReaderPort`, `PdfTabularReaderAdapter`, `ExcelTabularReaderAdapter`, `CsvTabularReaderAdapter` e `IngestTabularFileUseCase` entregues e integrados ao Electron/UI
- **Dependências**: `T05`, `T06`, `T08`, `T11`
- **Especificações**: `.specs/02-architecture-and-features.md`, `.specs/03-pdf-extraction-heuristics.md`, `.specs/04-column-detection-and-validation.md`, `.specs/05-cache-and-storage.md`

## Resumo
Permitir arrastar ou selecionar arquivos **Excel (`.xlsx`/`.xls`)** e **`.csv`** para dentro do Extract com o mesmo fluxo completo do PDF: cada aba/planilha do Excel vira uma tabela independente, títulos decorativos e cabeçalhos repetidos/estruturais são removidos ficando **somente os dados** (com os nomes das colunas preservados apenas nos metadados `ITableColumn`), auditoria automática via `validation-br`, detecção de compatibilidade entre abas/tabelas e armazenamento no cache/projeto em `~/.extract/`.

## Alinhamento Arquitetural (Portas e Adaptadores por Tipo de Arquivo)
Atualmente, a camada de saída (`IExtractedTable`, `validation-br`, cache `~/.extract/`, `ExcelJsWriterAdapter` e UI) já é agnóstica à origem, mas a porta de entrada (`IPdfReaderPort` em `src/features/pdf-extraction/ports/pdf-reader.port.interface.ts`) ainda é acoplada a tokens geométricos X/Y de PDF. Nesta tarefa, a ingestão passa a usar uma porta genérica por tipo de arquivo:
- Definir `ITabularFileReaderPort` (`canHandle(ext)`, `readTables(filePath, options)`) na camada de aplicação de ingestão.
- Registrar **3 adaptadores específicos** atrás da mesma porta:
  1. `PdfTabularReaderAdapter`: reutiliza integralmente `PdfjsReaderAdapter` + heurísticas multi-página existentes.
  2. `ExcelTabularReaderAdapter` (`exceljs`):
     - Lê cada aba (`worksheet`) do arquivo como uma tabela separada (`IExtractedTable`).
     - Detecta e descarta linhas de título/subtítulo/rodapé decorativo (células mescladas ou linhas esparsas antes da linha real de cabeçalho).
     - Separa a linha de cabeçalho real para `columns` e entrega **apenas as linhas de dados** em `rows` (nunca duplicando título/cabeçalho como linha de dados).
     - Preserva zeros à esquerda e formatação textual de CPF/Telefone.
  3. `CsvTabularReaderAdapter`:
     - Autodetecta delimitador (`,`, `;`, `\t`), encoding (UTF-8 com/sem BOM e Latin-1) e aspas.
     - Ignora linhas iniciais de título/metadados antes do bloco tabular e separa cabeçalho de dados.

## Plano TDD e Critérios de Aceite
- [x] Definir `ITabularFileReaderPort` (`*.interface.ts`) e `IngestTabularFileUseCase` selecionando o adaptador pela extensão do arquivo (`.pdf`, `.xlsx`, `.xls`, `.csv`).
- [x] Escrever testes TDD para `ExcelTabularReaderAdapter` com planilhas reais geradas via `exceljs`:
  - Múltiplas abas virando tabelas separadas.
  - Remoção automática de linhas de título decorativo, linhas em branco e cabeçalho (restando somente dados em `rows`).
  - Detecção de compatibilidade quando duas abas possuem as mesmas colunas na mesma ordem.
- [x] Escrever testes TDD para `CsvTabularReaderAdapter` (delimitadores `;` e `,`, BOM UTF-8, aspas, linhas de título pré-tabela, sem cabeçalho vs. com cabeçalho).
- [x] Atualizar `extract:pick-pdf` / `extract:ingest-pdf` (ou novo canal unificado `extract:ingest-file`) + drag-and-drop global em `App.vue` e `WelcomeView.vue` para aceitar `.pdf`, `.xlsx`, `.xls` e `.csv`.
- [x] Auditar automaticamente as tabelas importadas com `validation-br` e salvar cópia do arquivo original no cache/projeto em `~/.extract/`.
- [x] Incrementar versão semântica em commit `feat(tabular-import): ...`.

## Status Consolidado (v0.25.0 — 2026-12-01)

**Situação**: Concluída — porta única `ITabularFileReaderPort` com 3 adaptadores (`PdfTabularReaderAdapter`, `ExcelTabularReaderAdapter`, `CsvTabularReaderAdapter`), limpeza de títulos/ruídos mantendo apenas dados em `rows`, auditoria automática e suporte na UI/Electron.
