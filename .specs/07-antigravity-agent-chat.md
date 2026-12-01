# 07 — Integração com Antigravity CLI (`agy`) e Painel de Chat

Este documento especifica o painel inferior de chat assistido por IA do **Extract**, integrado diretamente à CLI local **Antigravity (`agy`)** para aplicar alterações sob demanda nas planilhas extraídas.

---

## 1. Requisitos de Interface e Experiência

- **Posicionamento**: painel inferior estilo **VS Code Bottom Panel** (recolhível, redimensionável verticalmente por alça drag e alternável via atalho `Ctrl+J` ou botão na barra de status/topo).
- **Estado inicial sem agente**:
  - Ao abrir o aplicativo pela primeira vez, **nenhum agente vem selecionado** (`selectedAgent: null`).
  - O cabeçalho do painel exibe um botão/seletor destacado: **`Selecionar agente...`** (e estado inicial claro orientando o usuário a escolher um agente antes de enviar instruções).
- **Descoberta dinâmica ao clicar no seletor**:
  - Ao abrir o seletor de agentes (ou clicar em "Atualizar lista"), o Main Process executa `agy agents` (e, em paralelo ou fallback, `agy models`).
  - **Cenário 1 — Agentes customizados encontrados (`agy agents` não vazio)**: lista todos os agentes instalados na máquina com nome e identificador para uso com `--agent <id>`.
  - **Cenário 2 — Nenhum agente customizado instalado (`agy agents` vazio, como verificado na máquina local)**: informa claramente *"Nenhum agente customizado em `agy agents`"* e oferece:
    - **Agente Padrão do Antigravity (`default`)**, podendo escolher o modelo instalado retornado por `agy models` (ex.: `gemini-4-neon-high`, `claude-sonnet-5-5-medium`, etc. via `--model <id>`).
  - **Cenário 3 — CLI `agy` ausente no PATH**: exibe diagnóstico acionável sem travar o aplicativo, orientando instalar/configurar `agy` no PATH.

---

## 2. Protocolo de Execução da CLI (`AgyCliRunnerAdapter`)

Toda invocação à CLI roda exclusivamente no **Electron Main Process** através da porta `IAgentRunnerPort` usando `child_process.spawn` (sem `shell: true` com interpolação insegura de prompt):

### Bandeira Obrigatória de Permissão
- Conforme requisito explícito do usuário, o aplicativo executa o `agy` com a flag de segurança desativada:
  ```text
  agy --dangerously-skip-permissions --print --output-format stream-json [--agent <agentId>] [--model <modelId>] [--conversation <conversationId>] "<prompt>"
  ```
- Na UI do painel inferior, um selo informativo discreto indica o modo ativo (`--dangerously-skip-permissions`) para transparência operacional.

### Fluxo Seguro de Manipulação da Planilha Extraída
1. Quando o usuário pede uma alteração no chat (ex.: *"Padronize todos os CPFs com máscara 000.000.000-00, remova espaços extras nos e-mails e crie uma coluna Primeiro Nome"*):
   - O caso de uso `RunAgentTableCommandUseCase` grava um snapshot JSON da tabela ativa em `~/.extract/cache/<entry-id>/agent-workdir/table-input.json` (com schema: `columns`, `rows`, `validationIssues`).
   - Invoca `agy` com `--add-dir <agent-workdir>` (e `cwd` no `agent-workdir`), passando instruções claras para editar `table-output.json` seguindo o schema estrito (ou retornar JSON estruturado conforme `--json-schema`).
   - Faz streaming em tempo real dos eventos `stream-json` do `stdout` para a UI do painel de chat (via evento IPC `agent:stream-chunk`).
2. Ao término do turno:
   - Lê e valida o schema do resultado produzido pelo agente.
   - Calcula o **resumo de alterações (diff)**: linhas modificadas, colunas adicionadas/removidas/renomeadas e impacto nas inconsistências de Email/CPF/Telefone.
   - Permite **Aplicar na tabela** (ou aplicação automática com botão **Desfazer alteração do agente** em 1 clique), disparando automaticamente a revalidação completa das colunas (`ValidateTableColumnsUseCase`) e salvando o novo `working-state.json` no cache.
   - Suporte a **Cancelar execução** (envia `SIGTERM` / encerramento limpo ao processo filho `agy`) e **Limpar conversa** (reinicia `conversationId`).
