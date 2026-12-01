# 02 — Arquitetura Hexagonal, Features, Pinia e TDD

Este documento especifica a arquitetura de software do **Extract**, baseada em **Arquitetura Hexagonal (Ports & Adapters)**, **organização vertical por Features** (proibido MVC), **Electron Main/Preload/Renderer**, **Vue + Pinia** e **TDD**.

---

## 1. Visão Macro (Electron + Hexagonal)

O aplicativo é dividido em dois runtimes coordenados por uma fronteira IPC tipada no `preload`:

1. **Main Process (`src/electron/main/`)**:
   - Orquestra janelas nativas, diálogos de arquivo, leitura de PDF, acesso ao sistema de arquivos (`~/.extract/`), escrita `.xls`/`.xlsx` e execução do processo filho `agy`.
   - Instancia e injeta **Adapters de Infraestrutura** nos **Casos de Uso** de cada feature (Composition Root).
2. **Preload Bridge (`src/electron/preload/`)**:
   - Expõe exclusivamente uma API mínima e tipada em `window.extractApi` via `contextBridge.exposeInMainWorld`, mantendo `contextIsolation: true` e `nodeIntegration: false`.
3. **Renderer Process (`src/renderer/` + `src/features/*/ui` & `store`)**:
   - Aplicação **Vue 3 + TypeScript + Pinia** que consome os casos de uso através de **Ports de Comunicação** (adaptador IPC em produção; adaptador in-memory/mock nos testes e no modo de prévia de telas).

```mermaid
flowchart LR
  subgraph Renderer["Renderer (Vue + Pinia)"]
    UI["Feature UI Components"]
    Store["Feature Pinia Store"]
    IpcPort["Renderer Gateway Port (*.interface.ts)"]
    IpcAdapter["Electron IPC Adapter / Preview Adapter"]
  end

  subgraph Preload["Preload (contextBridge)"]
    Bridge["window.extractApi"]
  end

  subgraph Main["Main Process (Hexagonal Core)"]
    UseCase["Feature Use Cases & Domain Rules"]
    Ports["Outbound Ports (*.interface.ts)"]
    Adapters["Adapters: PDF, FS Cache, XLS, agy CLI"]
  end

  UI --> Store
  Store --> IpcPort
  IpcPort -.-> IpcAdapter
  IpcAdapter --> Bridge
  Bridge --> UseCase
  UseCase --> Ports
  Ports -.-> Adapters
```

---

## 2. Organização Interna por Features (Não MVC)

Cada funcionalidade encapsula seu próprio domínio, contratos (`.interface.ts`), casos de uso, adaptadores, estado Pinia, componentes Vue e testes unitários/integração co-localizados:

```text
src/
├── electron/
│   ├── main/
│   │   ├── main.ts                          # Bootstrap da janela Electron e Composition Root
│   │   ├── register-ipc-handlers.ts         # Registro dos canais IPC por feature
│   │   └── window-factory.ts                # Criação e ciclo de vida da BrowserWindow
│   └── preload/
│       ├── preload.ts                       # Exposição segura via contextBridge
│       └── extract-bridge.interface.ts      # Contrato tipado da ponte IPC
├── features/
│   ├── welcome/
│   │   ├── domain/
│   │   │   └── recent-entry.interface.ts
│   │   ├── ui/
│   │   │   ├── WelcomeView.vue              # Tela inicial estilo VS Code
│   │   │   └── DropZoneBanner.vue           # Área dedicada e overlay global de drag-and-drop
│   │   └── __tests__/
│   ├── pdf-extraction/
│   │   ├── domain/
│   │   │   ├── pdf-token.interface.ts       # Token textual com coordenadas X/Y/largura/altura
│   │   │   ├── extracted-table.interface.ts # Tabela extraída com colunas, linhas e metadados
│   │   │   ├── extraction-result.interface.ts
│   │   │   ├── merge-candidate.interface.ts # Proposta de mesclagem entre tabelas compatíveis
│   │   │   └── heuristics/
│   │   │       ├── line-clusterer.ts
│   │   │       ├── noise-filter.ts
│   │   │       ├── multipage-stitcher.ts
│   │   │       └── table-compatibility-matcher.ts
│   │   ├── ports/
│   │   │   └── pdf-reader.port.interface.ts
│   │   ├── application/
│   │   │   └── extract-pdf-tables.use-case.ts
│   │   ├── adapters/
│   │   │   └── pdfjs-reader.adapter.ts
│   │   └── __tests__/
│   ├── data-validation/
│   │   ├── domain/
│   │   │   ├── semantic-column-type.interface.ts
│   │   │   ├── cell-validation-issue.interface.ts
│   │   │   ├── column-classification.interface.ts
│   │   │   ├── email-validator.ts
│   │   │   ├── cpf-validator.ts             # Usa validation-br
│   │   │   ├── phone-validator.ts
│   │   │   └── column-classifier.service.ts
│   │   ├── application/
│   │   │   └── validate-table-columns.use-case.ts
│   │   └── __tests__/
│   ├── table-workspace/
│   │   ├── domain/
│   │   │   └── table-filter-state.interface.ts
│   │   ├── store/
│   │   │   └── use-workspace-store.ts       # Store Pinia do workspace ativo
│   │   ├── ui/
│   │   │   ├── WorkspaceShell.vue           # Layout VS Code (Activity Bar, Sidebar, Editor, Panel, Status Bar)
│   │   │   ├── ExplorerSidebar.vue          # Lista de cache local e tabelas do PDF atual
│   │   │   ├── TableReviewView.vue          # Grade com badges semânticos, erros e edição inline
│   │   │   └── MergeTablesBanner.vue        # Consulta interativa para mesclar tabelas compatíveis
│   │   └── __tests__/
│   ├── cache-storage/
│   │   ├── domain/
│   │   │   └── cache-entry.interface.ts
│   │   ├── ports/
│   │   │   └── cache-repository.port.interface.ts
│   │   ├── application/
│   │   │   ├── save-extraction-cache.use-case.ts
│   │   │   ├── list-recent-extractions.use-case.ts
│   │   │   └── reprocess-cached-pdf.use-case.ts
│   │   ├── adapters/
│   │   │   └── home-directory-cache.adapter.ts # Armazena em ~/.extract/
│   │   └── __tests__/
│   ├── xls-export/
│   │   ├── domain/
│   │   │   ├── export-column-config.interface.ts
│   │   │   └── export-options.interface.ts
│   │   ├── ports/
│   │   │   └── spreadsheet-writer.port.interface.ts
│   │   ├── application/
│   │   │   └── export-table-spreadsheet.use-case.ts
│   │   ├── adapters/
│   │   │   └── sheetjs-writer.adapter.ts
│   │   ├── store/
│   │   │   └── use-export-store.ts          # Store Pinia de configuração de exportação
│   │   ├── ui/
│   │   │   └── ExportDrawer.vue             # Seleção de formato, cabeçalho, colunas e ordem
│   │   └── __tests__/
│   ├── agent-chat/
│   │   ├── domain/
│   │   │   ├── agent-descriptor.interface.ts
│   │   │   ├── chat-message.interface.ts
│   │   │   └── table-patch.interface.ts
│   │   ├── ports/
│   │   │   └── agent-runner.port.interface.ts
│   │   ├── application/
│   │   │   ├── discover-local-agents.use-case.ts
│   │   │   └── run-agent-table-command.use-case.ts
│   │   ├── adapters/
│   │   │   └── agy-cli-runner.adapter.ts    # Invoca `agy --dangerously-skip-permissions`
│   │   ├── store/
│   │   │   └── use-agent-chat-store.ts      # Store Pinia do painel inferior de chat
│   │   ├── ui/
│   │   │   └── AgentChatPanel.vue           # Painel inferior estilo VS Code
│   │   └── __tests__/
│   └── theme-and-branding/
│       ├── domain/
│       │   └── brand-theme.interface.ts
│       ├── store/
│       │   └── use-theme-store.ts           # Store Pinia de tema claro/escuro e variante de logo
│       ├── ui/
│       │   ├── ExtractLogo.vue              # Renderizador de ícone vetorial (claro/escuro)
│       │   └── LogoGalleryModal.vue         # Comparador das opções monocromáticas da logo
│       └── __tests__/
├── shared/
│   ├── domain/
│   │   └── result.interface.ts              # Padrão Result<T, E> para falhas previsíveis
│   ├── ports/
│   │   └── app-gateway.port.interface.ts    # Porta agregada consumida pelas stores Pinia
│   └── styles/
│       ├── tokens.css                       # Tokens CSS claro/escuro derivados do DESIGN.md
│       └── base.css                         # Reset acessível, tipografia e utilitários
└── renderer/
    ├── main.ts                              # Bootstrap Vue 3 + Pinia
    └── App.vue                              # Raiz do shell do aplicativo
```

---

## 3. Gerenciamento de Estado com Pinia

- Todas as stores usam **Pinia Composition Setup Stores** (`defineStore('feature-name', () => { ... })`) com tipagem estrita.
- Regras para stores:
  - Stores **nunca** chamam `window.extractApi` diretamente sem passar por um **Gateway Port** injetável (facilitando testes unitários em Vitest sem Electron).
  - Estado derivado (contagem de inconsistências, linhas filtradas, ordem ativa de colunas) deve usar `computed()`.
  - Cada feature controla apenas seu próprio estado:
    - `useWorkspaceStore`: documento ativo, abas de tabelas, filtro de erros, célula em edição, histórico de desfazer (undo/redo), lista de recentes.
    - `useExportStore`: formato (`.xls`/`.xlsx`), `includeHeader`, lista de colunas selecionadas e ordem atual.
    - `useAgentChatStore`: painel aberto/altura, lista de agentes descobertos, agente selecionado (`null` inicialmente), mensagens, estado de execução e prévia de alterações propostas.
    - `useThemeStore`: modo `dark` | `light` e paleta de acento ativa.

---

## 4. Estratégia de TDD (Red → Green → Refactor)

1. **Testes Unitários de Domínio (Vitest)**:
   - Heurísticas de extração (agrupamento de linhas, quebra de página, cabeçalho repetido, descarte de parágrafos, compatibilidade entre tabelas).
   - Validadores de Email, CPF (`validation-br`) e Telefone + classificação probabilística de colunas e detecção de anomalias.
   - Reordenação/seleção de colunas e matriz de exportação com/sem cabeçalho.
2. **Testes de Aplicação e Contratos de Porta (Vitest com Fakes/Stubs)**:
   - Casos de uso testados com implementações fake das interfaces `*.port.interface.ts` (`IPdfReaderPort`, `ICacheRepositoryPort`, `ISpreadsheetWriterPort`, `IAgentRunnerPort`).
3. **Testes de Adaptadores (Vitest de Integração)**:
   - `HomeDirectoryCacheAdapter` usando diretório temporário isolado em vez do home real.
   - `SheetJsWriterAdapter` gerando buffer `.xls` e `.xlsx` e relendo para validar estrutura e integridade de zeros à esquerda.
   - `AgyCliRunnerAdapter` testando parsing da saída de `agy agents` / `agy models` e montagem exata dos argumentos (`--dangerously-skip-permissions`).
4. **Testes de Stores e Componentes Vue (Vitest + `@vue/test-utils` + `happy-dom` / `jsdom`)**:
   - Ações das stores Pinia, drag-and-drop na tela Welcome, filtro de inconsistências, reordenação de colunas na exportação e fluxo do seletor de agentes.
