# T06 — Detecção Semântica de Colunas e Validação (`validation-br`)

- **Status**: Concluída — classificador (regra D06), suporte a `+55`, `ValidateTableColumnsUseCase` e suíte TDD de bordas entregues
- **Dependências**: `T03`
- **Especificações**: `.specs/04-column-detection-and-validation.md`

## Resumo
Consolidar a feature `data-validation` usando `isCPF`, `isEmail` e `isPhone` do pacote `validation-br`, cobrindo cenários extremos: colunas sem cabeçalho explícito, desempate entre CPF e Telefone de 11 dígitos, telefones com DDI `+55`, células vazias em colunas tipadas e reclassificação manual.

## Plano TDD e Critérios de Aceite
- [x] `validation-br` instalado via `npm install validation-br`.
- [x] Testes base de classificação e auditoria passando (`validation-br.service.spec.ts`).
- [x] Adicionar suíte TDD para colunas sem cabeçalho (`Coluna 1`, `Coluna 2`), desempate CPF vs. Telefone de 11 dígitos, CPFs com zero à esquerda, telefones com `+55` e tabelas 100% vazias.
- [x] Implementar `ValidateTableColumnsUseCase` desacoplado para execução no Main Process após extração do PDF e no Renderer após edição inline.
- [x] Incrementar versão semântica em commit `feat(data-validation): ...` (ou `fix:` para ajustes).


## Status Consolidado (v0.23.0 — 2026-12-01)

**Situação**: Concluída — classificador semântico com desempate D06 por coluna inteira, normalização de DDI `+55`, `ValidateTableColumnsUseCase` e suíte TDD de casos de borda.

**Commits**:
- 110549f (v0.2.0)
- f67d619 (v0.9.0 Value-Objects + nome PT-BR)
- 6490c2a (v0.11.1 `displayFormat` não destrutivo)
- feat(data-validation) em `0.23.0`: `ValidateTableColumnsUseCase`, desempate D06, `+55` e suíte TDD de bordas.

**Entregue**:
- Classificador semântico e auditor de células (`validation-br`: `isCPF`/`isEmail`/`isPhone`) e formatadores `mask`/`raw`/`redact`/`normalize`/`title-case-ptbr`/`original` via VOs.
- **Decisão**: formatação é só projeção de exibição/exportação; `row.cells` permanece imutável salvo edição explícita (corrige bug de 69 CPFs inválidos após redigir).

**Pendências e pontos de atenção**:
- **Regra definida pelo usuário (D06)**: a classificação deve analisar **a coluna inteira** (nunca uma célula isolada). Se os valores passam no cálculo do dígito verificador (DV) de CPF, tende a CPF; se quase toda a coluna for telefone válido, prevalece Telefone mesmo que algum registro coincida com DV de CPF.
- Suíte TDD de bordas: colunas sem cabeçalho, desempate CPF×Telefone de 11 dígitos respeitando análise por coluna, CPF com zero à esquerda, `+55`, tabela 100% vazia.
- `ValidateTableColumnsUseCase` desacoplado ainda não existe (lógica está em `validation-br.service.ts` e na store).
- Integração `@klawdyo/social` (extensão futura) não iniciada.
