# T02 — Logo Monocromática (Claro/Escuro, Fundo Transparente)

- **Status**: Em aprovação (usuário escolherá a paleta definitiva entre as 4 opções)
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
