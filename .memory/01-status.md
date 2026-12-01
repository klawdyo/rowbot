# Status Atual — Extract (`v0.20.2`, 2026-12-01)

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
| T19 Centralização/Animações/Toasts | Pendente | Drawer unificado animado, centralização UI, animações chat/processo, toasts e export só da aba |
| T20 Importar Excel/CSV | Pendente | Porta única `ITabularFileReaderPort` com adaptadores PDF, Excel (aba→tabela, só dados) e CSV |
| T21 Preferências Export | Pendente | Persistir colunas, ordem, cabeçalho e filtro da exportação por tabela em `working-state.json` |
| T10 E2E | Em andamento | Falta E2E Electron real e empacotamento |

Detalhes e checklists em cada `.tasks/NN-*.md` (seção **Status Consolidado**).

## Onde paramos

Em `v0.20.2` (`2c8b3e2`), foi corrigido o erro que impedia o diálogo nativo de exportação `.xlsx` de abrir no Electron (proxies reativos do Vue enviados ao `ipcRenderer.invoke` em `exportSpreadsheet`). O usuário definiu o protocolo `agy` (`JSON estruturado`), a política de shell (`confirmação reforçada na raiz do comando`) e os requisitos de acabamento de interface consolidados na **`T19`** (drawer unificado com animação, centralização de componentes, animações do chat/processamento, toasts temporários no canto inferior direito e remoção do escopo global no Exportar da tabela).

## Próximos passos recomendados (ordem)

1. **Segurança do shell (T13/T15)** antes de ligar o modelo: decompor substituição de comando (`$(...)`, crases, `%VAR%`, `$env:`) e aplicar confirmação reforçada na raiz do comando para interpretadores/comandos sensíveis (sem reperguntar quando mudar apenas parâmetros).
2. **Protocolo `agy` ↔ ferramentas (T12)**: implementar o loop de **JSON estruturado** no chat injetando `buildModelSystemPromptCatalog()`, executando via `ExecuteAgentToolUseCase` e disparando `pushToolPermissionPrompt` quando necessário.
3. **Centralização UI, Drawer Unificado, Animações e Toasts (T19)**: `BaseDrawer.vue` animado, toasts no canto inferior direito sem deslocar layout, remoção do seletor de escopo global no `ExportDrawer`, animações no chat/formatações e auditoria de primitivos UI.
4. **Tabela ativa nas ferramentas (T14)** e **Unificação de projetos na UI (T11)**.
5. **T10**: rodar Electron real (`npm run app`), E2E completo, revisão `/impeccable` (`ship`), atualizar `DESIGN.md` e decidir empacotamento.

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
