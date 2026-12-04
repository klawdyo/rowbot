# Manifesto de Tarefas — Extract (`.tasks/00-manifest.md`)

Este manifesto indexa todas as tarefas derivadas de [`.specs/`](../.specs/00-index.md), com resumo, estado **real** e dependências. O histórico completo, as decisões e o ponto de retomada estão na [memória do projeto](../.memory/00-index.md).

> **Estado atual (`v0.20.2`, 2026-12-01)**: o pipeline **PDF → extração multi-página → validação (`validation-br`) → cache `~/.extract/` → `.xlsx`** funciona no Electron e na CLI (corrigido em `0.20.2` o erro de clone de Proxy ao abrir a caixa de salvar `.xlsx`). As decisões de protocolo (`JSON estruturado` em `T12`) e shell (`confirmação reforçada na raiz do comando` em `T13`) foram definidas, e foi criada a **`T19`** para centralização de UI, drawer unificado com animação, animações do chat/processamento, toasts flutuantes e remoção do escopo global de exportação. Verificação automatizada: `vue-tsc` limpo, 29 testes (16 arquivos) e `build:all` verdes.

Legenda: **Concluída** = critérios atendidos · **Parcial** = núcleo entregue, pendências listadas no arquivo da tarefa · **Em andamento**.

---

## Tabela de Tarefas e Andamento

| ID | Arquivo | Resumo | Status | Depende de | Specs |
| --- | --- | --- | --- | --- | --- |
| `T01` | [`01-specs-and-git-foundation.md`](./01-specs-and-git-foundation.md) | `AGENTS.md`, `CLAUDE.md`, `PRODUCT.md`, `.specs/`, Git em `0.0.0`, memória `.memory/` | **Concluída** | — | `00`–`02` |
| `T02` | [`02-monochrome-logo-variants.md`](./02-monochrome-logo-variants.md) | 4 logos monocromáticas (SVG + PNG, claro/escuro) | **Concluída** (aguarda paleta padrão do usuário) | `T01` | `08` |
| `T03` | [`03-vue-workbench-ui-impeccable.md`](./03-vue-workbench-ui-impeccable.md) | Workbench Vue + Pinia estilo VS Code validado com `/impeccable` | **Concluída** (aguarda aprovação visual) | `T01`, `T02` | `02`, `04`, `06`–`08` |
| `T04` | [`04-electron-shell-and-ipc-bridge.md`](./04-electron-shell-and-ipc-bridge.md) | Electron (titlebar integrada, sem menu) + Preload IPC | **Concluída** (handlers ainda em `main.ts`) | `T05`, `T07`, `T08` | `01`, `02` |
| `T05` | [`05-pdf-extraction-heuristics-engine.md`](./05-pdf-extraction-heuristics-engine.md) | Extração real de tabelas com `pdfjs-dist` e heurísticas | **Concluída (MVP)** | `T01` | `02`, `03` |
| `T06` | [`06-column-detection-validation-br.md`](./06-column-detection-validation-br.md) | Classificação semântica, VOs `validation-br`, `displayFormat` não destrutivo e `ValidateTableColumnsUseCase` | **Concluída** | `T03` | `02`, `04` |
| `T07` | [`07-home-cache-storage-and-reprocess.md`](./07-home-cache-storage-and-reprocess.md) | Cache em `~/.extract/` com PDF original, `working-state.json`, exclusão e abertura | **Concluída** | `T05` | `02`, `05` |
| `T08` | [`08-xls-xlsx-export-engine.md`](./08-xls-xlsx-export-engine.md) | Exportação `.xlsx` (cabeçalho, colunas, multi-aba) | **Concluída** | `T05`, `T06` | `02`, `06` |
| `T09` | [`09-antigravity-agy-cli-bridge.md`](./09-antigravity-agy-cli-bridge.md) | Descoberta, streaming e execução via `agy --dangerously-skip-permissions` | **Concluída** | `T04`, `T07` | `02`, `07` |
| `T11` | [`11-multi-file-project-domain-and-storage.md`](./11-multi-file-project-domain-and-storage.md) | Projetos multi-PDF em `~/.extract/projects/` + Sidebar + Welcome/Title Bar | **Concluída** | `T04`, `T07` | `05`, `08`, `09` |
| `T12` | [`12-agent-tool-registry-and-protocol.md`](./12-agent-tool-registry-and-protocol.md) | Registro de 24 ferramentas + loop JSON estruturado conectado ao chat | **Concluída** | `T09`, `T11` | `02`, `07`, `09` |
| `T13` | [`13-coarse-permission-engine-and-scopes.md`](./13-coarse-permission-engine-and-scopes.md) | Permissões cruas `once`/`project`/`machine` + cartão interativo e confirmação sensível | **Concluída** | `T11`, `T12` | `07`, `09` |
| `T14` | [`14-deterministic-table-and-cache-tools.md`](./14-deterministic-table-and-cache-tools.md) | 16 ferramentas locais de tabela, cache, projeto e `.xlsx` | **Concluída** | `T06`, `T08`, `T12`, `T13` | `04`–`06`, `09` |
| `T15` | [`15-machine-filesystem-and-batch-extract-tools.md`](./15-machine-filesystem-and-batch-extract-tools.md) | `fs.*`, `shell.run_command` e extração em lote de pasta + proteção symlink | **Concluída** | `T05`, `T11`, `T12`, `T13` | `03`, `09` |
| `T16` | [`16-web-search-and-fetch-tools.md`](./16-web-search-and-fetch-tools.md) | `web.search` e `web.fetch` sob permissão, proteção SSRF e bloqueio de PII | **Concluída** | `T12`, `T13` | `09` |
| `T17` | [`17-in-app-tools-help-index-and-permissions-ui.md`](./17-in-app-tools-help-index-and-permissions-ui.md) | Botão `?`/`F1`, índice de ferramentas e permissões | **Concluída** (reverificar visual, atualizar `DESIGN.md`) | `T12`–`T16` | `08`, `09` |
| `T18` | [`18-ui-polish-theme-tiles-hover-and-export-scope.md`](./18-ui-polish-theme-tiles-hover-and-export-scope.md) | Tema 1 clique, hover no escuro, drawers, escopo de exportação | **Concluída** (aguarda confirmação do hover nativo no Windows) | `T03`, `T04`, `T08` | `06`, `08` |
| `T19` | [`19-ui-centralization-unified-drawer-animations-and-toasts.md`](./19-ui-centralization-unified-drawer-animations-and-toasts.md) | Drawer unificado animado, centralização UI, animações chat/processo, toasts e export só da aba | **Concluída** | `T03`, `T17`, `T18` | `06`, `08` |
| `T20` | [`20-excel-and-csv-tabular-import.md`](./20-excel-and-csv-tabular-import.md) | Importação de Excel (`.xlsx`/`.xls`) e `.csv` por adaptadores (1 aba = 1 tabela, só dados) | **Concluída** | `T05`, `T06`, `T08`, `T11` | `02`–`05` |
| `T21` | [`21-persist-table-export-preferences.md`](./21-persist-table-export-preferences.md) | Salvar preferências de exportação (colunas, ordem, cabeçalho, filtro) por tabela em `working-state.json` | **Concluída** | `T07`, `T08`, `T19` | `05`, `06` |
| `T22` | [`22-image-ocr-tabular-import.md`](./22-image-ocr-tabular-import.md) | Importação de tabelas por OCR a partir de prints de tela | **Pendente** (ideia) | `T20` | `02`, `04`, `05` |
| `T10` | [`10-integration-wiring-and-e2e-verification.md`](./10-integration-wiring-and-e2e-verification.md) | E2E completo em Electron real, `/impeccable` final, empacotamento | **Em andamento** | `T09`, `T11`–`T21` | `00`–`09` |

---

## Grafo de Dependências

```mermaid
flowchart TD
  BASE["T01–T08: Base PDF→XLSX + UI + Cache + Electron"] --> T09["T09: Bridge CLI agy (Parcial)"]
  BASE --> T11["T11: Projetos Multi-PDF (Parcial)"]
  BASE --> T18["T18: Polimento UI (Concluída)"]
  T09 --> T12["T12: Registro + Motor de Ferramentas (Parcial)"]
  T11 --> T12
  T11 --> T13["T13: Permissões Cruas (Parcial)"]
  T12 --> T13
  T13 --> T14["T14: Ferramentas de Tabela/Cache (Parcial)"]
  T13 --> T15["T15: Máquina, Shell e Lote (Parcial)"]
  T13 --> T16["T16: Web (Parcial)"]
  T14 --> T17["T17: Ajuda e Permissões (Concluída)"]
  T15 --> T17
  T16 --> T17
  T17 --> T10["T10: E2E + Empacotamento (Em andamento)"]
  T18 --> T19["T19: Drawer Unificado, Animações, Toasts e Centralização (Pendente)"]
  T19 --> T10
  BASE --> T20["T20: Importação Excel e CSV por Adaptadores (Pendente)"]
  T20 --> T10
  T19 --> T21["T21: Persistir Preferências de Exportação (Pendente)"]
  T21 --> T10
```

## Próximo passo recomendado

Ver [`.memory/01-status.md`](../.memory/01-status.md), seção "Onde paramos / próximos passos" — em resumo: (1) endurecer a extração de chaves de shell, (2) definir o protocolo `agy` ↔ ferramentas e ligar o motor + cartão de permissão ao chat, (3) unificar projetos na UI, (4) E2E no Electron real.
