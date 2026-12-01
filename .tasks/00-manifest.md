# Manifesto de Tarefas — Extract (`.tasks/00-manifest.md`)

Este manifesto indexa todas as tarefas derivadas de [`.specs/`](../.specs/00-index.md), com seu resumo, estado atual e dependências de execução.

> **Prioridade atualizada pelo usuário**: o pipeline completo **PDF → identificação de tabelas + validação (`validation-br`) → cache `~/.extract/` → exportação `.xlsx`** (apenas `.xlsx`, sem `.xls`) já está implementado, testado via TDD e operacional tanto pelo aplicativo **Electron** (`npm run app`) quanto via **CLI** (`npm run extract -- <arquivo.pdf>`).

---

## Tabela de Tarefas e Andamento

| Prioridade | ID | Arquivo | Resumo | Status | Depende de | Specs Relacionadas |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | `T01` | [`01-specs-and-git-foundation.md`](./01-specs-and-git-foundation.md) | Criar `AGENTS.md`, `CLAUDE.md`, `PRODUCT.md`, `.specs/` e inicializar Git em `0.0.0` | **Concluída** | — | `00`, `01`, `02` |
| 2 | `T02` | [`02-monochrome-logo-variants.md`](./02-monochrome-logo-variants.md) | Criar 4 opções de logo monocromática (claro/escuro, fundo transparente) | **Em aprovação** | `T01` | `08` |
| 3 | `T03` | [`03-vue-workbench-ui-impeccable.md`](./03-vue-workbench-ui-impeccable.md) | Telas Vue + Pinia estilo VS Code validadas com `/impeccable` (`ship`) | **Em aprovação** | `T01`, `T02` | `02`, `04`, `06`, `07`, `08` |
| 4 | `T05` | [`05-pdf-extraction-heuristics-engine.md`](./05-pdf-extraction-heuristics-engine.md) | Motor de leitura de PDF (`pdfjs-dist`) e heurísticas multi-página, ruído e múltiplas tabelas (TDD) | **Concluída** | `T01` | `02`, `03` |
| 5 | `T08` | [`08-xls-xlsx-export-engine.md`](./08-xls-xlsx-export-engine.md) | Adaptador `.xlsx` (`exceljs`) com cabeçalho opcional, seleção/ordem e preservação de zeros (TDD) | **Concluída** | `T05`, `T06` | `02`, `06` |
| 6 | `T07` | [`07-home-cache-storage-and-reprocess.md`](./07-home-cache-storage-and-reprocess.md) | Cache local em `~/.extract/` (nunca `Documentos`), cópia do PDF original e reprocessamento (TDD) | **Concluída** | `T05` | `02`, `05` |
| 7 | `T04` | [`04-electron-shell-and-ipc-bridge.md`](./04-electron-shell-and-ipc-bridge.md) | Shell Electron + Preload IPC + CLI direto conectando drag-and-drop real PDF → `.xlsx` | **Concluída** | `T05`, `T07`, `T08` | `01`, `02` |
| 8 | `T06` | [`06-column-detection-validation-br.md`](./06-column-detection-validation-br.md) | Expandir suíte TDD de detecção semântica (`validation-br`) para casos de borda adicionais BR | **Em andamento** | `T03` | `02`, `04` |
| 9 | `T09` | [`09-antigravity-agy-cli-bridge.md`](./09-antigravity-agy-cli-bridge.md) | Bridge real da CLI `agy --dangerously-skip-permissions`, descoberta `agy agents`/`agy models` e streaming IPC | **Pendente** | `T04`, `T07` | `02`, `07` |
| 10 | `T10` | [`10-integration-wiring-and-e2e-verification.md`](./10-integration-wiring-and-e2e-verification.md) | Verificação ponta a ponta com PDFs reais do usuário, empacotamento desktop e auditoria `/impeccable` final | **Pendente** | `T04`, `T06`, `T09` | `00`–`08` |

---

## Grafo de Dependências

```mermaid
flowchart TD
  T01["T01: Specs e Git (Concluída)"] --> T05["T05: Motor PDF + Heurísticas (Concluída)"]
  T01 --> T02["T02: Opções de Logo (Em aprovação)"]
  T02 --> T03["T03: Telas Vue + /impeccable (Em aprovação)"]
  T03 --> T06["T06: Validação validation-br"]
  T05 --> T08["T08: Exportador .xlsx (Concluída)"]
  T06 --> T08
  T05 --> T07["T07: Cache ~/.extract (Concluída)"]
  T05 --> T04["T04: Electron IPC + CLI PDF→XLSX (Concluída)"]
  T07 --> T04
  T08 --> T04
  T04 --> T09["T09: Integração CLI agy (Próxima)"]
  T07 --> T09
  T04 --> T10["T10: E2E Final + Empacotamento"]
  T09 --> T10
```
