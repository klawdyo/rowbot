# T06 — Detecção Semântica de Colunas e Validação (`validation-br`)

- **Status**: Em andamento (serviço base implementado com TDD; expandir casos de borda e normalização)
- **Dependências**: `T03`
- **Especificações**: `.specs/04-column-detection-and-validation.md`

## Resumo
Consolidar a feature `data-validation` usando `isCPF`, `isEmail` e `isPhone` do pacote `validation-br`, cobrindo cenários extremos: colunas sem cabeçalho explícito, desempate entre CPF e Telefone de 11 dígitos, telefones com DDI `+55`, células vazias em colunas tipadas e reclassificação manual.

## Plano TDD e Critérios de Aceite
- [x] `validation-br` instalado via `npm install validation-br`.
- [x] Testes base de classificação e auditoria passando (`validation-br.service.spec.ts`).
- [ ] Adicionar suíte TDD para colunas sem cabeçalho (`Coluna 1`, `Coluna 2`), desempate CPF vs. Telefone de 11 dígitos, CPFs com zero à esquerda, telefones com `+55` e tabelas 100% vazias.
- [ ] Implementar `ValidateTableColumnsUseCase` desacoplado para execução no Main Process após extração do PDF e no Renderer após edição inline.
- [ ] Incrementar versão semântica em commit `feat(data-validation): ...` (ou `fix:` para ajustes).
