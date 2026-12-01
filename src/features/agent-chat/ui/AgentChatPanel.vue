<script setup lang="ts">
import { nextTick, ref, watch } from 'vue';
import {
  Bot,
  Check,
  ChevronDown,
  ChevronUp,
  Send,
  ShieldOff,
  Terminal,
  Trash2,
} from '@lucide/vue';
import type { IAgentTablePatchSummary } from '../domain/agent-chat.interface';
import { useWorkspaceStore } from '../../table-workspace/store/use-workspace-store';
import { useAgentChatStore } from '../store/use-agent-chat-store';

const chatStore = useAgentChatStore();
const workspaceStore = useWorkspaceStore();
const messagesScrollRef = ref<HTMLDivElement | null>(null);

/**
 * Rola automaticamente o contêiner de mensagens para exibir integralmente a resposta mais recente sem cortar o topo.
 */
async function scrollMessagesToBottom(): Promise<void> {
  // Aguarda o Vue atualizar o DOM antes de ajustar a posição de rolagem
  await nextTick();
  const container = messagesScrollRef.value;
  if (!container) {
    return;
  }

  // Localiza o último bloco de mensagem para evitar corte da primeira linha quando o bloco for alto
  const lastMessageEl = container.querySelector('.chat-msg:last-of-type') as HTMLElement | null;
  if (lastMessageEl && lastMessageEl.offsetHeight >= container.clientHeight - 12) {
    container.scrollTop = Math.max(0, lastMessageEl.offsetTop - 6);
    return;
  }

  // Posiciona o scroll no final do histórico de conversa quando a mensagem cabe com folga
  container.scrollTop = container.scrollHeight;
}

// Observa novas mensagens ou reabertura do painel para manter o histórico rolado no fim
watch(
  () => [chatStore.messages.length, chatStore.panelExpanded],
  () => {
    void scrollMessagesToBottom();
  },
);

/**
 * Envia o comando digitado pelo usuário ao agente agy selecionado.
 */
async function handleSendPrompt(): Promise<void> {
  // Encaminha o texto atual e a tabela ativa para a store do chat
  await chatStore.sendPrompt(chatStore.draftPrompt, workspaceStore.activeTable);
}

/**
 * Envia rapidamente uma sugestão de edição tabular pré-preenchida.
 */
async function handleQuickPrompt(promptText: string): Promise<void> {
  // Executa a sugestão somente se um agente já estiver selecionado
  if (!chatStore.selectedAgent) {
    return;
  }
  await chatStore.sendPrompt(promptText, workspaceStore.activeTable);
}

/**
 * Aplica na tabela ativa as alterações propostas pelo agente e marca o patch como concluído.
 */
function handleApplyPatch(patch: IAgentTablePatchSummary): void {
  // Atualiza as células na store do workspace com revalidação imediata via validation-br
  workspaceStore.applyAgentCellUpdates(patch.updatedCells);
  chatStore.markPatchApplied(patch.patchId);
}

/**
 * Permite redimensionar verticalmente o painel inferior arrastando a borda superior.
 */
function handleStartResize(event: MouseEvent): void {
  // Registra posição vertical inicial e altura atual do painel
  const startY = event.clientY;
  const startHeight = chatStore.panelHeight;

  /**
   * Atualiza a altura do painel conforme o deslocamento vertical do mouse.
   */
  function onMouseMove(moveEvent: MouseEvent): void {
    // Calcula a nova altura invertendo o delta Y (arrastar para cima aumenta o painel)
    const delta = startY - moveEvent.clientY;
    chatStore.setPanelHeight(startHeight + delta);
  }

  /**
   * Encerra os ouvintes globais de mouse ao finalizar o redimensionamento.
   */
  function onMouseUp(): void {
    // Remove listeners temporários para evitar vazamento de eventos
    window.removeEventListener('mousemove', onMouseMove);
    window.removeEventListener('mouseup', onMouseUp);
  }

  // Anexa ouvintes temporários durante o arraste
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
    <!-- Alça de redimensionamento vertical estilo VS Code -->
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

    <!-- Corpo expansível do chat -->
    <div v-if="chatStore.panelExpanded" class="panel-body">
      <div ref="messagesScrollRef" class="messages-scroll">
        <!-- Estado inicial sem agente escolhido -->
        <div v-if="!chatStore.selectedAgent && chatStore.messages.length === 0" class="empty-agent-state">
          <p class="empty-agent-title">Nenhum agente selecionado no momento.</p>
          <p class="empty-agent-copy">
            Clique em <strong>Selecionar agente...</strong> para listar os agentes disponíveis via
            <code class="mono-data">agy</code> na sua máquina e solicitar ajustes na planilha extraída.
          </p>
        </div>

        <!-- Sugestões rápidas quando o agente já foi selecionado e ainda não há mensagens de usuário -->
        <div
          v-else-if="chatStore.selectedAgent && chatStore.messages.length <= 1"
          class="quick-prompts-row"
        >
          <button
            type="button"
            class="quick-chip"
            @click="handleQuickPrompt('Corrigir e-mails e telefones inconsistentes na tabela ativa')"
          >
            Corrigir e-mails e telefones inválidos
          </button>
          <button
            type="button"
            class="quick-chip"
            @click="handleQuickPrompt('Padronizar formatação de CPFs e remover espaços extras')"
          >
            Padronizar CPFs e remover espaços extras
          </button>
        </div>

        <!-- Lista de mensagens -->
        <div
          v-for="msg in chatStore.messages"
          :key="msg.id"
          class="chat-msg"
          :class="`role-${msg.role}`"
        >
          <div class="msg-meta">
            <span class="msg-author">
              {{ msg.role === 'user' ? 'Você' : msg.role === 'system' ? 'Sistema' : 'Antigravity (agy)' }}
            </span>
            <span class="msg-time tabular-nums">{{ msg.timestamp }}</span>
          </div>
          <p class="msg-text">{{ msg.content }}</p>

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
              {{ msg.patch.applied ? 'Aplicado na tabela' : 'Aplicar na tabela' }}
            </button>
          </div>
        </div>
      </div>

      <!-- Entrada de comando para o agente -->
      <form class="chat-composer" @submit.prevent="handleSendPrompt">
        <input
          v-model="chatStore.draftPrompt"
          type="text"
          class="composer-input"
          :disabled="!chatStore.selectedAgent || chatStore.isSending"
          :placeholder="
            chatStore.selectedAgent
              ? 'Peça alterações na tabela extraída (ex.: padronizar CPFs, corrigir e-mails, renomear colunas)...'
              : 'Selecione um agente instalado acima para habilitar comandos na tabela...'
          "
          aria-label="Instrução para o agente Antigravity"
        />
        <button
          type="submit"
          class="send-btn"
          :disabled="!chatStore.selectedAgent || !chatStore.draftPrompt.trim() || chatStore.isSending"
        >
          <Send :size="13" :stroke-width="1.75" />
          <span>{{ chatStore.isSending ? 'Executando...' : 'Enviar' }}</span>
        </button>
      </form>
    </div>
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
  background-color: var(--bg-surface);
  border-color: var(--border-subtle);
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
  padding: 8px 14px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.empty-agent-state {
  padding: 8px 2px;
  display: flex;
  flex-direction: column;
  gap: 3px;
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
  gap: 8px;
  flex-wrap: wrap;
}

.quick-chip {
  padding: 4px 10px;
  border-radius: 999px;
  border: 1px solid var(--border-strong);
  background-color: var(--bg-editor);
  color: var(--text-secondary);
  font-size: 11.5px;
}

.quick-chip:hover {
  border-color: var(--accent-primary);
  color: var(--text-primary);
}

.chat-msg {
  padding: 7px 10px;
  border-radius: 6px;
  border: 1px solid var(--border-subtle);
  background-color: var(--bg-editor);
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.chat-msg.role-system {
  background-color: var(--bg-surface);
  color: var(--text-secondary);
}

.msg-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 11px;
  color: var(--text-muted);
}

.msg-author {
  font-weight: 600;
  color: var(--text-secondary);
}

.msg-text {
  margin: 0;
  font-size: 12.5px;
  color: var(--text-primary);
}

.patch-card {
  margin-top: 4px;
  padding: 6px 10px;
  border-radius: 5px;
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
</style>
