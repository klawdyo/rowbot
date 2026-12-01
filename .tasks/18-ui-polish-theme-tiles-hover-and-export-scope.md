# T18 — Polimento de Tema 1-Clique, Hover Global no Escuro, Drawers e Escopo de Exportação

- **Status**: Em andamento
- **Dependências**: `T03`, `T04`, `T08`
- **Especificações**: `.specs/06-xls-export.md`, `.specs/08-ui-ux-and-branding.md`

## Resumo
Simplificar o painel de Tema e Aparência para seleção direta em 1 clique sobre a prévia clara ou escura de cada cor (sem botões redundantes de Claro/Escuro ou Aplicar), corrigir o destaque de hover nos botões nativos do Windows (`nativeTheme.themeSource`) e em todo o tema escuro, evitar sobreposição dos drawers com os controles nativos da Title Bar (`top: 40px`), remover o botão redundante de Exportar da Activity Bar e permitir exportar tabela ativa ou todas as tabelas do arquivo em abas `.xlsx`.

## Critérios de Aceite
- [ ] `LogoGalleryPanel.vue` sem seção redundante de Claro/Escuro e sem botão `Aplicar`: clicar na prévia `Fundo escuro` ou `Fundo claro` de qualquer cor aplica tema + paleta em 1 clique.
- [ ] `nativeTheme.themeSource` sincronizado em `main.ts` para hover nativo visível nos botões Minimizar/Maximizar/Fechar no tema escuro e no tema claro.
- [ ] `--bg-surface-hover` e estados `:hover` revisados globalmente no tema escuro para contraste nítido.
- [ ] Drawers posicionados abaixo da Title Bar (`top: 40px`) sem colidir com controles nativos da janela.
- [ ] Botão redundante `Exportar` removido da Activity Bar; `ExportDrawer.vue` oferece exportar apenas a tabela ativa ou todas as tabelas do arquivo em abas separadas `.xlsx`.
- [ ] Validado visualmente com `/impeccable`.
