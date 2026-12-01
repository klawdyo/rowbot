# T10 — Integração Ponta a Ponta, PDFs Reais e Validação Final `/impeccable`

- **Status**: Em andamento — verificação automatizada ok; E2E em Electron real pendente
- **Dependências**: `T09`, `T14`, `T15`, `T16`, `T17`
- **Especificações**: `.specs/00-index.md` até `.specs/09-agent-tools-permissions-and-help.md`

## Resumo
Conectar todos os adaptadores reais no Composition Root do Electron Main substituindo `PreviewAppGatewayAdapter` por `ElectronIpcGatewayAdapter`, validar fluxos completos com PDFs multi-página reais (com ruído textual, múltiplas tabelas e erros de CPF/E-mail/Telefone), verificar exportação `.xls`/`.xlsx` abrindo em leitor real e rodar auditoria final `/impeccable` em todas as telas conectadas.

## Plano TDD e Critérios de Aceite
- [x] Substituir gateway de prévia pelo adaptador IPC real quando `window.extractApi` estiver presente.
- [ ] Executar testes E2E cobrindo: drag-and-drop de PDF multi-página → persistência em `~/.extract/cache/` → detecção de Email/CPF/Telefone → alerta de mesclagem de tabelas → correção inline + comando via `agy` → exportação `.xls` sem cabeçalho com colunas reordenadas → reprocessamento do cache.
- [x] Rodar suíte completa `npm test`, `npm run typecheck` e `npm run build` sem erros.
- [ ] Rodar validação visual e `impeccable detect --json` após a integração final.
- [x] Conferir histórico cronológico do Git garantindo aderência total à regra de versionamento (`0.x.y`, sem breaking changes).


## Status Consolidado (v0.20.1 — 2026-12-01)

**Situação**: Em andamento — verificação automatizada ok; E2E em Electron real pendente

**Commits**:
- 6c2e45c (CLI PDF→XLSX)
- f3c3032 (Electron)
- 0cf8f57 (ajustes da revisão /impeccable)

**Entregue**:
- `npm run typecheck`, `npm test` (29 testes / 16 arquivos) e `npm run build:all` verdes em v0.20.1.
- Gateway real escolhido em `renderer/main.ts` quando `window.extractApi` existe (preview em memória caso contrário).
- Histórico Git conferido: cada `feat:` +1 minor, cada `fix:` +1 patch, sem breaking changes.
- Inspeção visual (Vite, 1440×900) das telas novas em escuro/claro; revisor independente retornou `fix` (7 itens) e os ajustes foram aplicados em 0.20.1.

**Pendências e pontos de atenção**:
- Critério 2: E2E completo (drag-and-drop → cache → validação → mesclagem → correção + `agy` → exportar → reprocessar) só existe parcialmente (CLI PDF→XLSX); falta rodar o app Electron real.
- Critério 4: nova rodada visual + revisão `ship` após as correções 0.20.1 (e no Electron real).
- Testar o hover dos botões nativos (Windows) com `nativeTheme` — só o usuário consegue confirmar.
- Empacotamento (instalador) não iniciado.
