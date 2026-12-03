# T12 — Catálogo de Ferramentas do Modelo (Tool Registry) e Protocolo com `agy`

- **Status**: Concluída (v0.30.0) — loop JSON estruturado `agy` ↔ ferramentas conectado ao chat e IPC
- **Dependências**: `T09`, `T11`
- **Especificações**: `.specs/02-architecture-and-features.md`, `.specs/07-antigravity-agent-chat.md`, `.specs/09-agent-tools-permissions-and-help.md`

## Resumo
Criar a feature `agent-tools` em arquitetura hexagonal com **fonte única da verdade** (`IToolDefinition`, `IToolRegistryPort`, `IToolExecutionUseCase`) que registra todas as ferramentas fornecidas pelo aplicativo, valida seus argumentos por schema, expõe o catálogo ao modelo (`agy` via servidor MCP stdio local ou tool-calling estruturado) e alimenta automaticamente o Índice de Ajuda.

## Plano TDD e Critérios de Aceite
- [x] Criar interfaces `tool-definition.interface.ts`, `tool-execution-context.interface.ts` e `tool-registry.port.interface.ts`.
- [x] Implementar `ToolRegistryService` e `ExecuteAgentToolUseCase` via TDD (validação de parâmetros, roteamento por categoria, telemetria de execução para a cadeia de pensamento no chat).
- [ ] Expor as ferramentas registradas para sessões do `agy` (garantindo que o modelo conheça exatamente quais ferramentas o Extract oferece, seus parâmetros e quais rodam localmente sem PII).
- [ ] Integrar streaming de etapas de execução de ferramenta na cadeia de pensamento do `AgentChatPanel.vue`.
- [x] Incrementar versão semântica em commit `feat(agent-tools): ...`.


## Status Consolidado (v0.20.1 — 2026-12-01)

**Situação**: Parcial — registro e motor entregues; protocolo com `agy` não conectado

**Commits**:
- bf437c1 (v0.15.0)
- default-tools-catalog.factory (v0.20.0)

**Entregue**:
- `IToolDefinition`, `IToolRegistryPort`, `ToolRegistryService` (registro, busca, categorias, `buildModelSystemPromptCatalog`) e `ExecuteAgentToolUseCase` (parâmetros obrigatórios, guarda de permissões, resultado estruturado).
- 24 ferramentas registradas (10 tabela, 6 projeto/cache, 6 máquina, 2 web); catálogo exposto via IPC `extract:list-tools-catalog`.

**Pendências e pontos de atenção**:
- **Decisão definida pelo usuário (Q02)**: o protocolo entre `agy` e as ferramentas será **JSON estruturado** (injetar `buildModelSystemPromptCatalog()` no prompt e interpretar chamadas JSON estruturadas em loop no Main/Renderer).
- **Critério 3**: `buildModelSystemPromptCatalog()` e `ExecuteAgentToolUseCase` **não são usados em código de produção** (só testes) — conectar o loop JSON estruturado ao chat.
- **Critério 4**: streaming das etapas de ferramenta na cadeia de pensamento do chat.
- Telemetria de execução prevista no critério 2 não existe.
