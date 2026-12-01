---
name: Extract Workbench
description: Workbench desktop inspirado no VS Code para extração de tabelas em PDF, auditoria BR e exportação XLS/XLSX
colors:
  shell-dark: "#141619"
  sidebar-dark: "#181b20"
  editor-dark: "#1d2127"
  surface-dark: "#232830"
  border-dark-subtle: "#2b313c"
  border-dark-strong: "#394252"
  text-dark-primary: "#e8ecf2"
  text-dark-secondary: "#a4aebd"
  text-dark-muted: "#7f8a9c"
  shell-light: "#eef1f5"
  sidebar-light: "#f5f7fa"
  editor-light: "#ffffff"
  surface-light: "#f7f9fb"
  border-light-subtle: "#dce2ea"
  border-light-strong: "#c2cbd7"
  text-light-primary: "#141923"
  text-light-secondary: "#4a5568"
  text-light-muted: "#647084"
  accent-cobalt-button-dark: "#1d5fd1"
  accent-cobalt-primary-dark: "#3b8ff7"
  accent-cobalt-light: "#1d4ed8"
  accent-emerald-button-dark: "#0f766e"
  accent-indigo-button-dark: "#4f46e5"
  accent-amber-button-dark: "#b45309"
  status-error-dark: "#ff8a8a"
  status-error-light: "#b91c1c"
  status-warning-dark: "#f6c453"
  status-warning-light: "#92400e"
  status-success-dark: "#5eead4"
  status-success-light: "#0f766e"
typography:
  headline:
    fontFamily: "'Segoe UI Variable', 'Segoe UI', -apple-system, BlinkMacSystemFont, Roboto, sans-serif"
    fontSize: "24px"
    fontWeight: 500
    lineHeight: 1.15
    letterSpacing: "-0.02em"
  title:
    fontFamily: "'Segoe UI Variable', 'Segoe UI', -apple-system, BlinkMacSystemFont, Roboto, sans-serif"
    fontSize: "16px"
    fontWeight: 500
    lineHeight: 1.3
  body:
    fontFamily: "'Segoe UI Variable', 'Segoe UI', -apple-system, BlinkMacSystemFont, Roboto, sans-serif"
    fontSize: "13px"
    fontWeight: 400
    lineHeight: 1.45
  label:
    fontFamily: "'Segoe UI Variable', 'Segoe UI', -apple-system, BlinkMacSystemFont, Roboto, sans-serif"
    fontSize: "12px"
    fontWeight: 500
    lineHeight: 1.35
  mono:
    fontFamily: "'Cascadia Code', 'Consolas', 'JetBrains Mono', ui-monospace, monospace"
    fontSize: "11.5px"
    fontWeight: 400
    lineHeight: 1.4
rounded:
  sm: "4px"
  md: "6px"
  lg: "8px"
  pill: "999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "24px"
components:
  button-primary:
    backgroundColor: "{colors.accent-cobalt-button-dark}"
    textColor: "#ffffff"
    rounded: "{rounded.sm}"
    padding: "6px 13px"
  button-secondary:
    backgroundColor: "{colors.surface-dark}"
    textColor: "{colors.text-dark-primary}"
    rounded: "{rounded.sm}"
    padding: "6px 12px"
  status-bar:
    backgroundColor: "{colors.accent-cobalt-light}"
    textColor: "#ffffff"
    height: "24px"
---

## Overview

O sistema visual do **Extract** materializa um **workbench desktop técnico** inspirado no Visual Studio Code (modo *Operate*). A hierarquia visual privilegia leitura rápida de tabelas densas, contraste rigoroso em ambos os temas (escuro e claro) e identificação imediata de inconsistências cadastrais em colunas de E-mail, CPF (`validation-br`) e Telefone.

## Colors

- **Estratégia**: *Restrained* — neutros calibrados em duas camadas estruturais (`shell` + `sidebar` vs. `editor` de conteúdo) acompanhados por **1 cor monocromática de acento** selecionável entre 4 opções aprovadas (`cobalt`, `emerald`, `indigo`, `amber`).
- **Regra de contraste WCAG AA (≥4,5:1)**:
  - No tema escuro, preenchimentos de botões primários com texto branco utilizam o token dedicado `--accent-button-bg` (contraste medido entre `5,02:1` e `6,29:1` em repouso e `≥7,09:1` no hover).
  - Cores semânticas (`error`, `warning`, `success`) são reservadas exclusivamente a validação de células, alertas do CLI `agy` e status de extração — nunca usadas como decoração.

## Typography

- **Família única de trabalho**: `'Segoe UI Variable', 'Segoe UI', -apple-system, BlinkMacSystemFont, Roboto, sans-serif` para toda a interface.
- **Monoespaçada restrita (`.mono-data`)**: utilizada exclusivamente para caminhos de arquivo (`~/.extract/cache`), flags de CLI (`agy --dangerously-skip-permissions`) e nomes de arquivo `.svg`.
- **Numerais tabulares (`.tabular-nums`)**: obrigatórios em CPFs, telefones, contagem de linhas, faixas de página e contadores de inconsistências.

## Layout

- **Hierarquia visual em dois níveis (`100vh` sem rolagem externa)**:
  - **Nível 1 — Title Bar (`40px`)**: logo `Extract` + abas de **Projetos (PDFs)** abertos simultaneamente (marcador de status verde/vermelho, botão `×` no hover/ativo, fechamento via clique do scroll) + botão `+` para abrir a tela Welcome. Quando 0 projetos estão abertos, o app exibe apenas a tela Welcome sem sidebar de projeto.
  - **Nível 2 — Escopo do Projeto Ativo**: Activity Bar (`46px`) + Sidebar (`256px`) exibindo exclusivamente as tabelas e diagnósticos do projeto em foco + barra de abas fecháveis de tabelas (com marcador de status, `×` no hover e clique do scroll) + Grade Tabular com cabeçalhos limpos e formatador determinístico local por coluna.
  - **Painel Inferior (`AgentChatPanel.vue`)**: redimensionável/recolhível, diferenciando visualmente usuário (balão à direita), cadeia de execução/pensamento (etapas com selo `Local` ou `Nuvem`), resposta do modelo (esquerda), cartão de consentimento explícito para nuvem e avisos de sistema (pílula central).
  - **Status Bar (`24px`)**: cache `~/.extract`, contagem de projetos abertos, linhas/colunas, inconsistências, agente `agy` e versão semântica.

## Elevation & Depth

- A separação entre regiões do workbench é feita por **camadas tonais** e **bordas hairline de `1px`** (`--border-subtle` / `--border-strong`), sem sombras decorativas em painéis fixos.
- Sombras com deslocamento real (`--shadow-popover` e `--shadow-drawer`) são reservadas exclusivamente a camadas sobrepostas (seletor de agentes `agy`, drawers de exportação/logo e overlay global de arraste).

## Shapes

- Cantos contidos e funcionais: `4px`–`5px` em botões, inputs e abas; `6px` em blocos de mensagem e itens de fluxo; `8px` na zona de drag-and-drop; `999px` apenas em badges de contagem numérica.
- Zero bordas laterais coloridas maiores que `1px`.

## Components

- **Grade de Revisão (`TableReviewView.vue`)**: cabeçalho `sticky`, seletor semântico por coluna (`Texto`, `CPF`, `E-mail`, `Telefone`), realce acessível de células inválidas combinando fundo semântico + borda interna `1px` + ícone `AlertTriangle` + rótulo explícito.
- **Drawer de Exportação (`ExportDrawer.vue`)**: seletor `.xls (BIFF8)` / `.xlsx`, toggle de cabeçalho, escopo de linhas, reordenação dupla (drag-and-drop + botões `↑`/`↓` com moldura visível) e prévia de ordem final.
- **Painel de Chat (`AgentChatPanel.vue`)**: inicia sem agente selecionado, consulta agentes locais sob demanda, exibe selo explícito `--dangerously-skip-permissions` e cartão de confirmação `Aplicar na tabela` com auto-scroll seguro.

## Do's and Don'ts

- **Faça**: mantenha todos os estados interativos (`hover`, `focus-visible`, `active`, `disabled`, `empty`, `error`), estilize `::selection` e scrollbars pelos tokens e comunique erros sempre com cor + ícone + texto.
- **Não faça**: nunca adicione kickers/eyebrows acima de títulos, nunca use emojis/Unicode no lugar de ícones `@lucide/vue`, nunca use texto com gradiente e nunca aninhe cartões dentro de cartões.
