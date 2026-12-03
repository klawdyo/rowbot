# T09 — Integração com Antigravity CLI (`agy`) no Painel Inferior

- **Status**: Concluída (v0.30.0) — descoberta, `runPromptTurn`, `--output-format stream-json`, cancelamento (`AbortSignal`) e tratamento `ENOENT` entregues
- **Dependências**: `T04`, `T07`
- **Especificações**: `.specs/07-antigravity-agent-chat.md`

## Resumo
Implementar o adaptador real `AgyCliRunnerAdapter` atrás da porta `IAgentRunnerPort` executando a CLI local `agy` com `--dangerously-skip-permissions` via `child_process.spawn`, listando agentes sob demanda (`agy agents` com fallback para `agy models`), transmitindo respostas em streaming (`--output-format stream-json`) e validando o patch JSON de retorno antes de aplicar na tabela.

## Plano TDD e Critérios de Aceite
- [x] Definir porta `IAgentRunnerPort` em `src/features/agent-chat/ports/agent-runner.port.interface.ts`.
- [ ] Escrever testes TDD para:
  - Parser da saída de `agy agents` (quando preenchido e quando vazio) + fallback para `agy models`.
  - Montagem segura dos argumentos incluindo `--dangerously-skip-permissions`, `--print`, `--output-format stream-json`, `--agent` / `--model` e `--add-dir <agent-workdir>`.
  - Validação do schema JSON retornado e cálculo de diff/resumo de células alteradas.
  - Cancelamento limpo do processo filho e tratamento amigável caso `agy` não esteja no PATH.
- [x] Garantir que na inicialização do app nenhum agente esteja pré-selecionado (`selectedAgent === null`).
- [x] Incrementar versão semântica em commit `feat(agent-chat): ...`.


## Status Consolidado (v0.20.1 — 2026-12-01)

**Situação**: Parcial — descoberta e execução pontual entregues; streaming e cancelamento pendentes

**Commits**:
- 8179b4b (v0.13.0)

**Entregue**:
- `IAgentRunnerPort` + `AgyCliRunnerAdapter`: descoberta (`agy agents` com fallback `agy models`) e execução com `--dangerously-skip-permissions`; IPC `extract:discover-agents` e `extract:run-agent-command`.
- Nenhum agente pré-selecionado (`selectedAgent === null`), coberto por teste.
- Ambiente do usuário: `agy.exe` em `AppData\Local\agy\bin`; `agy agents` vazio; `agy models` retorna 15 modelos.

**Pendências e pontos de atenção**:
- Streaming (`--output-format stream-json`) para a cadeia de pensamento — não implementado.
- Cancelamento do processo filho e mensagem amigável sem `agy` no PATH sem teste.
- Validação de schema do patch JSON do modelo.
- O prompt enviado ao `agy` ainda não inclui o catálogo de ferramentas (ver T12).
