# T19 — Centralização de UI, Drawer Unificado, Animações, Toasts e Escopo de Exportação

- **Status**: Concluída — `BaseDrawer.vue`, `ToastStack.vue`, animações do chat, centralização de primitivos e exportação exclusiva da aba ativa entregues
- **Dependências**: `T03`, `T17`, `T18`
- **Especificações**: `.specs/06-xls-export.md`, `.specs/08-ui-ux-and-branding.md`

## Resumo
Centralizar componentes de interface duplicados, criar um componente de **Drawer Unificado** com animação padrão do sistema, adicionar animações de abertura/processamento no painel de chat e formatações determinísticas, substituir o `statusBanner` fixo (que desloca o layout) por **notificações toast temporárias** no canto inferior direito e remover o seletor de escopo global do `ExportDrawer.vue` (pois o botão de exportar pertence exclusivamente à aba da tabela ativa).

## Achados da Auditoria de Centralização (Base Atual)
- `.drawer-backdrop` / `.drawer-header` duplicados em `ExportDrawer.vue` e `ToolsHelpDrawer.vue` (e `LogoGalleryPanel.vue` com padrão próprio).
- `.primary-btn` e `.secondary-btn` duplicados em `ExportDrawer.vue`, `TableReviewView.vue` e `WelcomeView.vue`.
- `.privacy-badge`, `.semantic-tag`, `.item-badge` e `.status-dot` estilizados separadamente em múltiplos componentes.
- Nenhuma `<Transition>` ou `@keyframes` aplicada em drawers, painel de chat ou feedback de processamento.
- `statusBanner` em `App.vue` empurra o conteúdo para baixo entre a Title Bar e as abas de tabela.

## Critérios de Aceite
- [x] **Exportação sem escopo global**: remover o bloco `Escopo da exportação` (`Apenas esta tabela` / `Todas do arquivo`) do `ExportDrawer.vue`; o botão Exportar da tabela exporta diretamente a tabela daquela aba.
- [x] **Drawer Unificado (`BaseDrawer.vue`)**: criar componente compartilhado em `src/shared/ui/BaseDrawer.vue` com `<Transition>` suave de entrada/saída, backdrop padrão, `top: 40px` (abaixo da Title Bar) e slots padronizados; migrar `ExportDrawer.vue`, `ToolsHelpDrawer.vue` e `LogoGalleryPanel.vue` para utilizá-lo.
- [x] **Centralização de Primitivos UI**: extrair estilos/componentes compartilhados (`.primary-btn`, `.secondary-btn`, `.icon-btn`, `.status-dot`, badges de status) evitando duplicação nos `.vue` de cada feature.
- [x] **Animações de Painel e Processamento**:
  - Transição suave ao expandir/recolher o painel inferior de chat (`AgentChatPanel.vue`).
  - Feedback animado visível durante formatações determinísticas e execução de etapas do agente (indicando origem e células afetadas).
- [x] **Notificações Toast Flutuantes**: substituir `statusBanner` (e feedback de exportação) por toasts temporários no canto inferior direito com animação e auto-fechamento, sem deslocar o layout.
- [x] Validar todas as alterações com `/impeccable` e incrementar versão semântica (`feat(ui): ...`).

## Status Consolidado (v0.26.0 — 2026-12-01)

**Situação**: Concluída — primitivos centralizados em `tokens.css`, `BaseDrawer.vue` com `<Transition>`, `ToastStack.vue` flutuante, animações no `AgentChatPanel.vue`, exportação sem escopo global e detector `/impeccable` com 0 erros bloqueantes.
