# Changelog Cronológico

Todos os commits abaixo foram feitos em 2026-12-01 (histórico completo: `git log`). Versão = valor de `package.json` no commit. Commits `docs:`/`test:` não alteram a versão.

| Versão | Commit | Tipo | Descrição |
| --- | --- | --- | --- |
| 0.0.0 | `d9c8e09` | docs | `AGENTS.md`, `CLAUDE.md`, `PRODUCT.md` e `.specs/` completos |
| 0.0.0 | `f5dec6a` | chore | Scaffold Vue, Pinia, Vitest e `validation-br` |
| 0.1.0 | `df1db37` | feat | 4 logos monocromáticas (claro/escuro, transparentes) |
| 0.2.0 | `110549f` | feat | Classificador semântico e auditor de células (`validation-br`) com TDD |
| 0.3.0 | `fab3035` | feat | Workbench Vue + Pinia validado com `/impeccable` |
| 0.3.0 | `2eb45ef`, `54f851b`, `8f1df16` | docs | `DESIGN.md`, `.tasks/`, priorização PDF→XLSX (somente `.xlsx`) |
| 0.4.0 | `03f651b` | feat | Leitor `pdfjs-dist` e heurísticas multi-página (TDD) |
| 0.4.1 | `87d3113` | fix | Remove `isEvalSupported` (pdfjs v6) |
| 0.5.0 | `63e83ac` | feat | Exportador `.xlsx` com `exceljs` |
| 0.6.0 | `6b05a68` | feat | Cache `~/.extract/` com cópia do PDF e escrita atômica |
| 0.7.0 | `6c2e45c` | feat | CLI direta PDF → `.xlsx` |
| 0.7.0 | `3299b4c` | test | Retries de limpeza temporária no Windows |
| 0.8.0 | `f3c3032` | feat | Electron main + preload IPC + drag-and-drop real |
| 0.8.0 | `8443772`, `7cafb39` | docs | Manifesto atualizado; specs de abas, VOs e ferramentas locais |
| 0.9.0 | `f67d619` | feat | Formatadores por Value-Object e nome PT-BR |
| 0.10.0 | `f332d1d` | feat | Abas de projeto na Title Bar e de tabela fecháveis |
| 0.11.0 | `d83a995` | feat | Chat estilo Antigravity + ferramentas locais + consentimento de nuvem |
| 0.11.0 | `ec1dcbe`, `7c7d57f` | docs | `DESIGN.md`; spec 09 e tarefas T11–T17 |
| 0.11.1 | `6490c2a` | fix | Valor interno imutável; formatação só de exibição/exportação |
| 0.11.2 | `3728845` | fix | Title Bar integrada sem menu, ícone próprio, botão único de paleta |
| 0.12.0 | `feeb659` | feat | Tema/paleta em 1 clique, `nativeTheme`, gavetas em `top:40px`, export multi-aba |
| 0.13.0 | `8179b4b` | feat | Bridge real do `agy` (descoberta e execução) com TDD |
| 0.14.0 | `f25c838` | feat | Projetos multi-PDF em `~/.extract/projects` e Sidebar de arquivos |
| 0.15.0 | `bf437c1` | feat | Registro de ferramentas e `ExecuteAgentToolUseCase` |
| 0.16.0 | `2927eb3` | feat | Permissões cruas `once`/`project`/`machine` e cartão no chat |
| 0.17.0 | `170d487` | feat | 15 ferramentas determinísticas de tabela, cache, projeto e `.xlsx` |
| 0.18.0 | `d6cd2f0` | feat | `fs.*`, `shell.run_command` e extração em lote de pasta |
| 0.19.0 | `98f2df7` | feat | `web.search` e `web.fetch` sob permissão |
| 0.20.0 | `0585368` | feat | Botão de Ajuda (`?`/`F1`), índice de ferramentas e gestão de permissões |
| 0.20.1 | `0cf8f57` | fix | Ajustes da revisão `/impeccable` (accent-color, token de sombra, foco, mono, copy, escopo do export) |
| 0.20.1 | `6b20a05` | docs | Consolidação do status das tarefas e criação da memória `.memory/` |
| 0.20.2 | `2c8b3e2` | fix | Clona proxies reativos do Vue antes do `ipcRenderer.invoke` na exportação `.xlsx` |
| 0.21.0 | `750d0dd` | feat | T14: `ActiveWorkspaceStateService`, `project.open`, wiring de tabela ativa no Main e testes unitários completos |
| 0.22.0 | `af5745b` | feat | T11: unificação de `listProjects`/`openProject` no gateway, store e WelcomeView |
| 0.23.0 | `99b3937` | feat | T06: `ValidateTableColumnsUseCase`, regra D06 CPF×Telefone, suporte a `+55` e suíte de bordas |
| 0.24.0 | `6e70092` | feat | T07: `deleteEntry`, abertura do `original.pdf`, 4 use cases de cache e ações na WelcomeView |
| 0.25.0 | `bafae22` | feat | T20: porta `ITabularFileReaderPort`, adaptadores PDF/Excel/CSV, `IngestTabularFileUseCase` e UI |
| 0.26.0 | `4a6cb18` | feat | T19: `BaseDrawer.vue`, `ToastStack.vue`, animações no chat, primitivos em `tokens.css` e export só da aba |
| 0.26.1 | `6d0e9ad` | fix | Chat inicia fechado e só aparece com projeto aberto; Welcome centralizada e discreta sem fluxo de trabalho |
| 0.27.0 | `15afcae` | feat | T13: decomposição recursiva de `$(...)`/crases/`%VAR%`/`$env:` e `isSensitiveShellKey` |
| 0.28.0 | `9e8c5c3` | feat | T16: proteção SSRF, bloqueio de PII em `web.search` e testes de erro HTTP/offline |
| 0.29.0 | `c1fcb25` | feat | T21: persistência de `exportPreferences` por tabela em `working-state.json` |
| 0.30.0 | — | feat | T09/T12/T13/T15: loop JSON estruturado `agy` ↔ ferramentas, streaming/cancelamento, cartão de permissão com retomada automática e confirmação sensível, proteção symlink e suíte `fs.*` |

## Progressão dos testes

`0.13.0`: 19 → `0.14.0`: 21 → `0.15.0`: 23 → `0.16.0`: 25 → `0.17.0`: 26 → `0.18.0`: 27 → `0.19.0`: 28 → `0.20.0`/`0.20.2`: **29** → `0.21.0`: **34** → `0.22.0`: **35** → `0.23.0`: **38** → `0.24.0`: **39** → `0.25.0`/`0.26.1`: **43** → `0.27.0`: **44** → `0.28.0`: **45** → `0.29.0`: **46** → `0.30.0`: **50** (19 arquivos).
