# Manifesto de Tarefas — Extract (`.tasks/00-manifest.md`)

Este manifesto indexa todas as tarefas derivadas de [`.specs/`](../.specs/00-index.md), com seu resumo, estado atual e dependências de execução.

> **Lembrete das Regras Pétreas**:
> - Todo pacote novo via `npm install <pacote>` (nunca editar dependências manualmente).
> - TDD obrigatório (Red → Green → Refactor) em cada tarefa técnica.
> - Cada `feat:` incrementa `minor` em `+1` e zera `patch`; cada `fix:` incrementa `patch` em `+1`; zero `breaking change`.
> - Toda alteração de UI validada com `/impeccable`.

---

## Tabela de Tarefas e Andamento

| ID | Arquivo | Resumo | Status | Depende de | Specs Relacionadas |
| --- | --- | --- | --- | --- | --- |
| `T01` | [`01-specs-and-git-foundation.md`](./01-specs-and-git-foundation.md) | Criar `AGENTS.md`, `CLAUDE.md`, `PRODUCT.md`, `.specs/` e inicializar Git em `0.0.0` | **Concluída** | — | `00`, `01`, `02` |
| `T02` | [`02-monochrome-logo-variants.md`](./02-monochrome-logo-variants.md) | Criar 4 opções de logo monocromática (claro/escuro, fundo transparente) para escolha | **Em aprovação** | `T01` | `08` |
| `T03` | [`03-vue-workbench-ui-impeccable.md`](./03-vue-workbench-ui-impeccable.md) | Construir telas Vue + Pinia estilo VS Code validadas com `/impeccable` (`ship`) | **Em aprovação** | `T01`, `T02` | `02`, `04`, `06`, `07`, `08` |
| `T04` | [`04-electron-shell-and-ipc-bridge.md`](./04-electron-shell-and-ipc-bridge.md) | Instalar Electron, configurar Main/Preload (`contextBridge`) e adaptador IPC do renderer | **Pendente** | `T03` | `01`, `02` |
| `T05` | [`05-pdf-extraction-heuristics-engine.md`](./05-pdf-extraction-heuristics-engine.md) | Implementar leitor de PDF (`pdfjs-dist`) e heurísticas multi-página, ruído e múltiplas tabelas (TDD) | **Pendente** | `T04` | `02`, `03` |
| `T06` | [`06-column-detection-validation-br.md`](./06-column-detection-validation-br.md) | Expandir cobertura TDD de detecção semântica (`validation-br`) e casos de borda BR | **Em andamento** | `T03` | `02`, `04` |
| `T07` | [`07-home-cache-storage-and-reprocess.md`](./07-home-cache-storage-and-reprocess.md) | Implementar repositório de cache em `~/.extract/` (nunca `Documentos`), histórico e reprocessamento (TDD) | **Pendente** | `T04`, `T05` | `02`, `05` |
| `T08` | [`08-xls-xlsx-export-engine.md`](./08-xls-xlsx-export-engine.md) | Implementar adaptador SheetJS (`.xls` BIFF8 e `.xlsx`) com cabeçalho opcional, seleção/ordem e zeros à esquerda (TDD) | **Pendente** | `T04`, `T06` | `02`, `06` |
| `T09` | [`09-antigravity-agy-cli-bridge.md`](./09-antigravity-agy-cli-bridge.md) | Implementar `AgyCliRunnerAdapter` (`agy --dangerously-skip-permissions`), descoberta `agy agents`/`agy models` e streaming IPC (TDD) | **Pendente** | `T04`, `T07` | `02`, `07` |
| `T10` | [`10-integration-wiring-and-e2e-verification.md`](./10-integration-wiring-and-e2e-verification.md) | Conectar todos os casos de uso no Electron Main, testar PDFs reais ponta a ponta e validar build desktop + `/impeccable` final | **Pendente** | `T05`, `T06`, `T07`, `T08`, `T09` | `00`–`08` |

---

## Grafo de Dependências

```mermaid
flowchart TD
  T01["T01: Specs e Git (Concluída)"] --> T02["T02: Opções de Logo (Em aprovação)"]
  T01 --> T03["T03: Telas Vue + Pinia + /impeccable (Em aprovação)"]
  T02 --> T03
  T03 --> T04["T04: Shell Electron + Preload IPC"]
  T03 --> T06["T06: Validação BR + Edge Cases (TDD)"]
  T04 --> T05["T05: Motor PDF + Heurísticas Multi-Página (TDD)"]
  T04 --> T07["T07: Cache em ~/.extract + Reprocessamento (TDD)"]
  T05 --> T07
  T04 --> T08["T08: Exportação .xls / .xlsx (TDD)"]
  T06 --> T08
  T04 --> T09["T09: Integração CLI agy (TDD)"]
  T07 --> T09
  T05 --> T10["T10: Integração E2E + Build Electron"]
  T06 --> T10
  T07 --> T10
  T08 --> T10
  T09 --> T10
```
