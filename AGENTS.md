# AGENTS.md — Extract

Este arquivo é o **índice raiz de regras pétreas** e mapa de navegação das especificações do projeto **Extract**.
Nenhuma implementação pode violar as regras pétreas abaixo. Todos os detalhes técnicos, funcionais e arquiteturais vivem em [`.specs/`](./.specs/00-index.md).

---

## Regras Pétreas (Invioláveis)

1. **Validação obrigatória com `/impeccable`**: toda tela, fluxo visual ou componente de interface precisa ser validado com `/impeccable` (incluindo `concept-seed`, `craft-floor`, inspeção visual, detector mecânico e review).
2. **Instalação de pacotes sempre pela versão mais nova via `npm install`**:
   - **NUNCA** defina versões de dependências manualmente.
   - **NUNCA** edite `dependencies` ou `devDependencies` diretamente no `package.json`.
   - **SEMPRE** instale pacotes executando `npm install <pacote>` (ou `npm.cmd install <pacote>` no PowerShell Windows).
3. **Versionamento semântico estrito e cronológico**:
   - A versão inicial do projeto é **`0.0.0`**.
   - Todos os commits devem seguir **Conventional Commits** (`feat:`, `fix:`, `docs:`, `chore:`, `test:`, `refactor:`).
   - Cada commit `fix:` aumenta o **`patch`** em `+1` (ex.: `0.1.0` → `0.1.1`).
   - Cada commit `feat:` aumenta o **`minor`** em `+1` e **zera o `patch`** (ex.: `0.1.3` → `0.2.0`).
   - **Conferência cronológica obrigatória**: nunca agrupe múltiplos `feat:` sob um único incremento de `minor`; cada `feat:` individual incrementa `minor` em `+1`.
   - **Commits mínimos e atômicos**: todo commit deve ser o menor possível e atômico, representando um único assunto, tema, correção ou funcionalidade; ao realizar commits, aplique essa regra e exiba sempre ao final a lista dos commits feitos.
   - **NUNCA** faça commits do tipo `breaking change` (`!` ou `BREAKING CHANGE:`). O aplicativo ainda está em fase inicial e não requer retrocompatibilidade.
4. **Arquitetura e Engenharia de Software**:
   - **TDD** obrigatório (Red → Green → Refactor) em toda regra de negócio, heurística, validador, caso de uso e store.
   - **Arquitetura Hexagonal (Ports and Adapters)** isolando domínio/aplicação de infraestrutura (Electron, PDF parser, filesystem, SheetJS, CLI `agy`).
   - **Organização por Features** (`src/features/<feature>/`), **NUNCA MVC**.
   - **Vue + TypeScript + Pinia** no renderer, **Electron** no shell desktop.
5. **Convenções de Código e Nomenclatura**:
   - Interfaces devem viver em arquivos `*.interface.<ext>` e começar com o prefixo `I` (ex.: `IExtractedTable` em `extracted-table.interface.ts`).
   - Todos os identificadores de código (funções, variáveis, constantes, classes, tipos, arquivos) devem estar em **inglês**.
   - Comentários, especificações, tarefas e artefatos devem estar em **português do Brasil (PT-BR)**.
   - **Todas as funções** devem ter um comentário no topo explicando sua responsabilidade (mesmo quando óbvia). Em novas implementações, **todos os fluxos internos** de cada função devem conter comentários explicando o que fazem.
6. **Armazenamento de Dados**:
   - Todos os dados em cache (PDFs copiados, extrações JSON e metadados) devem ser armazenados exclusivamente na **pasta do usuário do sistema** (`~/.extract/` via `os.homedir()`), **NUNCA** na pasta `Documentos`.
7. **Integração Antigravity (`agy`)**:
   - Execução via CLI `agy` com a flag `--dangerously-skip-permissions` para edições solicitadas na planilha extraída.
   - Nenhum agente pré-selecionado na inicialização; seleção explícita sob demanda consultando os agentes/modelos instalados na máquina.

---

## Índice de Especificações (`.specs/`)

| Documento | Descrição |
| --- | --- |
| [`.specs/00-index.md`](./.specs/00-index.md) | Índice mestre das especificações e ordem de leitura |
| [`.specs/01-iron-rules-and-versioning.md`](./.specs/01-iron-rules-and-versioning.md) | Regras pétreas detalhadas, política Git, versionamento e pacotes |
| [`.specs/02-architecture-and-features.md`](./.specs/02-architecture-and-features.md) | Arquitetura Hexagonal, Ports & Adapters, Feature Slices, Electron IPC, Pinia e TDD |
| [`.specs/03-pdf-extraction-heuristics.md`](./.specs/03-pdf-extraction-heuristics.md) | Motor de leitura de PDF, heurísticas multi-página, ruído textual e múltiplas tabelas |
| [`.specs/04-column-detection-and-validation.md`](./.specs/04-column-detection-and-validation.md) | Detecção e validação de Email, CPF (`validation-br`) e Telefone + inconsistências |
| [`.specs/05-cache-and-storage.md`](./.specs/05-cache-and-storage.md) | Cache local em `~/.extract/`, histórico, conferência e reprocessamento |
| [`.specs/06-xls-export.md`](./.specs/06-xls-export.md) | Exportação `.xlsx` (OpenXML), cabeçalho opcional, seleção e reordenação de colunas |
| [`.specs/07-antigravity-agent-chat.md`](./.specs/07-antigravity-agent-chat.md) | Painel inferior de chat, descoberta de agentes `agy` e edição assistida da tabela |
| [`.specs/08-ui-ux-and-branding.md`](./.specs/08-ui-ux-and-branding.md) | Interface estilo VS Code em Vue, temas claro/escuro, logo e validação `/impeccable` |
| [`.specs/09-agent-tools-permissions-and-help.md`](./.specs/09-agent-tools-permissions-and-help.md) | Catálogo de ferramentas do modelo, permissões cruas (uma vez/projeto/máquina), projetos multi-PDF e índice de ajuda |

## Planejamento e Execução

| Documento | Descrição |
| --- | --- |
| [`PRODUCT.md`](./PRODUCT.md) | Verdade de produto do Extract (esquema Impeccable) |
| [`.tasks/00-manifest.md`](./.tasks/00-manifest.md) | Manifesto de tarefas, andamento e grafo de dependências |
| [`.memory/00-index.md`](./.memory/00-index.md) | Memória do projeto: status atual e ponto de retomada, decisões, changelog, dúvidas em aberto e notas de ambiente |
