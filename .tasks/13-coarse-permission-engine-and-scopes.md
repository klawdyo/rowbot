# T13 — Motor de Permissões Cruas (Uma Vez / Projeto / Máquina)

- **Status**: Pendente
- **Dependências**: `T11`, `T12`
- **Especificações**: `.specs/07-antigravity-agent-chat.md`, `.specs/09-agent-tools-permissions-and-help.md`

## Resumo
Implementar o motor de permissões por **chave crua de ferramenta ou comando base** (ignorando flags/argumentos — aprovar `ls` libera `ls`, `ls -l`, `ls "pasta"` sem reperguntar), com os 3 escopos explícitos (**Uma vez**, **Neste projeto**, **Na máquina**) + **Negar**, persistência em `~/.extract/permissions.json` e `project.json`, mantendo separação estrita do gate de envio de PII para nuvem.

## Plano TDD e Critérios de Aceite
- [ ] Criar interfaces `permission-rule.interface.ts` e `permission-repository.port.interface.ts`.
- [ ] Implementar `extractBasePermissionKey()` com testes TDD rigorosos:
  - Ferramentas nativas → chave igual ao `tool.id` (ex.: `fs.list_directory`).
  - Comandos shell → chave extraída apenas do comando base (`ls -la "dir"` → `shell:ls`).
  - Encadeamentos (`&&`, `||`, `;`, `|`, redirecionamentos) decompostos e verificados comando por comando para impedir bypass oculto.
- [ ] Implementar persistência atômica para escopo `machine` (`~/.extract/permissions.json`) e escopo `project` (`~/.extract/projects/<id>/project.json`), além de revogação individual ou total.
- [ ] Construir cartão interativo de aprovação no `AgentChatPanel.vue` com as 4 ações (`Permitir uma vez`, `Permitir neste projeto`, `Permitir na máquina`, `Negar`) e validar com `/impeccable`.
- [ ] Incrementar versão semântica em commit `feat(permissions): ...`.
