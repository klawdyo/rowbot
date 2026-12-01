# 08 — Interface estilo VS Code, Logo e Validação `/impeccable`

Este documento especifica o desenho de interface (Vue 3 + Pinia), os requisitos de marca/logo e o protocolo obrigatório de validação com `/impeccable`.

---

## 1. Anatomia da Interface (Inspiração VS Code — Modo Operate)

A interface segue a ergonomia produtiva de um **workbench desktop** familiar a usuários do Visual Studio Code, priorizando escaneabilidade, precisão tipográfica, densidade saudável para dados tabulares e ausência de ornamentação gratuita:

```text
┌──────────────────────────────────────────────────────────────────────────────┐
│ Title Bar: [Logo Extract] Extract — <arquivo.pdf>   [Tema ☀/☾] [Exportar]   │
├───┬────────────────────┬─────────────────────────────────────────────────────┤
│ A │ Sidebar (Explorer) │ Editor Tabs: [Welcome] [tabela-1.pdf • 142 linhas]  │
│ c │                    ├─────────────────────────────────────────────────────┤
│ t │ • Cache Local      │                                                     │
│ i │   (~/.extract)     │  Área Principal:                                    │
│ v │   - folha-2026.pdf │  • Tela Welcome (quando nenhum doc ou aba Welcome)  │
│ i │   - cadastro.pdf   │  • OU Grade da Tabela Extraída + Banner de Mescla   │
│ t │                    │    + Badges (Email / CPF / Telefone) + Filtros      │
│ y │ • Tabelas no PDF   │                                                     │
│   │   - Tabela 1 (p1-3)├─────────────────────────────────────────────────────┤
│ B │   - Tabela 2 (p4-5)│ Bottom Panel (Redimensionável/Recolhível):          │
│ a │                    │ [Chat Antigravity (agy)] [Agente: Selecionar... ▾]  │
│ r │ • Diagnósticos     │  Histórico + Input para solicitar alterações        │
├───┴────────────────────┴─────────────────────────────────────────────────────┤
│ Status Bar: ~/.extract │ 142 linhas │ 3 inconsistências │ agy: sem agente    │
└──────────────────────────────────────────────────────────────────────────────┘
```

### 1.1 Tela Inicial (`WelcomeView.vue`)
Baseada diretamente na tela **Welcome** do VS Code enviada como referência:
- **Cabeçalho**: Logo **Extract** + subtítulo objetivo (*"Extração e auditoria local de tabelas em PDF"*).
- **Coluna Esquerda**:
  - **Start**:
    - `Abrir arquivo PDF...` (abre seletor nativo ou simula carregamento na prévia).
    - `Arrastar PDF para começar` (foca/destaca a área de drag-and-drop).
    - `Abrir pasta de cache (~/.extract)` (atalho direto ao repositório local).
    - `Galeria da Logo (Aprovação)` (permite alternar e comparar as opções monocromáticas da logo em claro/escuro durante a aprovação).
  - **Recent**:
    - Lista os últimos PDFs analisados armazenados em `~/.extract/`, exibindo nome do arquivo, caminho truncado com tooltip, quantidade de tabelas/linhas e badge de inconsistências pendentes (ou "Validado").
- **Coluna Direita**:
  - **Zona de Drag-and-Drop Dedicada**: cartão de soltura limpo, preciso e com feedback de estado `dragover` (além de um **overlay global de drag-and-drop** quando o usuário arrasta um PDF sobre qualquer parte da janela).
  - **Guia Rápido (Walkthroughs estilo VS Code)**: 3 cartões compactos e úteis que ensinam o fluxo real:
    1. *Arraste PDFs multi-página* — heurísticas de costura e limpeza de texto externo.
    2. *Auditoria automática BR* — detecção de Email, CPF (`validation-br`) e Telefone com marcação de erros.
    3. *Edite com `agy` e exporte XLS* — ajuste colunas via chat inferior e exporte `.xls`/`.xlsx` na ordem desejada.

### 1.2 Tela de Workspace & Revisão de Tabela (`TableReviewView.vue`)
- **Barra de Abas de Tabelas**: quando o PDF tiver múltiplas tabelas, cada tabela aparece como aba navegável com contagem de linhas e faixa de páginas (`Tabela 1 · p.1–3`).
- **Banner de Mesclagem (`MergeTablesBanner.vue`)**: aparece automaticamente quando o motor detecta tabelas com as mesmas colunas na mesma ordem, permitindo **Unificar** ou **Manter separadas**.
- **Toolbar da Grade**:
  - Busca rápida textual.
  - Filtros segmentados: `Todas (N)` | `Inconsistências (K)` | `Válidas (M)`.
  - Botão `Reprocessar do Cache` (com seletor de perfil heurístico).
  - Botão primário `Exportar XLS/XLSX`.
- **Grade de Dados**:
  - Cabeçalho fixo (`sticky`) com nome da coluna, badge semântico (`CPF`, `Email`, `Telefone` ou `Texto`) clicável para reclassificação manual, e badge de erro caso haja células divergentes na coluna.
  - Células com `font-variant-numeric: tabular-nums` para leitura perfeita de CPFs, telefones e índices de linha.
  - Células inconsistentes marcadas com cor semântica de erro + ícone explícito + motivo acessível no hover/foco.
  - Edição inline via duplo clique ou `Enter`, revalidando imediatamente ao confirmar.

### 1.3 Painel de Exportação (`ExportDrawer.vue`)
- Drawer lateral direito sobreposto (não bloqueia a compreensão dos dados atrás) contendo:
  - Seletor de formato: `.xls (BIFF8)` | `.xlsx (OpenXML)`.
  - Toggle `Incluir linha de cabeçalho`.
  - Seletor de escopo de linhas (`Todas`, `Apenas válidas`, `Filtro atual`).
  - Lista interativa de colunas com checkbox, badge semântico, handle de drag-and-drop e botões acessíveis `↑` / `↓` para reordenação.
  - Prévia da sequência de colunas e botão primário `Exportar planilha`.

### 1.4 Painel Inferior de Chat Antigravity (`AgentChatPanel.vue`)
- Estilo painel inferior do VS Code, redimensionável verticalmente e recolhível.
- Header com:
  - Título `Antigravity Chat (agy)` + indicador `CLI --dangerously-skip-permissions`.
  - Seletor de agente iniciando em **`Nenhum agente selecionado`**; ao clicar, consulta agentes instalados (`agy agents` + fallback `agy models`) e exibe lista selecionável com botão atualizar.
  - Ações: `Limpar`, `Minimizar/Expandir`.
- Corpo com histórico de mensagens, chips de ações rápidas sugeridas (ex.: *"Padronizar CPFs"*, *"Corrigir espaços nos e-mails"*), cartão de preview de alterações com botões `Aplicar` / `Desfazer`, e campo de entrada bloqueado/orientado caso nenhum agente tenha sido escolhido ainda.

---

## 2. Diretrizes da Logo (Opções para Aprovação)

- **Formato**: ícone geométrico vetorial (`.svg` com fundo **100% transparente**, pronto para exportação em `.png`/`.ico` para Electron e renderização direta em Vue).
- **Conceito visual**: uma folha/documento tabular estruturado com grade limpa e sinal sutil de extração/feixe de linhas — reconhecível de `16×16px` (tray/aba) até `512×512px` (instalador/Welcome).
- **Regra de cor**: **1 cor base monocromática com no máximo gradientes sutis** (sem multicolorido).
- **Variantes obrigatórias**:
  - Versão dedicada para **fundo escuro** (luminosidade e contraste calibrados para superfícies escuras).
  - Versão dedicada para **fundo claro** (tonalidade aprofundada para alto contraste em superfícies claras).
- **Opções entregues para escolha do usuário**:
  1. **Azul Cobalto (`cobalt`)** — afinidade direta com VS Code e ferramentas técnicas.
  2. **Verde Esmeralda / Teal (`emerald`)** — remissão imediata a planilhas e validação positiva.
  3. **Índigo Profundo (`indigo`)** — sobriedade analítica e engenharia de dados.
  4. **Âmbar / Cobre Técnico (`amber`)** — contraste quente e marcante sobre grafite escuro ou papel claro.

---

## 3. Protocolo `/impeccable`

- Toda tela é classificada no modo **Operate** (`impeccable concept-seed --scope direction --mode operate`).
- Antes de escrever qualquer componente UI, ler `craft-floor.md` e registrar o contrato de direção em `.impeccable/surfaces/`.
- Após construir as telas em Vue:
  1. Executar a aplicação localmente e inspecionar via navegador nos viewports desktop (`1440×900` e `1280×800`), validando **tema escuro**, **tema claro**, **Welcome**, **Tabela com erros**, **Export Drawer**, **Painel `agy`** e **Galeria de Logos**.
  2. Executar `impeccable.cmd detect --json` sobre os arquivos de UI e corrigir qualquer violação mecânica.
  3. Submeter as capturas e código ao finish reviewer independente e documentar o sistema final em `DESIGN.md` e `.impeccable/design.json`.
