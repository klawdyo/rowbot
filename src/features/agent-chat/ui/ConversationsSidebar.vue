<script setup lang="ts">
import { MessageSquare, MessageSquarePlus, PanelBottom, ShieldCheck, Trash2 } from '@lucide/vue';
import { useAgentChatStore } from '../store/use-agent-chat-store';

const chatStore = useAgentChatStore();

/**
 * Seleciona uma conversa e garante que o painel de chat inferior esteja expandido para leitura.
 */
function handleSelectConversation(conversationId: string): void {
  chatStore.selectConversation(conversationId);
  chatStore.panelExpanded = true;
}

/**
 * Inicia uma nova conversa limpa no projeto atual e abre o painel inferior de chat.
 */
async function handleCreateConversation(): Promise<void> {
  await chatStore.createNewConversation();
  chatStore.panelExpanded = true;
}
</script>

<template>
  <aside class="conversations-sidebar" aria-label="Conversas do projeto">
    <header class="sidebar-header">
      <div class="sidebar-title-group">
        <MessageSquare :size="14" :stroke-width="1.75" />
        <h2>Conversas</h2>
      </div>
      <button
        type="button"
        class="new-conv-header-btn"
        title="Iniciar nova conversa para poupar contexto"
        @click="void handleCreateConversation()"
      >
        <MessageSquarePlus :size="13" :stroke-width="1.75" />
        <span>Nova</span>
      </button>
    </header>

    <div class="sidebar-scroll">
      <p class="sidebar-hint">
        Cada sessão isola o histórico de contexto enviado ao modelo.
      </p>

      <ul class="conv-list">
        <li
          v-for="conv in chatStore.conversations"
          :key="conv.id"
          class="conv-row"
        >
          <button
            type="button"
            class="conv-item-btn"
            :class="{ 'is-active': conv.id === chatStore.activeConversationId }"
            @click="handleSelectConversation(conv.id)"
          >
            <div class="conv-item-main">
              <span class="conv-title">{{ conv.title }}</span>
              <span class="conv-meta">
                {{ conv.messages.length }} msg
                <template v-if="conv.cloudApproved">
                  · <ShieldCheck :size="11" :stroke-width="2" class="inline-shield" /> nuvem autorizada
                </template>
              </span>
            </div>
          </button>

          <button
            v-if="chatStore.conversations.length > 1"
            type="button"
            class="conv-delete-icon-btn"
            title="Excluir conversa"
            aria-label="Excluir conversa"
            @click.stop="chatStore.deleteConversation(conv.id)"
          >
            <Trash2 :size="13" :stroke-width="1.75" />
          </button>
        </li>
      </ul>
    </div>

    <footer class="sidebar-footer">
      <button
        type="button"
        class="toggle-chat-panel-btn"
        @click="chatStore.togglePanelExpanded()"
      >
        <PanelBottom :size="13" :stroke-width="1.75" />
        <span>{{ chatStore.panelExpanded ? 'Recolher painel de chat' : 'Abrir painel de chat' }}</span>
      </button>
    </footer>
  </aside>
</template>

<style scoped>
.conversations-sidebar {
  width: 256px;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  background-color: var(--bg-sidebar);
  border-right: 1px solid var(--border-subtle);
  overflow: hidden;
}

.sidebar-header {
  height: 38px;
  padding: 0 12px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  border-bottom: 1px solid var(--border-subtle);
  flex-shrink: 0;
}

.sidebar-title-group {
  display: flex;
  align-items: center;
  gap: 7px;
  color: var(--text-secondary);
}

.sidebar-title-group h2 {
  margin: 0;
  font-size: 11.5px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.04em;
}

.new-conv-header-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 3px 8px;
  border-radius: 4px;
  border: 1px solid var(--accent-border);
  background: transparent;
  color: var(--accent-text);
  font-size: 11.5px;
  font-weight: 500;
  cursor: pointer;
}

.new-conv-header-btn:hover {
  background-color: var(--accent-primary);
  color: #ffffff;
}

.sidebar-scroll {
  flex: 1;
  overflow-y: auto;
  padding: 10px 8px;
}

.sidebar-hint {
  margin: 0 4px 10px;
  font-size: 11.5px;
  line-height: 1.4;
  color: var(--text-muted);
}

.conv-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.conv-row {
  display: flex;
  align-items: center;
  gap: 4px;
}

.conv-item-btn {
  flex: 1;
  min-width: 0;
  padding: 8px 10px;
  border-radius: 5px;
  border: 1px solid transparent;
  background: transparent;
  text-align: left;
  color: var(--text-primary);
  cursor: pointer;
}

.conv-item-btn:hover {
  background-color: var(--bg-surface-hover);
}

.conv-item-btn.is-active {
  background-color: var(--bg-surface-hover);
  border-color: var(--accent-border);
}

.conv-item-main {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
}

.conv-title {
  font-size: 12.5px;
  font-weight: 500;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.conv-meta {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 11px;
  color: var(--text-muted);
}

.inline-shield {
  color: var(--status-ok-text);
}

.conv-delete-icon-btn {
  width: 26px;
  height: 26px;
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: none;
  border-radius: 4px;
  background: transparent;
  color: var(--text-muted);
  cursor: pointer;
}

.conv-delete-icon-btn:hover {
  color: var(--status-error-text);
  background-color: var(--status-error-bg);
}

.sidebar-footer {
  padding: 8px 10px;
  border-top: 1px solid var(--border-subtle);
}

.toggle-chat-panel-btn {
  width: 100%;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 6px 10px;
  border-radius: 4px;
  border: 1px solid var(--border-strong);
  background-color: var(--bg-editor);
  color: var(--text-secondary);
  font-size: 11.5px;
  cursor: pointer;
}

.toggle-chat-panel-btn:hover {
  background-color: var(--bg-surface-hover);
  color: var(--text-primary);
}
</style>
