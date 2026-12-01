# T13 — Motor de Permissões Cruas (Uma Vez / Projeto / Máquina)

- **Status**: Parcial — extrator endurecido (`$(...)`, crases, `%VAR%`, `$env:`, `isSensitiveShellKey`); aguarda loop T12 para disparar cartão no chat
- **Dependências**: `T11`, `T12`
- **Especificações**: `.specs/07-antigravity-agent-chat.md`, `.specs/09-agent-tools-permissions-and-help.md`

## Resumo
Implementar o motor de permissões por **chave crua de ferramenta ou comando base** (ignorando flags/argumentos — aprovar `ls` libera `ls`, `ls -l`, `ls "pasta"` sem reperguntar), com os 3 escopos explícitos (**Uma vez**, **Neste projeto**, **Na máquina**) + **Negar**, persistência em `~/.extract/permissions.json` e `project.json`, mantendo separação estrita do gate de envio de PII para nuvem.

## Plano TDD e Critérios de Aceite
- [x] Criar interfaces `permission-rule.interface.ts` e `permission-repository.port.interface.ts`.
- [x] Implementar `extractBasePermissionKey()` com testes TDD rigorosos:
  - Ferramentas nativas → chave igual ao `tool.id` (ex.: `fs.list_directory`).
  - Comandos shell → chave extraída apenas do comando base (`ls -la "dir"` → `shell:ls`).
  - Encadeamentos (`&&`, `||`, `;`, `|`, redirecionamentos) decompostos e verificados comando por comando para impedir bypass oculto.
- [x] Implementar persistência atômica para escopo `machine` (`~/.extract/permissions.json`) e escopo `project` (`~/.extract/projects/<id>/project.json`), além de revogação individual ou total.
- [ ] Construir cartão interativo de aprovação no `AgentChatPanel.vue` com as 4 ações (`Permitir uma vez`, `Permitir neste projeto`, `Permitir na máquina`, `Negar`) e validar com `/impeccable`.
- [x] Incrementar versão semântica em commit `feat(permissions): ...`.


## Status Consolidado (v0.20.1 — 2026-12-01)

**Situação**: Parcial — motor e persistência entregues; cartão de aprovação não ligado ao fluxo

**Commits**:
- 2927eb3 (v0.16.0)

**Entregue**:
- `extractShellPermissionKeys`/`extractBasePermissionKeys`: `ls`, `ls -l`, `ls "x"` → `shell:ls`; encadeamentos (`&&`, `||`, `;`, `|`, `>`, `<`) exigem todas as chaves.
- `PermissionPolicyService` com escopos `once` (volátil), `project` (`project.json`) e `machine` (`~/.extract/permissions.json`), grant/revoke/snapshot; IPC `list/grant/revoke`.
- Cartão no chat (`Permitir uma vez` / `neste projeto` / `na máquina` / `Negar`) e store (`resolveToolPermission`).

**Pendências e pontos de atenção**:
- **Decisão definida pelo usuário (Q03)**: usar **confirmação reforçada** para comandos/interpretadores sensíveis (`powershell`, `cmd`, `node`, `python`, `rm`, etc.), **sempre na raiz do comando** — nunca pedir novamente quando apenas os parâmetros/flags mudarem (ex.: `ls` é uma única chave crua `shell:ls`).
- **Critério 4**: nada chama `pushToolPermissionPrompt` — o cartão nunca aparece até o loop de ferramentas (T12) existir; sem validação visual `/impeccable` do cartão.
- **Segurança (alta prioridade)**: o extrator precisa decompor substituição de comando (`$(...)`, crases, `%VAR%`, `$env:`) para que `ls $(rm -rf x)` exija também `shell:rm`, mantendo a chave crua por raiz do comando.
- Projetos legados sem `project.json` guardam permissão de projeto só em memória.
