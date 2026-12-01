<script setup lang="ts">
import {
  FolderTree,
  Globe,
  HelpCircle,
  Lock,
  Play,
  Search,
  ShieldCheck,
  ShieldOff,
  Terminal,
  Trash2,
  X,
} from '@lucide/vue';
import { useAgentChatStore } from '../../agent-chat/store/use-agent-chat-store';
import type { PermissionGrantScope } from '../../permissions/domain/permission-rule.interface';
import { useWorkspaceStore } from '../../table-workspace/store/use-workspace-store';
import type { ToolPrivacyLevel } from '../domain/tool-definition.interface';
import { type ToolsHelpTab, useToolsHelpStore } from '../store/use-tools-help-store';

const helpStore = useToolsHelpStore();
const chatStore = useAgentChatStore();
const workspaceStore = useWorkspaceStore();

/**
 * Resolve o ID do projeto ativo para listar, conceder ou revogar permissões de projeto.
 */
function resolveActiveProjectId(): string | undefined {
  // Prioriza projectId multi-PDF quando existir, usando o id do documento como fallback
  const doc = workspaceStore.activeDocument;
  return doc?.projectId ?? doc?.summary.id;
}

/**
 * Seleciona uma aba do Índice de Ajuda mantendo a lista de ferramentas ou permissões atualizada.
 */
function handleSelectTab(tab: ToolsHelpTab): void {
  // Atualiza a aba ativa no store Pinia
  helpStore.activeTab = tab;
}

/**
 * Envia um exemplo de comando diretamente para a barra do chat inferior para teste imediato.
 */
function handleTryExampleInChat(examplePrompt: string): void {
  // Expande o painel de chat, preenche o campo de entrada e fecha a gaveta de Ajuda
  chatStore.panelExpanded = true;
  chatStore.draftPrompt = examplePrompt;
  helpStore.closeDrawer();
}

/**
 * Revoga uma permissão ativa na máquina, no projeto ou em uso único.
 */
async function handleRevokePermission(
  permissionKey: string,
  scope: PermissionGrantScope,
): Promise<void> {
  // Delega revogação ao store e sincroniza imediatamente a UI
  await helpStore.revokePermission(permissionKey, scope, resolveActiveProjectId());
}

/**
 * Concede rapidamente uma permissão crua de ferramenta no escopo da máquina ou do projeto.
 */
async function handleQuickGrant(
  permissionKey: string,
  scope: PermissionGrantScope,
): Promise<void> {
  // Evita conceder chaves genéricas com placeholder <comando-base>
  if (permissionKey.includes('<')) {
    return;
  }
  await helpStore.grantPermission(permissionKey, scope, resolveActiveProjectId());
}

/**
 * Formata o rótulo legível do nível de privacidade de uma ferramenta para exibição na badge.
 */
function formatPrivacyLabel(privacy: ToolPrivacyLevel): string {
  if (privacy === 'local-only') {
    return '100% Local';
  }
  if (privacy === 'internet') {
    return 'Internet';
  }
  return 'Máquina';
}
</script>

<template>
  <div
    v-if="helpStore.drawerOpen"
    class="drawer-backdrop"
    role="dialog"
    aria-modal="true"
    aria-labelledby="help-drawer-title"
    @click.self="helpStore.closeDrawer()"
  >
    <aside class="help-drawer">
      <header class="drawer-header">
        <div class="header-title-group">
          <div class="header-title-row">
            <HelpCircle :size="17" :stroke-width="1.8" class="header-accent-icon" />
            <h2 id="help-drawer-title" class="drawer-title">Ajuda e Ferramentas do Modelo</h2>
          </div>
          <p class="drawer-subtitle">
            Catálogo vivo das ferramentas que o Extract oferece ao agente e controle de permissões cruas.
          </p>
        </div>

        <button
          type="button"
          class="close-btn"
          aria-label="Fechar ajuda e índice de ferramentas"
          @click="helpStore.closeDrawer()"
        >
          <X :size="16" :stroke-width="1.75" />
        </button>
      </header>

      <!-- Barra de busca e abas de categorias -->
      <div class="drawer-toolbar">
        <label class="search-box">
          <Search :size="14" :stroke-width="1.75" class="search-icon" />
          <input
            v-model="helpStore.searchQuery"
            type="search"
            class="search-input"
            placeholder="Buscar ferramenta, comando ou exemplo (ex.: CPF, pasta, shell, web)..."
            aria-label="Buscar ferramentas do modelo"
          />
        </label>

        <div class="category-tabs tabular-nums" role="tablist" aria-label="Categorias de ferramentas">
          <button
            type="button"
            role="tab"
            class="cat-tab"
            :aria-selected="helpStore.activeTab === 'all'"
            :class="{ 'is-active': helpStore.activeTab === 'all' }"
            @click="handleSelectTab('all')"
          >
            Todas ({{ helpStore.categoryCounts.all }})
          </button>
          <button
            type="button"
            role="tab"
            class="cat-tab"
            :aria-selected="helpStore.activeTab === 'table'"
            :class="{ 'is-active': helpStore.activeTab === 'table' }"
            @click="handleSelectTab('table')"
          >
            Tabelas ({{ helpStore.categoryCounts.table }})
          </button>
          <button
            type="button"
            role="tab"
            class="cat-tab"
            :aria-selected="helpStore.activeTab === 'project-cache'"
            :class="{ 'is-active': helpStore.activeTab === 'project-cache' }"
            @click="handleSelectTab('project-cache')"
          >
            Projetos ({{ helpStore.categoryCounts['project-cache'] }})
          </button>
          <button
            type="button"
            role="tab"
            class="cat-tab"
            :aria-selected="helpStore.activeTab === 'machine-fs'"
            :class="{ 'is-active': helpStore.activeTab === 'machine-fs' }"
            @click="handleSelectTab('machine-fs')"
          >
            Máquina ({{ helpStore.categoryCounts['machine-fs'] }})
          </button>
          <button
            type="button"
            role="tab"
            class="cat-tab"
            :aria-selected="helpStore.activeTab === 'web'"
            :class="{ 'is-active': helpStore.activeTab === 'web' }"
            @click="handleSelectTab('web')"
          >
            Web ({{ helpStore.categoryCounts.web }})
          </button>
          <button
            type="button"
            role="tab"
            class="cat-tab"
            :aria-selected="helpStore.activeTab === 'permissions'"
            :class="{ 'is-active': helpStore.activeTab === 'permissions' }"
            @click="handleSelectTab('permissions')"
          >
            Permissões ({{ helpStore.activePermissionsCount }})
          </button>
        </div>
      </div>

      <!-- Conteúdo rolável: Lista de ferramentas OU Gerenciador de Permissões -->
      <div class="drawer-body">
        <!-- Aba de Permissões Ativas -->
        <section v-if="helpStore.activeTab === 'permissions'" class="permissions-panel">
          <div class="perm-explainer">
            <ShieldCheck :size="16" :stroke-width="1.8" class="explainer-icon" />
            <div>
              <strong>Como funcionam as permissões cruas no Extract</strong>
              <p>
                Ao aprovar um comando base como <code class="mono-data">shell:ls</code>, todas as variações de
                argumentos (<code class="mono-data">ls</code>, <code class="mono-data">ls -l</code>,
                <code class="mono-data">ls "pasta"</code>) ficam liberadas sem novas perguntas. Comandos
                encadeados (<code class="mono-data">ls &amp;&amp; rm</code>) continuam exigindo aprovação para cada
                comando distinto.
              </p>
            </div>
          </div>

          <div class="perm-scope-block">
            <h3 class="scope-heading">Na Máquina (~/.extract/permissions.json)</h3>
            <p v-if="helpStore.permissions.machineKeys.length === 0" class="empty-perm-text">
              Nenhuma permissão permanente salva para a máquina.
            </p>
            <ul v-else class="perm-list">
              <li v-for="key in helpStore.permissions.machineKeys" :key="`m-${key}`" class="perm-row">
                <code class="mono-data perm-key">{{ key }}</code>
                <button
                  type="button"
                  class="revoke-btn"
                  @click="handleRevokePermission(key, 'machine')"
                >
                  <Trash2 :size="12" :stroke-width="1.8" />
                  <span>Revogar</span>
                </button>
              </li>
            </ul>
          </div>

          <div class="perm-scope-block">
            <h3 class="scope-heading">No Projeto Ativo</h3>
            <p v-if="helpStore.permissions.projectKeys.length === 0" class="empty-perm-text">
              Nenhuma permissão concedida especificamente para o projeto atual.
            </p>
            <ul v-else class="perm-list">
              <li v-for="key in helpStore.permissions.projectKeys" :key="`p-${key}`" class="perm-row">
                <code class="mono-data perm-key">{{ key }}</code>
                <button
                  type="button"
                  class="revoke-btn"
                  @click="handleRevokePermission(key, 'project')"
                >
                  <Trash2 :size="12" :stroke-width="1.8" />
                  <span>Revogar</span>
                </button>
              </li>
            </ul>
          </div>
        </section>

        <!-- Lista de ferramentas do catálogo -->
        <section v-else class="tools-list">
          <p v-if="helpStore.filteredTools.length === 0" class="empty-search-state">
            Nenhuma ferramenta corresponde ao filtro "{{ helpStore.searchQuery }}".
          </p>

          <article v-for="tool in helpStore.filteredTools" :key="tool.id" class="tool-card">
            <div class="tool-card-head">
              <div class="tool-title-block">
                <h3 class="tool-title">{{ tool.title }}</h3>
                <code class="tool-id mono-data">{{ tool.id }}</code>
              </div>

              <span class="privacy-badge" :class="`privacy-${tool.privacy}`">
                <Lock v-if="tool.privacy === 'local-only'" :size="11" :stroke-width="2" />
                <Globe v-else-if="tool.privacy === 'internet'" :size="11" :stroke-width="2" />
                <FolderTree v-else-if="tool.category === 'project-cache'" :size="11" :stroke-width="2" />
                <Terminal v-else :size="11" :stroke-width="2" />
                <span>{{ formatPrivacyLabel(tool.privacy) }}</span>
              </span>
            </div>

            <p class="tool-description">{{ tool.description }}</p>

            <!-- Metadados de permissão crua e ação rápida de aprovação/revogação -->
            <div class="tool-permission-bar">
              <span class="perm-hint">
                <ShieldCheck v-if="!tool.requiresPermission" :size="12" :stroke-width="1.9" />
                <ShieldOff v-else :size="12" :stroke-width="1.9" />
                <template v-if="tool.requiresPermission">
                  <span>Chave crua:</span>
                  <code class="mono-data">{{ tool.permissionKeyHint }}</code>
                </template>
                <span v-else>Execução local automática (sem nuvem)</span>
              </span>

              <template v-if="tool.requiresPermission && !tool.permissionKeyHint.includes('<')">
                <span
                  v-if="helpStore.resolvePermissionStatus(tool.permissionKeyHint)"
                  class="granted-pill"
                >
                  Liberada ({{
                    helpStore.resolvePermissionStatus(tool.permissionKeyHint) === 'machine'
                      ? 'máquina'
                      : helpStore.resolvePermissionStatus(tool.permissionKeyHint) === 'project'
                        ? 'projeto'
                        : 'uma vez'
                  }})
                </span>
                <button
                  v-else
                  type="button"
                  class="quick-grant-btn"
                  title="Pré-autorizar esta ferramenta na máquina"
                  @click="handleQuickGrant(tool.permissionKeyHint, 'machine')"
                >
                  Autorizar na máquina
                </button>
              </template>
            </div>

            <!-- Exemplos clicáveis em português -->
            <div v-if="tool.examplePrompts.length > 0" class="examples-row">
              <button
                v-for="example in tool.examplePrompts"
                :key="example"
                type="button"
                class="example-chip"
                title="Preencher este exemplo no chat"
                @click="handleTryExampleInChat(example)"
              >
                <Play :size="10" :stroke-width="2.2" />
                <span>{{ example }}</span>
              </button>
            </div>
          </article>
        </section>
      </div>
    </aside>
  </div>
</template>

<style scoped>
.drawer-backdrop {
  position: fixed;
  top: 40px;
  right: 0;
  bottom: 0;
  left: 0;
  z-index: 65;
  display: flex;
  justify-content: flex-end;
  background-color: rgba(0, 0, 0, 0.45);
}

.help-drawer {
  width: 560px;
  max-width: 94vw;
  height: 100%;
  display: flex;
  flex-direction: column;
  background-color: var(--bg-sidebar);
  border-left: 1px solid var(--border-subtle);
  box-shadow: var(--shadow-drawer);
}

.drawer-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  padding: 16px 20px 12px;
  border-bottom: 1px solid var(--border-subtle);
}

.header-title-group {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.header-title-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.header-accent-icon {
  color: var(--accent-text);
  flex-shrink: 0;
}

.drawer-title {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
  color: var(--text-primary);
}

.drawer-subtitle {
  margin: 0;
  font-size: 12.5px;
  color: var(--text-secondary);
}

.close-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border-radius: 5px;
  border: none;
  background: transparent;
  color: var(--text-secondary);
  flex-shrink: 0;
}

.close-btn:hover {
  background-color: var(--bg-surface-hover);
  color: var(--text-primary);
}

.drawer-toolbar {
  padding: 12px 20px;
  display: flex;
  flex-direction: column;
  gap: 10px;
  border-bottom: 1px solid var(--border-subtle);
  background-color: var(--bg-shell);
}

.search-box {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 0 10px;
  border-radius: 6px;
  border: 1px solid var(--border-subtle);
  background-color: var(--bg-input);
  transition: border-color 120ms ease, box-shadow 120ms ease;
}

.search-box:focus-within {
  border-color: var(--accent-primary);
  box-shadow: 0 0 0 1px var(--accent-primary);
}

.search-icon {
  color: var(--text-muted);
  flex-shrink: 0;
}

.search-input {
  flex: 1;
  padding: 7px 0;
  border: none;
  background: transparent;
  color: var(--text-primary);
  font-size: 12.5px;
  outline: none;
}

.search-input::placeholder {
  color: var(--text-muted);
}

.category-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
}

.cat-tab {
  padding: 4px 8px;
  border-radius: 5px;
  border: 1px solid var(--border-subtle);
  background-color: var(--bg-editor);
  color: var(--text-secondary);
  font-size: 11.5px;
  font-weight: 500;
  transition: background-color 120ms ease, color 120ms ease, border-color 120ms ease;
}

.cat-tab:hover {
  background-color: var(--bg-surface-hover);
  color: var(--text-primary);
}

.cat-tab.is-active {
  background-color: var(--accent-soft);
  border-color: var(--accent-primary);
  color: var(--accent-text);
  font-weight: 600;
}

.drawer-body {
  flex: 1;
  overflow-y: auto;
  padding: 16px 20px 24px;
}

.tools-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.empty-search-state,
.empty-perm-text {
  margin: 0;
  font-size: 12.5px;
  color: var(--text-muted);
}

.tool-card {
  padding: 12px 14px;
  border-radius: 8px;
  border: 1px solid var(--border-subtle);
  background-color: var(--bg-editor);
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.tool-card-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
}

.tool-title-block {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.tool-title {
  margin: 0;
  font-size: 13.5px;
  font-weight: 600;
  color: var(--text-primary);
}

.tool-id {
  font-size: 11px;
  color: var(--text-muted);
}

.privacy-badge {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 8px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 600;
  flex-shrink: 0;
}

.privacy-local-only {
  background-color: var(--status-success-bg);
  color: var(--status-success-text);
  border: 1px solid var(--status-success-border);
}

.privacy-machine-action {
  background-color: var(--status-warning-bg);
  color: var(--status-warning-text);
  border: 1px solid var(--status-warning-border);
}

.privacy-internet {
  background-color: var(--accent-soft);
  color: var(--accent-text);
  border: 1px solid var(--accent-primary);
}

.tool-description {
  margin: 0;
  font-size: 12.5px;
  line-height: 1.48;
  color: var(--text-secondary);
}

.tool-permission-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
  padding-top: 2px;
}

.perm-hint {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 11px;
  color: var(--text-muted);
}

.granted-pill {
  padding: 2px 8px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 600;
  background-color: var(--status-success-bg);
  color: var(--status-success-text);
  border: 1px solid var(--status-success-border);
}

.quick-grant-btn {
  padding: 3px 9px;
  border-radius: 5px;
  border: 1px solid var(--border-subtle);
  background-color: var(--bg-sidebar);
  color: var(--text-secondary);
  font-size: 11px;
  font-weight: 500;
}

.quick-grant-btn:hover {
  background-color: var(--bg-surface-hover);
  color: var(--text-primary);
}

.examples-row {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  padding-top: 4px;
  border-top: 1px solid var(--border-subtle);
}

.example-chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 4px 9px;
  border-radius: 5px;
  border: 1px solid var(--border-subtle);
  background-color: var(--bg-sidebar);
  color: var(--text-secondary);
  font-size: 11.5px;
  text-align: left;
  transition: background-color 120ms ease, color 120ms ease, border-color 120ms ease;
}

.example-chip:hover {
  background-color: var(--bg-surface-hover);
  border-color: var(--accent-primary);
  color: var(--text-primary);
}

.permissions-panel {
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.perm-explainer {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 12px 14px;
  border-radius: 8px;
  border: 1px solid var(--border-subtle);
  background-color: var(--bg-editor);
  font-size: 12.5px;
  line-height: 1.5;
  color: var(--text-secondary);
}

.perm-explainer strong {
  display: block;
  margin-bottom: 4px;
  color: var(--text-primary);
}

.perm-explainer p {
  margin: 0;
}

.explainer-icon {
  color: var(--accent-text);
  flex-shrink: 0;
  margin-top: 2px;
}

.perm-scope-block {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.scope-heading {
  margin: 0;
  font-size: 13px;
  font-weight: 600;
  color: var(--text-primary);
}

.perm-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.perm-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 8px 12px;
  border-radius: 6px;
  border: 1px solid var(--border-subtle);
  background-color: var(--bg-editor);
}

.perm-key {
  font-size: 12px;
  color: var(--text-primary);
}

.revoke-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 4px 9px;
  border-radius: 5px;
  border: 1px solid var(--status-error-border);
  background: transparent;
  color: var(--status-error-text);
  font-size: 11.5px;
  font-weight: 500;
}

.revoke-btn:hover {
  background-color: var(--status-error-bg);
}
</style>
