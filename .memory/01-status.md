# Status Atual — Extract (`v0.20.1`, 2026-12-01)

## Resumo em uma frase

O fluxo **arrastar PDF → tabelas extraídas e auditadas → `.xlsx`** funciona de ponta a ponta; o workbench Vue/Electron, o chat com `agy`, as 24 ferramentas, as permissões cruas e o Índice de Ajuda existem — mas **o modelo ainda não consegue chamar as ferramentas** (o motor, o catálogo e o cartão de permissão não estão ligados ao chat).

## Verificação automatizada (última execução)

- `npm run typecheck` (`vue-tsc --noEmit`): sem erros.
- `npm test`: **29 testes em 16 arquivos** passando.
- `npm run build:all`: renderer (`dist/`) e Electron (`dist-electron/main.mjs`, `preload.cjs`) compilam.
- `impeccable detect`: 0 achados bloqueantes (42 advisory de tokens fora do `DESIGN.md`).
- Não verificado: execução do app **Electron real** após T11–T17 (a inspeção visual foi feita no preview web com `PreviewAppGatewayAdapter`); handlers IPC novos não têm teste.

## Estado por tarefa

| Tarefa | Estado | Resumo |
| --- | --- | --- |
| T01 Specs/Git | Concluída | `AGENTS.md`, `CLAUDE.md`, `.specs/00–09`, Git |
| T02 Logo | Concluída | 4 paletas × claro/escuro; aguarda paleta padrão |
| T03 Workbench | Concluída | Aguarda aprovação visual; `DESIGN.md` desatualizado para telas novas |
| T04 Electron | Concluída | Handlers ainda concentrados em `main.ts` |
| T05 Extração PDF | Concluída (MVP) | Falta testes unitários por heurística e PDFs reais do usuário |
| T06 Validação | Parcial | Falta suíte de bordas e `ValidateTableColumnsUseCase` |
| T07 Cache | Parcial | Falta excluir entrada e abrir `original.pdf` |
| T08 Exportação | Concluída | `.xlsx` apenas (cabeçalho, colunas, multi-aba) |
| T09 Bridge `agy` | Parcial | Falta streaming, cancelamento, schema do patch |
| T11 Projetos multi-PDF | Parcial | Welcome/Title Bar não leem `projects/` |
| T12 Registro/motor | Parcial | Modelo não recebe nem chama ferramentas |
| T13 Permissões | Parcial | Cartão não é disparado; extrator vulnerável a `$(...)` |
| T14 Ferramentas tabela/cache | Parcial | No Main, tabela ativa é stub |
| T15 Máquina/lote | Parcial | Sem allowlist de shell; lote não visível na UI |
| T16 Web | Parcial | Sem proteção SSRF/PII; faltam testes de erro |
| T17 Ajuda | Concluída | Reverificar visual; atualizar `DESIGN.md` |
| T18 Polimento UI | Concluída | Usuário deve confirmar hover nativo no Windows |
| T10 E2E | Em andamento | Falta E2E Electron real e empacotamento |

Detalhes e checklists em cada `.tasks/NN-*.md` (seção **Status Consolidado**).

## Onde paramos

Última sequência de trabalho (autônoma, enquanto o usuário estava ausente): T18 → T09 → T11 → T12 → T13 → T14 → T15 → T16 → T17 → T10. Na T10 foi feita a inspeção visual das telas novas e uma **revisão independente `/impeccable` (veredito `fix`, 7 itens)**; os 7 ajustes foram aplicados e commitados em `v0.20.1` (`0cf8f57`). Em seguida o usuário pediu para consolidar o status e registrar a memória do projeto (este diretório). **Não foi rodada nova revisão visual após o `v0.20.1`.**

## Próximos passos recomendados (ordem)

1. **Segurança do shell (T13/T15)** antes de qualquer ligação com o modelo: tratar substituição de comando (`$(...)`, crases, `%VAR%`, `$env:`), `&`/`|` dentro de aspas e interpretadores genéricos (`powershell`, `cmd`, `node`, `python`) que equivalem a execução arbitrária; considerar allowlist inicial (`ls`, `dir`, `type`, `find`…) e confirmação reforçada para interpretadores. Cobrir com testes.
2. **Protocolo `agy` ↔ ferramentas (T12)**: decidir o mecanismo (ver `04-open-questions.md`), injetar `buildModelSystemPromptCatalog()`, criar o loop no Main que chama `ExecuteAgentToolUseCase`, disparar `pushToolPermissionPrompt` ao receber `permission-required`, retomar após a decisão e mostrar as etapas na cadeia de pensamento.
3. **Tabela ativa nas ferramentas (T14)**: o estado vive no Pinia do renderer; executar `table.*` no renderer (ponte Main→Renderer) ou sincronizar o estado para o Main.
4. **Unificar projetos (T11)**: Welcome e Title Bar devem listar `projects/` (`listProjects`), migrar/abandonar o cache legado e salvar edições com `saveFileWorkingState`; criar `project.open`.
5. **T10**: rodar o Electron real (`npm run app`), executar o E2E completo, nova revisão `/impeccable` (`ship`), atualizar `DESIGN.md`, decidir empacotamento (instalador, ícone `.ico`).
6. Completar testes pendentes (T05, T06, T07, T09, T14, T15, T16) e modularizar IPC (T04).

## Riscos e pontos de atenção

- **Alto**: injeção de comando via chave crua de shell (ver item 1).
- **Médio**: `web.fetch` sem proteção SSRF; `web.search` pode carregar PII na consulta se o modelo a incluir.
- **Médio**: duas fontes de verdade para persistência (cache legado × projetos) → risco de edições perdidas ou projetos "invisíveis".
- **Médio**: parser HTML do DuckDuckGo frágil.
- **Baixo**: 42 avisos advisory do detector de design; `"private": "true"` (string) no `package.json`.
- **Ponto de atenção do usuário (verificar)**: edições corrigidas direto na tabela devem refletir no arquivo extraído — cobertas por teste no preview (`updateCellValue` → `saveWorkingState`); confirmar no Electron real.

## Como retomar localmente (Windows/PowerShell)

```powershell
npm.cmd install            # instala dependências (npm 12: se o binário do Electron faltar, rode `node node_modules/electron/install.js`)
npm.cmd run dev            # preview web em http://127.0.0.1:5173 (gateway em memória)
npm.cmd run app            # build completo + abre o Electron real
npm.cmd test               # Vitest
npm.cmd run typecheck      # vue-tsc
npm.cmd run extract -- "C:\caminho\arquivo.pdf" "saida.xlsx"   # CLI PDF -> xlsx
```

Dados do usuário ficam em `~/.extract/` (`cache/`, `projects/`, `permissions.json`, `index.json`, `projects-index.json`) — **nunca** em Documentos.

## Mapa do código (por feature, sem MVC)

```
src/
  electron/{main,preload}        # shell, IPC e ponte segura
  cli/                           # extract-pdf-to-xlsx
  renderer/                      # App.vue e bootstrap
  shared/{ports,adapters,styles} # IAppGatewayPort, adaptadores IPC/preview, tokens
  features/
    pdf-extraction/              # leitor pdfjs + heurísticas puras
    data-validation/             # validation-br, classificador, formatadores
    cache-storage/               # ~/.extract/cache (legado)
    projects/                    # ~/.extract/projects (multi-PDF)
    xls-export/                  # ExcelJS, use case e drawer
    table-workspace/             # store, Sidebar, grade de revisão
    welcome/                     # tela inicial
    theme-and-branding/          # tema, paletas, logo
    agent-chat/                  # painel de chat e runner `agy`
    agent-tools/                 # registro, motor, ferramentas de tabela/cache, Ajuda
    machine-tools/               # fs, shell, lote de PDFs
    web-tools/                   # web.search e web.fetch
    permissions/                 # chaves cruas e escopos
```
