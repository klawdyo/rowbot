# T09 — Integração com Antigravity CLI (`agy`) no Painel Inferior

- **Status**: Pendente
- **Dependências**: `T04`, `T07`
- **Especificações**: `.specs/07-antigravity-agent-chat.md`

## Resumo
Implementar o adaptador real `AgyCliRunnerAdapter` atrás da porta `IAgentRunnerPort` executando a CLI local `agy` com `--dangerously-skip-permissions` via `child_process.spawn`, listando agentes sob demanda (`agy agents` com fallback para `agy models`), transmitindo respostas em streaming (`--output-format stream-json`) e validando o patch JSON de retorno antes de aplicar na tabela.

## Plano TDD e Critérios de Aceite
- [ ] Definir porta `IAgentRunnerPort` em `src/features/agent-chat/ports/agent-runner.port.interface.ts`.
- [ ] Escrever testes TDD para:
  - Parser da saída de `agy agents` (quando preenchido e quando vazio) + fallback para `agy models`.
  - Montagem segura dos argumentos incluindo `--dangerously-skip-permissions`, `--print`, `--output-format stream-json`, `--agent` / `--model` e `--add-dir <agent-workdir>`.
  - Validação do schema JSON retornado e cálculo de diff/resumo de células alteradas.
  - Cancelamento limpo do processo filho e tratamento amigável caso `agy` não esteja no PATH.
- [ ] Garantir que na inicialização do app nenhum agente esteja pré-selecionado (`selectedAgent === null`).
- [ ] Incrementar versão semântica em commit `feat(agent-chat): ...`.
