# T02 — Logo Monocromática (Claro/Escuro, Fundo Transparente)

- **Status**: Entregue — aguardando escolha da paleta padrão pelo usuário
- **Dependências**: `T01`
- **Especificações**: `.specs/08-ui-ux-and-branding.md`

## Resumo
Criar a marca em formato de ícone geométrico vetorial (`.svg`) com 1 cor base + gradientes sutis, fundo 100% transparente e variantes calibradas para fundo escuro e fundo claro, oferecendo 4 paletas monocromáticas (`cobalt`, `emerald`, `indigo`, `amber`) para escolha visual.

## Entregáveis
- `assets/logos/extract-logo-{cobalt,emerald,indigo,amber}-{dark,light}.svg`
- Componente `ExtractLogo.vue` e comparador interativo `LogoGalleryPanel.vue`.

## Critérios de Aceite
- [x] Ícone 100% vetorial com fundo transparente, legível de `16px` a `512px`.
- [x] Apenas 1 cor base com gradientes sutis em cada opção.
- [x] Variantes distintas para fundo escuro e fundo claro.
- [ ] Aprovação da paleta final pelo usuário (e geração posterior de `.ico`/`.png` para o executável Electron na `T04`).


## Status Consolidado (v0.20.1 — 2026-12-01)

**Situação**: Entregue — aguardando escolha da paleta padrão pelo usuário

**Commits**:
- df1db37 (v0.1.0, 4 logos SVG)
- 3728845 (v0.11.2, PNG 256×256 para ícone do Electron)

**Entregue**:
- 8 SVGs (`assets/logos/extract-logo-{cobalt,emerald,indigo,amber}-{dark,light}.svg`) e 8 PNGs 256×256 transparentes (`extract-icon-*`).
- Componente `ExtractLogo.vue` e seleção em 1 clique no painel de Tema (`LogoGalleryPanel.vue`).

**Pendências e pontos de atenção**:
- Decisão do usuário sobre a paleta padrão na inicialização (hoje: `cobalt` escuro).
- Gerar `.ico` para empacotamento do executável (não necessário para `npm run dev`).
