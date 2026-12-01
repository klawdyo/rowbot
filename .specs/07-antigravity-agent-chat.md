# 07 — Integração com Antigravity CLI (`agy`), Ferramentas Locais e Privacidade

Este documento especifica o painel inferior de chat do **Extract**, sua hierarquia visual inspirada no Antigravity, o catálogo de **ferramentas locais determinísticas** (sem envio de PII para nuvem) e o **gate explícito de consentimento em nuvem**.

---

## 1. Linguagem Visual do Chat (Padrão Antigravity)

O painel inferior diferencia visualmente cada ator da conversa (nunca exibindo usuário, sistema e modelo com o mesmo bloco genérico):
- **Usuário**: balão limpo **alinhado à direita** (superfície elevada sutil com borda hairline).
- **Cadeia de pensamento / Execução de ferramentas**: bloco estruturado à esquerda com lista de etapas executadas (ícone de status `check` / `loading`, nome da ferramenta ou passo, duração/escopo e selo `Local · sem envio à nuvem` ou `Nuvem · autorizado`).
- **Resposta do modelo**: texto limpo alinhado à esquerda logo abaixo da cadeia de execução, acompanhado (quando aplicável) de cartão de ação ou confirmação.
- **Avisos de sistema**: separador/pílula discreta centralizada (ex.: troca de agente).

---

## 2. Ferramentas Locais Determinísticas vs. Envio à Nuvem (Privacidade)

### 2.1 Execução Determinística Local (Zero Envio de Dados Sensíveis)
O modelo/chat conhece o catálogo de ferramentas locais embutidas no aplicativo. Quando o pedido do usuário puder ser resolvido por regra determinística sobre o tipo da coluna, o aplicativo executa **100% localmente** sem enviar linhas ou dados pessoais (CPF, e-mail, telefone, nome) para a nuvem:
- `format_cpf_column(mode: 'mask' | 'raw' | 'redact')` via `CPF` (`validation-br/cpf`)
- `format_phone_column(mode: 'mask' | 'mask-country' | 'raw' | 'redact')` via `Phone` (`validation-br/phone`)
- `format_email_column(mode: 'normalize' | 'redact')` via `Email` (`validation-br/email`)
- `format_name_column(mode: 'title-case-ptbr')` (iniciais maiúsculas ignorando `de`, `da`, `do`, `das`, `dos`, `e`, etc.)

### 2.2 Gate Explícito de Consentimento para Dados na Nuvem
Quando o usuário solicita uma correção **não determinística** que exige enviar valores reais da planilha para o modelo em nuvem (por exemplo: corrigir e-mails corrompidos como `diego@@ifrn..br` ou telefones truncados como `(84) 9821`):
1. O chat **interrompe antes de enviar qualquer dado** e exibe um cartão explícito de confirmação de privacidade:
   - Informa quantas linhas e quais colunas (incluindo colunas sensíveis como `CPF`, `E-mail`, `Telefone`) serão enviadas à nuvem do modelo selecionado.
   - Oferece duas ações claras: **[Confirmar envio à nuvem]** e **[Cancelar]**.
2. Se o usuário cancelar, nenhum dado sai da máquina e a cadeia registra o cancelamento.
3. Somente após confirmação explícita o comando é enviado ao agente `agy --dangerously-skip-permissions`, devolvendo um patch revisável (`Aplicar na tabela`).

---

## 3. Descoberta de Agentes e Protocolo `agy`

- **Estado inicial**: nenhum agente pré-selecionado (`selectedAgent: null`).
- **Descoberta sob demanda**: clicar em `Selecionar agente...` consulta `agy agents` com fallback para agente padrão + modelos de `agy models`.
- **Execução CLI**: `agy --dangerously-skip-permissions --print --output-format stream-json [--agent <id>] [--model <id>]` no Electron Main Process via `IAgentRunnerPort`.
