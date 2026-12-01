# T10 — Integração Ponta a Ponta, PDFs Reais e Validação Final `/impeccable`

- **Status**: Pendente
- **Dependências**: `T09`, `T14`, `T15`, `T16`, `T17`
- **Especificações**: `.specs/00-index.md` até `.specs/09-agent-tools-permissions-and-help.md`

## Resumo
Conectar todos os adaptadores reais no Composition Root do Electron Main substituindo `PreviewAppGatewayAdapter` por `ElectronIpcGatewayAdapter`, validar fluxos completos com PDFs multi-página reais (com ruído textual, múltiplas tabelas e erros de CPF/E-mail/Telefone), verificar exportação `.xls`/`.xlsx` abrindo em leitor real e rodar auditoria final `/impeccable` em todas as telas conectadas.

## Plano TDD e Critérios de Aceite
- [ ] Substituir gateway de prévia pelo adaptador IPC real quando `window.extractApi` estiver presente.
- [ ] Executar testes E2E cobrindo: drag-and-drop de PDF multi-página → persistência em `~/.extract/cache/` → detecção de Email/CPF/Telefone → alerta de mesclagem de tabelas → correção inline + comando via `agy` → exportação `.xls` sem cabeçalho com colunas reordenadas → reprocessamento do cache.
- [ ] Rodar suíte completa `npm test`, `npm run typecheck` e `npm run build` sem erros.
- [ ] Rodar validação visual e `impeccable detect --json` após a integração final.
- [ ] Conferir histórico cronológico do Git garantindo aderência total à regra de versionamento (`0.x.y`, sem breaking changes).
