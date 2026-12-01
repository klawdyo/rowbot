# Manifesto de Tarefas — Extract (`.tasks/00-manifest.md`)

Este manifesto indexa todas as tarefas derivadas de [`.specs/`](../.specs/00-index.md), com seu resumo, estado atual e grafo de dependências.

> **Estado atual (`v0.11.0`)**: o pipeline completo **PDF → extração multi-página + validação (`validation-br` Value-Objects) → cache `~/.extract/` → exportação `.xlsx`** (via Electron e CLI), a **hierarquia em 2 níveis (Projetos na Title Bar + Tabelas fecháveis)** e o **Chat estilo Antigravity com ferramentas locais + consentimento de nuvem** já estão prontos. As novas tarefas **`T11`–`T17`** concentram a plataforma completa de **ferramentas expostas ao modelo**, **projetos multi-PDF**, **permissões cruas (`once`/`project`/`machine`)** e o **Índice de Ajuda embutido**.

---

## Tabela de Tarefas e Andamento

| ID | Arquivo | Resumo | Status | Depende de | Specs |
| --- | --- | --- | --- | --- | --- |
| `T01` | [`01-specs-and-git-foundation.md`](./01-specs-and-git-foundation.md) | Criar `AGENTS.md`, `CLAUDE.md`, `PRODUCT.md`, `.specs/` e inicializar Git em `0.0.0` | **Concluída** | — | `00`–`02` |
| `T02` | [`02-monochrome-logo-variants.md`](./02-monochrome-logo-variants.md) | Criar 4 opções de logo monocromática (claro/escuro, fundo transparente) | **Em aprovação** | `T01` | `08` |
| `T03` | [`03-vue-workbench-ui-impeccable.md`](./03-vue-workbench-ui-impeccable.md) | Telas Vue + Pinia estilo VS Code validadas com `/impeccable` (`ship`) | **Concluída** | `T01`, `T02` | `02`, `04`, `06`–`08` |
| `T04` | [`04-electron-shell-and-ipc-bridge.md`](./04-electron-shell-and-ipc-bridge.md) | Shell Electron + Preload IPC + CLI direto conectando PDF → `.xlsx` | **Concluída** | `T05`, `T07`, `T08` | `01`, `02` |
| `T05` | [`05-pdf-extraction-heuristics-engine.md`](./05-pdf-extraction-heuristics-engine.md) | Motor de leitura de PDF (`pdfjs-dist`) e heurísticas multi-página e múltiplas tabelas (TDD) | **Concluída** | `T01` | `02`, `03` |
| `T06` | [`06-column-detection-validation-br.md`](./06-column-detection-validation-br.md) | Classificador semântico (`validation-br` VOs + nomes PT-BR) e casos de borda BR | **Concluída** | `T03` | `02`, `04` |
| `T07` | [`07-home-cache-storage-and-reprocess.md`](./07-home-cache-storage-and-reprocess.md) | Cache local em `~/.extract/` (nunca `Documentos`), cópia do PDF e `working-state.json` (TDD) | **Concluída** | `T05` | `02`, `05` |
| `T08` | [`08-xls-xlsx-export-engine.md`](./08-xls-xlsx-export-engine.md) | Adaptador `.xlsx` (`exceljs`) com cabeçalho opcional, seleção/ordem e zeros à esquerda (TDD) | **Concluída** | `T05`, `T06` | `02`, `06` |
| `T09` | [`09-antigravity-agy-cli-bridge.md`](./09-antigravity-agy-cli-bridge.md) | Bridge real da CLI `agy --dangerously-skip-permissions`, descoberta `agy agents`/`agy models` e streaming IPC | **Pendente** | `T04`, `T07` | `02`, `07` |
| `T11` | [`11-multi-file-project-domain-and-storage.md`](./11-multi-file-project-domain-and-storage.md) | Evoluir Projetos para conter múltiplos PDFs (`~/.extract/projects/<id>/`) + Sidebar de arquivos do projeto | **Pendente** | `T04`, `T07` | `05`, `08`, `09` |
| `T12` | [`12-agent-tool-registry-and-protocol.md`](./12-agent-tool-registry-and-protocol.md) | Catálogo hexagonal de ferramentas (`IToolRegistryPort`) e protocolo MCP/tool-calling com `agy` | **Pendente** | `T09`, `T11` | `02`, `07`, `09` |
| `T13` | [`13-coarse-permission-engine-and-scopes.md`](./13-coarse-permission-engine-and-scopes.md) | Motor de permissões cruas por ferramenta/comando base (`once`, `project`, `machine`, `deny`) | **Pendente** | `T11`, `T12` | `07`, `09` |
| `T14` | [`14-deterministic-table-and-cache-tools.md`](./14-deterministic-table-and-cache-tools.md) | Ferramentas locais de manipulação de tabelas, ordenação, busca, formatação VO, cache e exportação `.xlsx` | **Pendente** | `T06`, `T08`, `T12`, `T13` | `04`–`06`, `09` |
| `T15` | [`15-machine-filesystem-and-batch-extract-tools.md`](./15-machine-filesystem-and-batch-extract-tools.md) | Ferramentas de máquina local (`fs.*`, `shell.run_command`) e extração em lote de pastas (`batch_extract_folder`) | **Pendente** | `T05`, `T11`, `T12`, `T13` | `03`, `09` |
| `T16` | [`16-web-search-and-fetch-tools.md`](./16-web-search-and-fetch-tools.md) | Ferramentas de pesquisa na internet (`web.search`, `web.fetch`) controladas por permissão | **Pendente** | `T12`, `T13` | `09` |
| `T17` | [`17-in-app-tools-help-index-and-permissions-ui.md`](./17-in-app-tools-help-index-and-permissions-ui.md) | Botão de Ajuda (`?`) e Índice interativo auto-gerado de ferramentas + gestão/revogação de permissões (`/impeccable`) | **Pendente** | `T12`–`T16` | `08`, `09` |
| `T10` | [`10-integration-wiring-and-e2e-verification.md`](./10-integration-wiring-and-e2e-verification.md) | Verificação E2E completa (PDFs reais, lote, ferramentas, permissões) e auditoria `/impeccable` final | **Pendente** | `T09`, `T14`–`T17` | `00`–`09` |

---

## Grafo de Dependências (Foco na Plataforma de Ferramentas do Modelo)

```mermaid
flowchart TD
  BASE["T01–T08: Base PDF→XLSX + UI + Cache + Electron (Concluídas)"] --> T09["T09: Bridge CLI agy"]
  BASE --> T11["T11: Projetos Multi-PDF + Sidebar de Arquivos"]
  T09 --> T12["T12: Tool Registry + Protocolo agy/MCP"]
  T11 --> T12
  T11 --> T13["T13: Motor de Permissões Cruas (once/project/machine)"]
  T12 --> T13
  T13 --> T14["T14: Ferramentas de Tabelas, Banco Local e Cache"]
  T13 --> T15["T15: Ferramentas de Máquina, Diretórios e Extração em Lote"]
  T13 --> T16["T16: Ferramentas de Pesquisa Web"]
  T14 --> T17["T17: Botão Ajuda (?) + Índice de Ferramentas & Permissões"]
  T15 --> T17
  T16 --> T17
  T17 --> T10["T10: Verificação E2E Final + Empacotamento"]
```
