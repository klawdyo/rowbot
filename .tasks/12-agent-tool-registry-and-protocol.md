# T12 — Catálogo de Ferramentas do Modelo (Tool Registry) e Protocolo com `agy`

- **Status**: Pendente
- **Dependências**: `T09`, `T11`
- **Especificações**: `.specs/02-architecture-and-features.md`, `.specs/07-antigravity-agent-chat.md`, `.specs/09-agent-tools-permissions-and-help.md`

## Resumo
Criar a feature `agent-tools` em arquitetura hexagonal com **fonte única da verdade** (`IToolDefinition`, `IToolRegistryPort`, `IToolExecutionUseCase`) que registra todas as ferramentas fornecidas pelo aplicativo, valida seus argumentos por schema, expõe o catálogo ao modelo (`agy` via servidor MCP stdio local ou tool-calling estruturado) e alimenta automaticamente o Índice de Ajuda.

## Plano TDD e Critérios de Aceite
- [ ] Criar interfaces `tool-definition.interface.ts`, `tool-execution-context.interface.ts` e `tool-registry.port.interface.ts`.
- [ ] Implementar `ToolRegistryService` e `ExecuteAgentToolUseCase` via TDD (validação de parâmetros, roteamento por categoria, telemetria de execução para a cadeia de pensamento no chat).
- [ ] Expor as ferramentas registradas para sessões do `agy` (garantindo que o modelo conheça exatamente quais ferramentas o Extract oferece, seus parâmetros e quais rodam localmente sem PII).
- [ ] Integrar streaming de etapas de execução de ferramenta na cadeia de pensamento do `AgentChatPanel.vue`.
- [ ] Incrementar versão semântica em commit `feat(agent-tools): ...`.
