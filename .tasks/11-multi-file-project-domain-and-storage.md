# T11 — Modelo de Projetos com Múltiplos Arquivos PDF e Sidebar de Arquivos

- **Status**: Pendente
- **Dependências**: `T04`, `T07`
- **Especificações**: `.specs/05-cache-and-storage.md`, `.specs/08-ui-ux-and-branding.md`, `.specs/09-agent-tools-permissions-and-help.md`

## Resumo
Evoluir o conceito de projeto para permitir que **um projeto contenha 1 ou múltiplos arquivos PDF** em `~/.extract/projects/<project-id>/files/<file-id>/`, reorganizando a hierarquia em 3 níveis limpos: **Projetos na Title Bar** → **Arquivos PDF e Tabelas do Projeto Ativo na Sidebar** → **Abas de Tabela no Editor**.

## Plano TDD e Critérios de Aceite
- [ ] Definir interfaces `IExtractProject`, `IProjectPdfFile` e `IProjectRepositoryPort` (`*.interface.ts`).
- [ ] Implementar `HomeDirectoryProjectRepositoryAdapter` com testes TDD (criação de projeto vazio ou multi-PDF, adição de novos PDFs a um projeto existente, migração compatível de entradas antigas em `~/.extract/cache/`, gravação atômica de `project.json` e `projects-index.json`).
- [ ] Atualizar `useWorkspaceStore` para manter projetos multi-arquivo abertos na Title Bar e listar na Sidebar **os arquivos PDF daquele projeto** com suas respectivas tabelas e marcadores de status (válido vs. erro).
- [ ] Validar atualização visual da Sidebar multi-arquivo com `/impeccable`.
- [ ] Incrementar versão semântica em commit `feat(projects): ...`.
