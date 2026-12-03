<script setup lang="ts">
import { nextTick, ref, watch } from 'vue';
import {
  Bot,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Cloud,
  Loader2,
  Lock,
  Send,
  ShieldAlert,
  ShieldOff,
  Terminal,
  Trash2,
  XCircle,
} from '@lucide/vue';
import type { IAgentTablePatchSummary } from '../domain/agent-chat.interface';
import { useWorkspaceStore } from '../../table-workspace/store/use-workspace-store';
import { useAgentChatStore } from '../store/use-agent-chat-store';

const chatStore = useAgentChatStore();
const workspaceStore = useWorkspaceStore();
const messagesScrollRef = ref<HTMLDivElement | null>(null);

/**
 * Rola automaticamente o contêiner de mensagens para exibir integralmente a resposta ou cartão de confirmação mais recente.
 */
async function scrollMessagesToBottom(): Promise<void> {
  await nextTick();
  const container = messagesScrollRef.value;
  if (!container) {
    return;
  }

  // Posiciona o scroll no final do histórico para manter botões de ação (Confirmar/Aplicar) sempre visíveis
  container.scrollTop = container.scrollHeight;
}

// Observa novas mensagens ou expansão do painel para manter o turno mais recente visível
watch(
  () => [chatStore.messages.length, chatStore.panelExpanded],
  () => {
    void scrollMessagesToBottom();
  },
);

/**
 * Envia o comando digitado pelo usuário ao chat (local determinístico ou via agente com consentimento).
 */
async function handleSendPrompt(): Promise<void> {
  await chatStore.sendPrompt(chatStore.draftPrompt, workspaceStore.activeTable);
}

/**
 * Executa rapidamente um comando sugerido (determinístico local ou via nuvem).
 */
async function handleQuickPrompt(promptText: string): Promise<void> {
  await chatStore.sendPrompt(promptText, workspaceStore.activeTable);
}

/**
 * Aplica na tabela ativa as alterações propostas pelo agente e marca o patch como concluído.
 */
function handleApplyPatch(patch: IAgentTablePatchSummary): void {
  workspaceStore.applyAgentCellUpdates(patch.updatedCells);
  chatStore.markPatchApplied(patch.patchId);
}

/**
 * Permite redimensionar verticalmente o painel inferior arrastando a borda superior.
 */
function handleStartResize(event: MouseEvent): void {
  const startY = event.clientY;
  const startHeight = chatStore.panelHeight;

  /**
   * Atualiza a altura do painel conforme o deslocamento vertical do mouse.
   */
  function onMouseMove(moveEvent: MouseEvent): void {
    const delta = startY - moveEvent.clientY;
    chatStore.setPanelHeight(startHeight + delta);
  }

  /**
   * Encerra os ouvintes globais de mouse ao finalizar o redimensionamento.
   */
  function onMouseUp(): void {
    window.removeEventListener('mousemove', onMouseMove);
    window.removeEventListener('mouseup', onMouseUp);
  }

  window.addEventListener('mousemove', onMouseMove);
  window.addEventListener('mouseup', onMouseUp);
}
</script>

<template>
  <section
    class="chat-panel"
    :style="chatStore.panelExpanded ? { height: `${chatStore.panelHeight}px` } : undefined"
    aria-label="Painel inferior de chat com Antigravity CLI"
  >
    <!-- Alça de redimensionamento vertical -->
    <div
      v-if="chatStore.panelExpanded"
      class="resize-handle"
      title="Arraste para redimensionar o painel"
      @mousedown="handleStartResize"
    />

    <!-- Cabeçalho do painel inferior -->
    <header class="panel-header">
      <div class="header-left">
        <button
          type="button"
          class="panel-tab-btn"
          @click="chatStore.togglePanelExpanded()"
        >
          <Terminal :size="13" :stroke-width="1.75" />
          <span>Chat Antigravity</span>
        </button>

        <span
          class="cli-flag-badge mono-data"
          title="Execução local via Antigravity CLI com permissões automáticas ativadas"
        >
          <ShieldOff :size="11" :stroke-width="2" />
          agy --dangerously-skip-permissions
        </span>

        <span v-if="chatStore.isSending" class="processing-pill" role="status">
          <Loader2 :size="11" :stroke-width="2.2" class="extract-spin" />
          <span>Processando...</span>
        </span>
      </div>

      <div class="header-right">
        <!-- Seletor sob demanda de agentes instalados na máquina -->
        <div class="agent-picker-wrapper">
          <button
            type="button"
            class="agent-select-btn"
            :class="{ 'is-empty': !chatStore.selectedAgent }"
            aria-haspopup="listbox"
            :aria-expanded="chatStore.agentPickerOpen"
            @click="chatStore.openAndDiscoverAgents()"
          >
            <Bot :size="13" :stroke-width="1.75" />
            <span>
              {{
                chatStore.selectedAgent
                  ? chatStore.selectedAgent.label
                  : 'Selecionar agente...'
              }}
            </span>
            <ChevronDown :size="13" :stroke-width="1.75" />
          </button>

          <div
            v-if="chatStore.agentPickerOpen"
            class="agent-popover"
            role="listbox"
            aria-label="Agentes instalados detectados pelo agy"
          >
            <div class="popover-header">
              <span>Agentes detectados na máquina</span>
              <span class="mono-data popover-cmd">agy agents / models</span>
            </div>

            <div v-if="chatStore.isDiscoveringAgents" class="popover-state">
              Consultando agentes instalados via <code class="mono-data">agy</code>...
            </div>

            <ul v-else class="agent-option-list">
              <li v-for="agent in chatStore.availableAgents" :key="agent.id">
                <button
                  type="button"
                  role="option"
                  class="agent-option"
                  :aria-selected="chatStore.selectedAgent?.id === agent.id"
                  @click="chatStore.selectAgent(agent)"
                >
                  <div class="agent-option-main">
                    <strong>{{ agent.label }}</strong>
                    <span class="mono-data">{{ agent.description }}</span>
                  </div>
                  <Check
                    v-if="chatStore.selectedAgent?.id === agent.id"
                    :size="14"
                    :stroke-width="2"
                  />
                </button>
              </li>
            </ul>
          </div>
        </div>

        <button
          v-if="chatStore.messages.length > 0"
          type="button"
          class="panel-icon-btn"
          title="Limpar conversa"
          aria-label="Limpar conversa"
          @click="chatStore.clearConversation()"
        >
          <Trash2 :size="13" :stroke-width="1.75" />
        </button>

        <button
          type="button"
          class="panel-icon-btn"
          :title="chatStore.panelExpanded ? 'Recolher painel inferior' : 'Expandir painel inferior'"
          :aria-label="chatStore.panelExpanded ? 'Recolher painel inferior' : 'Expandir painel inferior'"
          @click="chatStore.togglePanelExpanded()"
        >
          <ChevronDown v-if="chatStore.panelExpanded" :size="14" :stroke-width="1.75" />
          <ChevronUp v-else :size="14" :stroke-width="1.75" />
        </button>
      </div>
    </header>

    <!-- Corpo expansível do chat estilo Antigravity -->
    <Transition name="extract-chat-body">
      <div v-if="chatStore.panelExpanded" class="panel-body">
      <div ref="messagesScrollRef" class="messages-scroll">
        <!-- Estado inicial orientativo com distinção entre ferramentas locais e agente em nuvem -->
        <div v-if="chatStore.messages.length === 0" class="empty-agent-state">
          <p class="empty-agent-title">
            {{
              chatStore.selectedAgent
                ? 'Pronto para padronizar localmente ou consultar o modelo.'
                : 'Nenhum agente selecionado (padronizações determinísticas já funcionam localmente).'
            }}
          </p>
          <p class="empty-agent-copy">
            Formatações de CPF, E-mail, Telefone e Nome rodam <strong>100% localmente</strong> sem enviar dados à nuvem.
            Para corrigir valores corrompidos, selecione um agente em <strong>Selecionar agente</strong>.
          </p>
          <div v-if="workspaceStore.activeTable" class="quick-prompts-row">
            <button
              type="button"
              class="quick-chip quick-chip-local"
              @click="handleQuickPrompt('Formatar CPFs com pontos e traço')"
            >
              <Lock :size="11" :stroke-width="2" />
              Formatar CPFs (local)
            </button>
            <button
              type="button"
              class="quick-chip quick-chip-local"
              @click="handleQuickPrompt('Padronizar nomes próprios')"
            >
              <Lock :size="11" :stroke-width="2" />
              Padronizar nomes (local)
            </button>
            <button
              type="button"
              class="quick-chip"
              :disabled="!chatStore.selectedAgent"
              :title="
                chatStore.selectedAgent
                  ? 'Solicita autorização antes de enviar erros ao modelo'
                  : 'Selecione um agente primeiro para corrigir valores corrompidos'
              "
              @click="handleQuickPrompt('Corrigir e-mails e telefones inválidos')"
            >
              <Cloud :size="11" :stroke-width="2" />
              Corrigir inválidos (nuvem)
            </button>
          </div>
        </div>

        <!-- Sugestões rápidas após selecionar agente sem mensagens ainda -->
        <div
          v-else-if="chatStore.selectedAgent && chatStore.messages.every((m) => m.role === 'system') && workspaceStore.activeTable"
          class="quick-prompts-row"
        >
          <button
            type="button"
            class="quick-chip quick-chip-local"
            @click="handleQuickPrompt('Ofuscar CPFs no padrão LGPD')"
          >
            <Lock :size="11" :stroke-width="2" />
            Ofuscar CPFs (local · LGPD)
          </button>
          <button
            type="button"
            class="quick-chip"
            @click="handleQuickPrompt('Corrigir e-mails e telefones inválidos')"
          >
            <Cloud :size="11" :stroke-width="2" />
            Corrigir e-mails e telefones inválidos
          </button>
        </div>

        <!-- Turnos da conversa com separação clara: Sistema (centro), Usuário (direita), Cadeia + Modelo (esquerda) -->
        <div
          v-for="msg in chatStore.messages"
          :key="msg.id"
          class="chat-turn"
          :class="`turn-${msg.role}`"
        >
          <!-- Aviso de sistema: pílula discreta centralizada -->
          <div v-if="msg.role === 'system'" class="system-pill">
            <span>{{ msg.content }}</span>
            <span class="tabular-nums">{{ msg.timestamp }}</span>
          </div>

          <!-- Mensagem do usuário: balão alinhado à direita (padrão Antigravity) -->
          <div v-else-if="msg.role === 'user'" class="user-bubble">
            <p class="user-text">{{ msg.content }}</p>
            <span class="bubble-time tabular-nums">{{ msg.timestamp }}</span>
          </div>

          <!-- Turno do modelo / ferramentas: cadeia de pensamento acima + resposta limpa à esquerda -->
          <div v-else class="assistant-turn">
            <div v-if="msg.steps && msg.steps.length > 0" class="thought-chain">
              <div
                v-for="step in msg.steps"
                :key="step.id"
                class="thought-step"
                :class="`step-${step.status}`"
              >
                <CheckCircle2
                  v-if="step.status === 'done'"
                  :size="13"
                  :stroke-width="2"
                  class="step-icon-ok"
                />
                <ShieldAlert
                  v-else-if="step.status === 'blocked'"
                  :size="13"
                  :stroke-width="2"
                  class="step-icon-warn"
                />
                <XCircle
                  v-else
                  :size="13"
                  :stroke-width="2"
                  class="step-icon-cancel"
                />
                <span class="step-label">{{ step.label }}</span>
                <span class="step-scope" :class="`scope-${step.scope}`">
                  {{ step.scope === 'local' ? 'Local' : 'Nuvem' }}
                </span>
              </div>
            </div>

            <p class="assistant-prose">{{ msg.content }}</p>

            <!-- Cartão explícito de consentimento antes de enviar PII para a nuvem -->
            <div
              v-if="msg.consentRequest && msg.consentRequest.status === 'pending'"
              class="consent-card"
              role="alert"
            >
              <div class="consent-info">
                <div class="consent-title-row">
                  <ShieldAlert :size="15" :stroke-width="2" class="consent-icon" />
                  <strong>Confirmar envio de dados sensíveis para a nuvem?</strong>
                </div>
                <p class="consent-details tabular-nums">
                  Modelo: <strong>{{ msg.consentRequest.agentLabel }}</strong> ·
                  Tabela: <strong>{{ msg.consentRequest.tableName }}</strong> ({{ msg.consentRequest.rowCount }} linhas) ·
                  Colunas: {{ msg.consentRequest.sensitiveColumns.join(', ') }}
                </p>
              </div>
              <div class="consent-actions">
                <button
                  type="button"
                  class="consent-confirm-btn"
                  :disabled="chatStore.isSending"
                  @click="
                    chatStore.approveCloudConsent(
                      msg.consentRequest.requestId,
                      workspaceStore.activeTable,
                    )
                  "
                >
                  Confirmar envio à nuvem
                </button>
                <button
                  type="button"
                  class="consent-cancel-btn"
                  @click="chatStore.cancelCloudConsent(msg.consentRequest.requestId)"
                >
                  Cancelar
                </button>
              </div>
            </div>

            <!-- Cartão explícito de permissão crua (uma vez / neste projeto / na máquina / negar) -->
            <div
              v-if="msg.permissionPrompt && msg.permissionPrompt.status === 'pending'"
              class="permission-card"
              role="alert"
            >
              <div class="consent-info">
                <div class="consent-title-row">
                  <ShieldAlert :size="15" :stroke-width="2" class="consent-icon" />
                  <strong>Autorizar {{ msg.permissionPrompt.toolTitle }}?</strong>
                </div>
                <p class="consent-details">
                  Chave crua:
                  <code class="mono-data">{{ msg.permissionPrompt.permissionKeys.join(', ') }}</code> ·
                  Ação: <code class="mono-data">{{ msg.permissionPrompt.previewAction }}</code>
                </p>
                <p
                  v-if="msg.permissionPrompt.requiresReinforcedConfirmation"
                  class="consent-details"
                >
                  <strong>Atenção:</strong> comando ou interpretador sensível na raiz — revise os argumentos antes de autorizar.
                </p>
              </div>
              <div class="permission-actions">
                <button
                  type="button"
                  class="perm-btn perm-btn-primary"
                  @click="chatStore.resolveToolPermission(msg.permissionPrompt.requestId, 'once')"
                >
                  Permitir uma vez
                </button>
                <button
                  type="button"
                  class="perm-btn"
                  @click="chatStore.resolveToolPermission(msg.permissionPrompt.requestId, 'project')"
                >
                  Permitir neste projeto
                </button>
                <button
                  type="button"
                  class="perm-btn"
                  @click="chatStore.resolveToolPermission(msg.permissionPrompt.requestId, 'machine')"
                >
                  Permitir na máquina
                </button>
                <button
                  type="button"
                  class="perm-btn perm-btn-deny"
                  @click="chatStore.resolveToolPermission(msg.permissionPrompt.requestId, 'deny')"
                >
                  Negar
                </button>
              </div>
            </div>

            <!-- Cartão de patch revisável após retorno do modelo -->
            <div v-if="msg.patch" class="patch-card">
              <div class="patch-info">
                <strong>{{ msg.patch.summary }}</strong>
                <span class="tabular-nums">
                  {{ msg.patch.affectedRows }} linha(s) · {{ msg.patch.resolvedIssuesCount }} correção(ões) sugerida(s)
                </span>
              </div>
              <button
                type="button"
                class="patch-apply-btn"
                :disabled="msg.patch.applied"
                @click="handleApplyPatch(msg.patch)"
              >
                {{ msg.patch.applied ? 'Aplicado e salvo' : 'Aplicar na tabela' }}
              </button>
            </div>
          </div>
        </div>
      </div>

      <!-- Entrada de comando -->
      <form class="chat-composer" @submit.prevent="handleSendPrompt">
        <input
          v-model="chatStore.draftPrompt"
          type="text"
          class="composer-input"
          :disabled="chatStore.isSending"
          :placeholder="
            chatStore.selectedAgent
              ? 'Ex.: Formatar CPFs com pontos (local) ou Corrigir e-mails inválidos (pede confirmação)...'
              : 'Digite uma padronização local (ex.: Formatar CPFs, Padronizar nomes) ou selecione um agente acima...'
          "
          aria-label="Instrução para o chat Antigravity"
        />
        <button
          type="submit"
          class="send-btn"
          :disabled="!chatStore.draftPrompt.trim() || chatStore.isSending"
        >
          <Loader2 v-if="chatStore.isSending" :size="13" :stroke-width="2" class="extract-spin" />
          <Send v-else :size="13" :stroke-width="1.75" />
          <span>{{ chatStore.isSending ? 'Executando...' : 'Enviar' }}</span>
        </button>
      </form>
      </div>
    </Transition>
  </section>
</template>

<style scoped>
.chat-panel {
  position: relative;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  background-color: var(--bg-sidebar);
  border-top: 1px solid var(--border-subtle);
}

.resize-handle {
  position: absolute;
  top: -3px;
  left: 0;
  right: 0;
  height: 6px;
  cursor: ns-resize;
  z-index: 10;
}

.resize-handle:hover {
  background-color: var(--accent-primary);
  opacity: 0.45;
}

.panel-header {
  height: 36px;
  padding: 0 12px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  border-bottom: 1px solid var(--border-subtle);
  flex-shrink: 0;
}

.header-left,
.header-right {
  display: flex;
  align-items: center;
  gap: 8px;
}

.panel-tab-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 6px;
  border: none;
  border-radius: 4px;
  background: transparent;
  color: var(--text-primary);
  font-size: 12px;
  font-weight: 600;
  white-space: nowrap;
}

.cli-flag-badge {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 2px 7px;
  border-radius: 4px;
  font-size: 11px;
  color: var(--status-warning-text);
  background-color: var(--status-warning-bg);
  border: 1px solid var(--status-warning-border);
  white-space: nowrap;
}

.agent-picker-wrapper {
  position: relative;
}

.agent-select-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 10px;
  border-radius: 5px;
  border: 1px solid var(--border-strong);
  background-color: var(--bg-editor);
  color: var(--text-primary);
  font-size: 12px;
  white-space: nowrap;
  max-width: 260px;
}

.agent-select-btn span {
  overflow: hidden;
  text-overflow: ellipsis;
}

.agent-select-btn.is-empty {
  border-color: var(--accent-border);
  color: var(--accent-text);
}

.agent-select-btn:hover {
  background-color: var(--bg-surface-hover);
}

.agent-popover {
  position: absolute;
  bottom: calc(100% + 6px);
  right: 0;
  width: 390px;
  max-width: 90vw;
  z-index: 40;
  border-radius: 6px;
  border: 1px solid var(--border-strong);
  background-color: var(--bg-editor);
  box-shadow: var(--shadow-popover);
  overflow: hidden;
}

.popover-header {
  padding: 8px 12px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  border-bottom: 1px solid var(--border-subtle);
  font-size: 11.5px;
  font-weight: 600;
  color: var(--text-secondary);
}

.popover-cmd {
  font-size: 10.5px;
  color: var(--text-muted);
}

.popover-state {
  padding: 14px 12px;
  font-size: 12px;
  color: var(--text-secondary);
}

.agent-option-list {
  list-style: none;
  margin: 0;
  padding: 6px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.agent-option {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 8px 10px;
  border: 1px solid transparent;
  border-radius: 5px;
  background: transparent;
  text-align: left;
  color: var(--text-primary);
}

.agent-option:hover {
  background-color: var(--bg-surface-hover);
  border-color: var(--border-strong);
}

.agent-option-main {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.agent-option-main strong {
  font-size: 12px;
  font-weight: 500;
}

.agent-option-main span {
  font-size: 10.5px;
  color: var(--text-muted);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.panel-icon-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  border-radius: 4px;
  border: 1px solid transparent;
  background: transparent;
  color: var(--text-secondary);
}

.panel-icon-btn:hover {
  background-color: var(--bg-surface-hover);
  color: var(--text-primary);
}

.panel-body {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
}

.messages-scroll {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 10px 16px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.empty-agent-state {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.empty-agent-title {
  margin: 0;
  font-size: 12.5px;
  font-weight: 500;
  color: var(--text-primary);
}

.empty-agent-copy {
  margin: 0;
  font-size: 12px;
  color: var(--text-secondary);
}

.quick-prompts-row {
  display: flex;
  align-items: center;
  gap: 7px;
  flex-wrap: wrap;
  margin-top: 2px;
}

.quick-chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 4px 10px;
  border-radius: 999px;
  border: 1px solid var(--border-strong);
  background-color: var(--bg-editor);
  color: var(--text-secondary);
  font-size: 11.5px;
}

.quick-chip-local {
  border-color: var(--status-success-border);
  color: var(--status-success-text);
  background-color: var(--status-success-bg);
}

.quick-chip:hover:not(:disabled) {
  border-color: var(--accent-primary);
  color: var(--text-primary);
}

/* Turnos de chat com identidade visual própria por ator */
.chat-turn {
  display: flex;
  flex-direction: column;
}

.chat-turn.turn-system {
  align-items: center;
}

.chat-turn.turn-user {
  align-items: flex-end;
}

.chat-turn.turn-assistant {
  align-items: flex-start;
}

.system-pill {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 2px 10px;
  border-radius: 999px;
  background-color: var(--bg-surface);
  border: 1px solid var(--border-subtle);
  color: var(--text-secondary);
  font-size: 11px;
}

/* Balão do usuário alinhado à direita (referência Antigravity) */
.user-bubble {
  max-width: 72%;
  padding: 8px 12px;
  border-radius: 10px 10px 2px 10px;
  background-color: var(--bg-surface);
  border: 1px solid var(--border-strong);
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.user-text {
  margin: 0;
  font-size: 12.5px;
  color: var(--text-primary);
}

.bubble-time {
  align-self: flex-end;
  font-size: 10px;
  color: var(--text-muted);
}

/* Turno do modelo à esquerda com cadeia de execução estruturada */
.assistant-turn {
  width: 100%;
  max-width: 88%;
  display: flex;
  flex-direction: column;
  gap: 7px;
}

.thought-chain {
  padding: 7px 10px;
  border-radius: 6px;
  border: 1px solid var(--border-subtle);
  background-color: var(--bg-editor);
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.thought-step {
  display: flex;
  align-items: center;
  gap: 7px;
  font-size: 11.5px;
  color: var(--text-secondary);
}

.step-icon-ok {
  color: var(--status-success-text);
  flex-shrink: 0;
}

.step-icon-warn {
  color: var(--status-warning-text);
  flex-shrink: 0;
}

.step-icon-cancel {
  color: var(--text-muted);
  flex-shrink: 0;
}

.step-label {
  flex: 1;
}

.step-scope {
  padding: 0 6px;
  border-radius: 999px;
  font-size: 10px;
  font-weight: 600;
}

.step-scope.scope-local {
  color: var(--status-success-text);
  background-color: var(--status-success-bg);
  border: 1px solid var(--status-success-border);
}

.step-scope.scope-cloud {
  color: var(--status-warning-text);
  background-color: var(--status-warning-bg);
  border: 1px solid var(--status-warning-border);
}

.assistant-prose {
  margin: 0;
  font-size: 12.5px;
  color: var(--text-primary);
  line-height: 1.45;
}

/* Cartão explícito de confirmação de privacidade antes de envio à nuvem */
.consent-card {
  padding: 9px 12px;
  border-radius: 6px;
  border: 1px solid var(--status-warning-border);
  background-color: var(--status-warning-bg);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.consent-info {
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.consent-title-row {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: var(--text-primary);
}

.consent-icon {
  color: var(--status-warning-text);
  flex-shrink: 0;
}

.consent-details {
  margin: 0;
  font-size: 11.5px;
  color: var(--text-secondary);
}

.consent-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.consent-confirm-btn {
  padding: 5px 11px;
  border-radius: 5px;
  border: 1px solid var(--accent-button-bg);
  background-color: var(--accent-button-bg);
  color: var(--text-on-accent);
  font-size: 12px;
  font-weight: 500;
}

.consent-confirm-btn:hover:not(:disabled) {
  background-color: var(--accent-button-hover);
}

.consent-cancel-btn {
  padding: 5px 10px;
  border-radius: 5px;
  border: 1px solid var(--border-strong);
  background-color: var(--bg-editor);
  color: var(--text-primary);
  font-size: 12px;
}

.consent-cancel-btn:hover {
  background-color: var(--bg-surface-hover);
}

.patch-card {
  padding: 7px 10px;
  border-radius: 6px;
  border: 1px solid var(--accent-border);
  background-color: var(--accent-soft);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}

.patch-info {
  display: flex;
  flex-direction: column;
  gap: 2px;
  font-size: 12px;
}

.patch-info span {
  font-size: 11.5px;
  color: var(--text-secondary);
}

.patch-apply-btn {
  padding: 5px 11px;
  border-radius: 5px;
  border: 1px solid var(--accent-button-bg);
  background-color: var(--accent-button-bg);
  color: var(--text-on-accent);
  font-size: 12px;
  font-weight: 500;
}

.patch-apply-btn:hover:not(:disabled) {
  background-color: var(--accent-button-hover);
  border-color: var(--accent-button-hover);
}

.chat-composer {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  border-top: 1px solid var(--border-subtle);
  background-color: var(--bg-shell);
}

.composer-input {
  flex: 1;
  padding: 7px 10px;
  border-radius: 5px;
  border: 1px solid var(--border-subtle);
  background-color: var(--bg-input);
  color: var(--text-primary);
  font-size: 12.5px;
}

.composer-input::placeholder {
  color: var(--text-muted);
}

.send-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 7px 13px;
  border-radius: 5px;
  border: 1px solid var(--accent-button-bg);
  background-color: var(--accent-button-bg);
  color: var(--text-on-accent);
  font-size: 12px;
  font-weight: 500;
}

.send-btn:hover:not(:disabled) {
  background-color: var(--accent-button-hover);
  border-color: var(--accent-button-hover);
}

.permission-card {
  margin-top: 8px;
  padding: 10px 12px;
  border-radius: 7px;
  border: 1px solid var(--status-warning-border);
  background-color: var(--status-warning-bg);
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.permission-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.perm-btn {
  padding: 5px 10px;
  border-radius: 5px;
  border: 1px solid var(--border-subtle);
  background-color: var(--bg-editor);
  color: var(--text-primary);
  font-size: 11.5px;
  font-weight: 500;
  transition: background-color 120ms ease, border-color 120ms ease;
}

.perm-btn:hover {
  background-color: var(--bg-surface-hover);
  border-color: var(--border-strong);
}

.perm-btn-primary {
  border-color: var(--accent-button-bg);
  background-color: var(--accent-button-bg);
  color: var(--text-on-accent);
  font-weight: 600;
}

.perm-btn-primary:hover {
  background-color: var(--accent-button-hover);
  border-color: var(--accent-button-hover);
}

.perm-btn-deny {
  color: var(--status-error-text);
  border-color: var(--status-error-border);
}

.perm-btn-deny:hover {
  background-color: var(--status-error-bg);
}

.processing-pill {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 2px 8px;
  border-radius: 999px;
  border: 1px solid var(--accent-border);
  background-color: var(--accent-soft);
  color: var(--accent-text);
  font-size: 11px;
  font-weight: 500;
}

.extract-chat-body-enter-active,
.extract-chat-body-leave-active {
  transition: opacity 0.18s ease, transform 0.2s cubic-bezier(0.16, 1, 0.3, 1);
}

.extract-chat-body-enter-from,
.extract-chat-body-leave-to {
  opacity: 0;
  transform: translateY(8px);
}
</style>
