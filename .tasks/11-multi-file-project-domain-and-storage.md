# T11 — Modelo de Projetos com Múltiplos Arquivos PDF e Sidebar de Arquivos

- **Status**: Concluída — projetos multi-PDF listados na Welcome, abertos na Title Bar e exibidos na Sidebar
- **Dependências**: `T04`, `T07`
- **Especificações**: `.specs/05-cache-and-storage.md`, `.specs/08-ui-ux-and-branding.md`, `.specs/09-agent-tools-permissions-and-help.md`

## Resumo
Evoluir o conceito de projeto para permitir que **um projeto contenha 1 ou múltiplos arquivos PDF** em `~/.extract/projects/<project-id>/files/<file-id>/`, reorganizando a hierarquia em 3 níveis limpos: **Projetos na Title Bar** → **Arquivos PDF e Tabelas do Projeto Ativo na Sidebar** → **Abas de Tabela no Editor**.

## Plano TDD e Critérios de Aceite
- [x] Definir interfaces `IExtractProject`, `IProjectPdfFile` e `IProjectRepositoryPort` (`*.interface.ts`).
- [x] Implementar `HomeDirectoryProjectRepositoryAdapter` com testes TDD (criação de projeto vazio ou multi-PDF, adição de novos PDFs a um projeto existente, migração compatível de entradas antigas em `~/.extract/cache/`, gravação atômica de `project.json` e `projects-index.json`).
- [x] Atualizar `useWorkspaceStore` para manter projetos multi-arquivo abertos na Title Bar e listar na Sidebar **os arquivos PDF daquele projeto** com suas respectivas tabelas e marcadores de status (válido vs. erro).
- [x] Validar atualização visual da Sidebar multi-arquivo com `/impeccable`.
- [x] Incrementar versão semântica em commit `feat(projects): ...`.


## Status Consolidado (v0.22.0 — 2026-12-01)

**Situação**: Concluída — `IAppGatewayPort`, `ElectronIpcGatewayAdapter`, `PreviewAppGatewayAdapter`, `useWorkspaceStore` e `WelcomeView` unificados para listar e abrir projetos multi-PDF (`~/.extract/projects/`).

**Commits**:
- f25c838 (v0.14.0)
- feat(projects) em `0.22.0`: `listProjects`, `openProject`, exibição na WelcomeView e teste TDD na store.

**Entregue**:
- `IExtractProject`, `IProjectRepositoryPort` e `HomeDirectoryProjectAdapter` em `~/.extract/projects/<id>/{project.json,files/<file-id>/}` + `projects-index.json`.
- IPC `list/create/load-project` e `add-pdf-to-project`; store `addPdfToActiveProject`/`focusProjectFile`; Sidebar com "Arquivos PDF (N)" e botão "+ Adicionar".

**Pendências e pontos de atenção**:
- **Critério 3**: a tela Welcome e as abas da Title Bar ainda usam o cache legado; `listProjects` não é consumido pelo renderer — projetos criados por `project.batch_extract_folder` ficam **invisíveis na UI**.
- O primeiro PDF de um projeto continua em `~/.extract/cache/` e só PDFs adicionados vão para `projects/`; edições salvam via `saveWorkingState` legado (`saveFileWorkingState` do projeto não é usado).
- Ferramenta `project.open` (listada em T14) não existe.
- Decidir migração/unificação definitiva cache legado → projetos.
