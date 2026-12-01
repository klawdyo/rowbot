# T18 — Polimento de Tema 1-Clique, Hover Global no Escuro, Drawers e Escopo de Exportação

- **Status**: Concluída — aguardando confirmação do usuário no Windows (hover dos botões nativos)
- **Dependências**: `T03`, `T04`, `T08`
- **Especificações**: `.specs/06-xls-export.md`, `.specs/08-ui-ux-and-branding.md`

## Resumo
Simplificar o painel de Tema e Aparência para seleção direta em 1 clique sobre a prévia clara ou escura de cada cor (sem botões redundantes de Claro/Escuro ou Aplicar), corrigir o destaque de hover nos botões nativos do Windows (`nativeTheme.themeSource`) e em todo o tema escuro, evitar sobreposição dos drawers com os controles nativos da Title Bar (`top: 40px`), remover o botão redundante de Exportar da Activity Bar e permitir exportar tabela ativa ou todas as tabelas do arquivo em abas `.xlsx`.

## Critérios de Aceite
- [x] `LogoGalleryPanel.vue` sem seção redundante de Claro/Escuro e sem botão `Aplicar`: clicar na prévia `Fundo escuro` ou `Fundo claro` de qualquer cor aplica tema + paleta em 1 clique.
- [ ] `nativeTheme.themeSource` sincronizado em `main.ts` para hover nativo visível nos botões Minimizar/Maximizar/Fechar no tema escuro e no tema claro.
- [x] `--bg-surface-hover` e estados `:hover` revisados globalmente no tema escuro para contraste nítido.
- [x] Drawers posicionados abaixo da Title Bar (`top: 40px`) sem colidir com controles nativos da janela.
- [x] Botão redundante `Exportar` removido da Activity Bar; `ExportDrawer.vue` oferece exportar apenas a tabela ativa ou todas as tabelas do arquivo em abas separadas `.xlsx`.
- [x] Validado visualmente com `/impeccable`.


## Status Consolidado (v0.20.1 — 2026-12-01)

**Situação**: Concluída — aguardando confirmação do usuário no Windows (hover dos botões nativos)

**Commits**:
- 3728845 (v0.11.2)
- feeb659 (v0.12.0)
- 0cf8f57 (v0.20.1)

**Entregue**:
- Painel de tema com clique direto na prévia escura/clara de cada cor, sem botões "Aplicar" ou "Escuro/Claro" (verificado no navegador).
- Hover em tema escuro reforçado (`--bg-surface-hover`, `--bg-hover-subtle`); gavetas abaixo da Title Bar (`top: 40px`).
- Exportar removido da Activity Bar; exportação da tabela ativa ou de todas as tabelas em abas `.xlsx`.
- **Respondido ao usuário**: exportar pertence ao arquivo/tabela, então fica na barra da tabela, não na lateral.

**Pendências e pontos de atenção**:
- Critério 2: `nativeTheme.themeSource` está implementado, mas o hover dos botões nativos só pode ser confirmado no Electron/Windows pelo usuário.
