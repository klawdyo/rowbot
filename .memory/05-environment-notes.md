# Notas de Ambiente e Lições Aprendidas

## Windows / PowerShell

- `npm.ps1` é bloqueado pela política de execução: use **`npm.cmd`** e **`npx.cmd`**.
- No PowerShell clássico `&&` não é separador: use `;` e `if ($LASTEXITCODE -eq 0) { ... }`.
- Testes que criam diretórios temporários devem limpar com `rm(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 })` (evita `ENOTEMPTY` no Windows).
- O console pode exibir acentos corrompidos ao ler arquivos UTF-8 sem `-Encoding UTF8`; os arquivos estão corretos.

## Dependências e versões relevantes

- `pdfjs-dist` v6: `pdfDocument.destroy` não existe — use `loadingTask.destroy()`; a opção `isEvalSupported` foi removida.
- `validation-br` v2.2.0 (biblioteca do usuário): `validation-br/cpf` (`new CPF(v).mask()`, `.redact()`), `validation-br/email`, `validation-br/phone` (`.ddd`, `.phone`, `.value` em E.164 `+55…`; para dígitos nacionais use `${ddd}${phone}`).
- `@lucide/vue` substitui `lucide-vue-next` (descontinuado).
- npm 12 pode não executar o script de instalação do Electron: rode `node node_modules/electron/install.js` (gera `node_modules/electron/dist/electron.exe`).
- Electron 45: use `webUtils.getPathForFile(file)` no preload para o caminho de arquivos arrastados; o bundle do main (`main.mjs`, ESM) e do preload (`preload.cjs`, CJS) sai do Vite/Rolldown (`scripts/build-electron.mjs`).
- `nativeTheme.themeSource` precisa acompanhar o tema para o Windows desenhar o hover correto no `titleBarOverlay`.

## Antigravity CLI (`agy`) na máquina do usuário

- Binário: `C:\Users\1673621.IFRN\AppData\Local\agy\bin\agy.exe`.
- `agy agents` retornou vazio; `agy models` retorna 15 modelos (ex.: `gemini-4-neon-high`, `claude-sonnet-5-5-medium`).
- Sempre invocar com `--dangerously-skip-permissions`.

## Convenções de trabalho

- Quebras de linha: o Git converte LF→CRLF no Windows (avisos esperados).
- Skills de design: `/impeccable` (`impeccable.cmd detect --json`, `craft-floor.md` em `…/skills/impeccable/reference/`). Revisão independente deve ser feita por subagente com as capturas de tela.
- Verificação visual: `npm.cmd run dev` (Vite em `http://127.0.0.1:5173`, gateway em memória) e subagente de navegador em 1440×900, escuro e claro.
- `.gitignore` já exclui `node_modules/`, `dist/`, `dist-electron/`, `out/`, `release/` e artefatos de runtime do `.impeccable/`.

## Padrão de imagens da Microsoft Store (Rowbot)

- Gerador oficial: `scripts/generate-store-assets.mjs` (comando `npm.cmd run generate:store-assets`), saída em `assets/store/`.
- Paleta padrão da loja: fundo `#0B221B` e gradiente contínuo `#9DF26B` → `#1CD4C4` (`gradientUnits="userSpaceOnUse"`).
- Tamanhos, nomes e proporções padrão:
  - `assets/store/store-poster-1440x2160.png` (`1440×2160`): bastante respiro lateral, logo centralizada com o nome `Rowbot` em branco (`#FFFFFF`) logo abaixo.
  - `assets/store/store-box-2160x2160.png` (`2160×2160`): caixa quadrada com bastante respiro lateral (sem texto).
  - `assets/store/store-icon-300x300.png` (`300×300`): ícone quadrado médio (`iconSizeRatio: 0.72`).
  - `assets/store/store-icon-150x150.png` (`150×150`): ícone quadrado pequeno com menos espaço lateral (`iconSizeRatio: 0.80`).
  - `assets/store/store-icon-71x71.png` (`71×71`): ícone quadrado compacto com mínimo espaço lateral (`iconSizeRatio: 0.86`).
