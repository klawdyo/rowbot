---
version: 1
slug: "src-renderer-app-vue"
primary_target: "src/renderer/App.vue"
related_targets: []
---

# Surface Brief — Extract Workbench (`src/renderer/App.vue`)

- **Escopo**: Workbench desktop completo do aplicativo Extract (Welcome View estilo VS Code, Workspace de revisão de tabela extraída com validação Email/CPF/Telefone, Drawer de exportação `.xls`/`.xlsx`, Painel inferior de chat `agy` e seletor/galeria de opções de logo).
- **Modo**: Operate (code-led).
- **Audiência e Tarefa**: Usuários técnicos/operacionais de desktop que arrastam PDFs multi-página com tabelas, auditam inconsistências de Email, CPF (`validation-br`) e Telefone, ajustam dados manualmente ou via `agy --dangerously-skip-permissions` e exportam `.xls`/`.xlsx` com colunas selecionadas e reordenadas.
- **Restrições do Brief**: Estrutura inspirada no Visual Studio Code (Welcome com logo, Start, Recent, convite explícito de drag-and-drop; Activity Bar, Sidebar, Editor Tabs, Painel inferior de chat `agy` sem agente pré-selecionado, Status Bar); temas claro e escuro; logo monocromática com gradientes sutis e fundo transparente em opções para aprovação.

## Direction contract

THESIS: Um workbench desktop de extração tabular que entrega familiaridade imediata de IDE (VS Code) elevada por trilhos semânticos de auditoria em tempo real nas colunas de Email, CPF e Telefone — recusando interfaces genéricas de "conversor online com caixa gigante vazia".

OWN-WORLD: Superfícies neutras calibradas em duas camadas (shell grafite/ardósia profundo `#141619` + superfície de trabalho `#1B1E23` no escuro; papel técnico `#F4F5F7` + superfície `#FFFFFF` no claro) com bordas hairline de 1px, tipografia sans limpa de trabalho (`Segoe UI Variable` / `Inter` / `IBM Plex Sans`) e numerais tabulares (`tabular-nums`) para dados, somadas a 1 cor monocromática de acento selecionável (Cobalto, Esmeralda, Índigo ou Âmbar) e tokens semânticos de erro/aviso/sucesso de alto contraste.

STORY: O usuário entende em dois segundos que pode arrastar um PDF ou abrir um cache recente em `~/.extract/`; ao abrir uma tabela, identifica imediatamente quais colunas são Email, CPF e Telefone, quantas células falharam e como corrigir, pedir edição ao agente `agy` no painel inferior ou exportar `.xls`/`.xlsx`.

FIRST VIEWPORT: Shell desktop completo `100vh` sem rolagem externa: Title Bar compacta com logo Extract + alternador de tema e seletor de paleta de logo; Activity Bar estreita (`48px`); Sidebar colapsável (`256px`) com cache local (`~/.extract/`) e tabelas do PDF; área principal exibindo Welcome (duas colunas assimétricas inspiradas no VS Code: Start + Recent à esquerda, Drop Zone + Guia Rápido à direita) ou Grade Tabular com barra de abas, banner de mesclagem e filtros de inconsistência; painel inferior redimensionável do chat `agy`; Status Bar de `24px`.

FORM: Workbench técnico inspirado no Visual Studio Code (brief-pinned, posição 1 da lista fundamentada). `seed:a7c80012839fe280`.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
