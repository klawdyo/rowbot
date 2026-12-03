<script setup lang="ts">
import { onMounted, onUnmounted, ref, watch } from 'vue';
import packageInfo from '../../package.json';
import {
  AlertCircle,
  Bot,
  CheckCircle2,
  FileText,
  HelpCircle,
  Home,
  Layers,
  MessageSquare,
  Palette,
  PanelBottom,
  PanelLeft,
  Plus,
  Upload,
  X,
} from '@lucide/vue';
import { useAgentChatStore } from '../features/agent-chat/store/use-agent-chat-store';
import AgentChatPanel from '../features/agent-chat/ui/AgentChatPanel.vue';
import { useToolsHelpStore } from '../features/agent-tools/store/use-tools-help-store';
import ToolsHelpDrawer from '../features/agent-tools/ui/ToolsHelpDrawer.vue';
import { useWorkspaceStore } from '../features/table-workspace/store/use-workspace-store';
import ExplorerSidebar from '../features/table-workspace/ui/ExplorerSidebar.vue';
import TableReviewView from '../features/table-workspace/ui/TableReviewView.vue';
import { useThemeStore } from '../features/theme-and-branding/store/use-theme-store';
import ExtractLogo from '../features/theme-and-branding/ui/ExtractLogo.vue';
import LogoGalleryPanel from '../features/theme-and-branding/ui/LogoGalleryPanel.vue';
import WelcomeView from '../features/welcome/ui/WelcomeView.vue';
import ExportDrawer from '../features/xls-export/ui/ExportDrawer.vue';
import { useToastStore } from '../shared/store/use-toast-store';
import ToastStack from '../shared/ui/ToastStack.vue';

const workspaceStore = useWorkspaceStore();
const themeStore = useThemeStore();
const chatStore = useAgentChatStore();
const toolsHelpStore = useToolsHelpStore();
const toastStore = useToastStore();

// Converte avisos operacionais da store em notificações toast flutuantes sem deslocar o layout
watch(
  () => workspaceStore.statusBanner,
  (nextBanner) => {
    if (nextBanner) {
      toastStore.pushToast(nextBanner, 'info');
      workspaceStore.statusBanner = null;
    }
  },
);

const globalDragCounter = ref<number>(0);
// Detecta execução dentro do Electron para reservar o espaço dos botões nativos Minimizar/Maximizar/Fechar
const isElectronRuntime = typeof window !== 'undefined' && Boolean(window.extractApi);

/**
 * Abre ou alterna o Índice de Ajuda de Ferramentas do Modelo ao pressionar a tecla F1.
 */
function handleGlobalKeydown(event: KeyboardEvent): void {
  // Captura F1 para abrir o Índice de Ajuda estilo VS Code / IDE
  if (event.key === 'F1') {
    event.preventDefault();
    void handleToggleHelpDrawer();
  }
}

/**
 * Carrega os projetos recentes persistidos em ~/.extract/ e registra o atalho F1 ao montar a aplicação.
 */
onMounted(async () => {
  window.addEventListener('keydown', handleGlobalKeydown);
  await workspaceStore.loadRecentEntries();
});

/**
 * Remove ouvintes globais de teclado ao desmontar a aplicação.
 */
onUnmounted(() => {
  window.removeEventListener('keydown', handleGlobalKeydown);
});

/**
 * Incrementa o contador de drag global para exibir o overlay de soltura de PDF sobre toda a janela.
 */
function handleWindowDragEnter(event: DragEvent): void {
  if (event.dataTransfer?.types.includes('Files')) {
    globalDragCounter.value += 1;
  }
}

/**
 * Mantém o evento dragover ativo para permitir soltura de PDFs em qualquer área do workbench.
 */
function handleWindowDragOver(event: DragEvent): void {
  if (event.dataTransfer?.types.includes('Files')) {
    event.preventDefault();
  }
}

/**
 * Decrementa o contador de drag global ao sair de elementos filhos da janela.
 */
function handleWindowDragLeave(): void {
  globalDragCounter.value = Math.max(0, globalDragCounter.value - 1);
}

/**
 * Recebe um PDF solto sobre qualquer ponto da janela e abre o novo projeto na Title Bar.
 */
async function handleWindowDrop(event: DragEvent): Promise<void> {
  event.preventDefault();
  globalDragCounter.value = 0;

  const droppedFile = event.dataTransfer?.files?.[0];
  if (!droppedFile) {
    return;
  }

  const resolvedPath = window.extractApi
    ? window.extractApi.getPathForFile(droppedFile)
    : droppedFile.name;

  await workspaceStore.ingestPdfFile(droppedFile.name, resolvedPath);
}

/**
 * Fecha uma aba de projeto na Title Bar ao clicar com o botão do meio (scroll do mouse).
 */
function handleProjectTabMiddleClick(entryId: string, event: MouseEvent): void {
  // Verifica clique do botão central (button === 1) no padrão VS Code / navegador
  if (event.button === 1) {
    event.preventDefault();
    workspaceStore.closeProjectTab(entryId);
  }
}

/**
 * Alterna a abertura do painel unificado de Tema (Claro/Escuro) e Cor da Logo.
 */
function handleToggleAppearancePanel(): void {
  themeStore.setLogoGalleryOpen(!themeStore.logoGalleryOpen);
}

/**
 * Alterna o Índice de Ajuda das ferramentas do modelo e permissões cruas.
 */
async function handleToggleHelpDrawer(): Promise<void> {
  const activeProjectId = workspaceStore.activeDocument?.projectId ?? workspaceStore.activeDocument?.summary.id;
  await toolsHelpStore.toggleDrawer(activeProjectId);
}
</script>

<template>
  <div
    class="workbench-root"
    @dragenter="handleWindowDragEnter"
    @dragover="handleWindowDragOver"
    @dragleave="handleWindowDragLeave"
    @drop="handleWindowDrop"
  >
    <!-- NÍVEL 1 — Title Bar integrada da janela (arrastável no Electron, sem menu File/Edit/View) -->
    <header class="title-bar" :class="{ 'is-electron': isElectronRuntime }">
      <div class="title-left">
        <button
          type="button"
          class="brand-home-btn"
          title="Ir para a tela inicial de projetos"
          @click="workspaceStore.showWelcomeView()"
        >
          <ExtractLogo
            :palette="themeStore.accentPalette"
            :theme="themeStore.themeMode"
            :size="20"
          />
          <span class="app-title">Extract</span>
        </button>

        <!-- Abas de projetos abertos (múltiplos PDFs simultâneos com status, hover X e clique no scroll) -->
        <div
          class="project-tabs-strip"
          role="tablist"
          aria-label="Projetos PDF abertos"
        >
          <div
            v-for="doc in workspaceStore.openDocuments"
            :key="doc.summary.id"
            class="project-tab"
            role="tab"
            tabindex="0"
            :aria-selected="
              workspaceStore.activeView === 'table' &&
              workspaceStore.activeDocumentId === doc.summary.id
            "
            :class="{
              'is-active':
                workspaceStore.activeView === 'table' &&
                workspaceStore.activeDocumentId === doc.summary.id,
            }"
            @click="workspaceStore.activateProjectTab(doc.summary.id)"
            @keydown.enter="workspaceStore.activateProjectTab(doc.summary.id)"
            @auxclick="handleProjectTabMiddleClick(doc.summary.id, $event)"
          >
            <span
              class="project-status-dot"
              :class="doc.summary.totalIssues > 0 ? 'dot-error' : 'dot-ok'"
              :title="
                doc.summary.totalIssues > 0
                  ? `${doc.summary.totalIssues} inconsistência(s) neste projeto`
                  : 'Projeto validado sem erros'
              "
            />
            <FileText :size="12" :stroke-width="1.75" class="project-tab-icon" />
            <span class="project-tab-name" :title="doc.summary.fileName">
              {{ doc.summary.fileName }}
            </span>
            <button
              type="button"
              class="project-close-btn"
              :title="`Fechar projeto ${doc.summary.fileName} (ou clique com o scroll)`"
              :aria-label="`Fechar projeto ${doc.summary.fileName}`"
              @click.stop="workspaceStore.closeProjectTab(doc.summary.id)"
            >
              <X :size="12" :stroke-width="2" />
            </button>
          </div>

          <!-- Botão + para abrir outro projeto ou criar novo via tela Welcome -->
          <button
            type="button"
            class="new-project-tab-btn"
            :class="{ 'is-active': workspaceStore.activeView === 'welcome' }"
            title="Abrir projeto existente ou iniciar novo PDF"
            aria-label="Abrir ou criar projeto"
            @click="workspaceStore.showWelcomeView()"
          >
            <Plus :size="14" :stroke-width="2" />
          </button>
        </div>
      </div>

      <div class="title-actions">
        <button
          type="button"
          class="title-icon-btn"
          :class="{ 'is-active': toolsHelpStore.drawerOpen }"
          title="Ajuda e Índice de Ferramentas do Modelo (F1)"
          aria-label="Abrir Ajuda e Ferramentas do Modelo"
          @click="handleToggleHelpDrawer"
        >
          <HelpCircle :size="15" :stroke-width="1.75" />
        </button>

        <button
          type="button"
          class="title-icon-btn"
          :class="{ 'is-active': themeStore.logoGalleryOpen }"
          title="Tema (Claro / Escuro) e Cor da Logo"
          aria-label="Abrir opções de tema e cor da logo"
          @click="handleToggleAppearancePanel"
        >
          <Palette :size="15" :stroke-width="1.75" />
        </button>

        <button
          v-if="workspaceStore.activeDocument && workspaceStore.activeView === 'table'"
          type="button"
          class="title-icon-btn"
          :class="{ 'is-active': workspaceStore.sidebarVisible }"
          title="Alternar barra lateral do projeto"
          aria-label="Alternar barra lateral do projeto"
          @click="workspaceStore.toggleSidebar()"
        >
          <PanelLeft :size="15" :stroke-width="1.75" />
        </button>

        <button
          v-if="workspaceStore.activeDocument && workspaceStore.activeView === 'table'"
          type="button"
          class="title-icon-btn"
          :class="{ 'is-active': chatStore.panelExpanded }"
          title="Alternar painel inferior de chat agy"
          aria-label="Alternar painel inferior de chat"
          @click="chatStore.togglePanelExpanded()"
        >
          <PanelBottom :size="15" :stroke-width="1.75" />
        </button>
      </div>
    </header>

    <!-- Área central do workbench: Activity Bar + Sidebar (escopo do projeto ativo) + Área Principal & Chat -->
    <div class="workbench-body">
      <nav class="activity-bar" aria-label="Navegação principal do workbench">
        <div class="activity-group">
          <button
            type="button"
            class="activity-btn"
            :class="{ 'is-active': workspaceStore.activeView === 'welcome' }"
            title="Tela Inicial (Projetos e Recentes)"
            aria-label="Tela Inicial"
            @click="workspaceStore.showWelcomeView()"
          >
            <Home :size="19" :stroke-width="1.75" />
          </button>

          <button
            type="button"
            class="activity-btn"
            :class="{
              'is-active':
                workspaceStore.activeView === 'table' &&
                workspaceStore.sidebarVisible &&
                Boolean(workspaceStore.activeDocument),
            }"
            :disabled="!workspaceStore.activeDocument"
            title="Estrutura de Tabelas do Projeto Ativo"
            aria-label="Estrutura do Projeto"
            @click="
              workspaceStore.activeView = 'table';
              workspaceStore.toggleSidebar();
            "
          >
            <Layers :size="19" :stroke-width="1.75" />
          </button>

          <button
            v-if="workspaceStore.activeDocument && workspaceStore.activeView === 'table'"
            type="button"
            class="activity-btn"
            :class="{ 'is-active': chatStore.panelExpanded }"
            title="Abrir/recolher chat do projeto"
            aria-label="Chat do projeto"
            @click="chatStore.togglePanelExpanded()"
          >
            <MessageSquare :size="18" :stroke-width="1.75" />
          </button>
        </div>

        <div class="activity-group">
          <button
            type="button"
            class="activity-btn"
            :class="{ 'is-active': toolsHelpStore.drawerOpen }"
            title="Ajuda e Ferramentas do Modelo (F1)"
            aria-label="Ajuda e Ferramentas do Modelo"
            @click="handleToggleHelpDrawer"
          >
            <HelpCircle :size="18" :stroke-width="1.75" />
          </button>

          <button
            type="button"
            class="activity-btn"
            :class="{ 'is-active': themeStore.logoGalleryOpen }"
            title="Tema (Claro / Escuro) e Cor da Logo"
            aria-label="Tema e Cor da Logo"
            @click="handleToggleAppearancePanel"
          >
            <Palette :size="18" :stroke-width="1.75" />
          </button>
        </div>
      </nav>

      <!-- Barra lateral estritamente vinculada ao projeto ativo (oculta na tela inicial de projetos) -->
      <ExplorerSidebar
        v-if="
          workspaceStore.sidebarVisible &&
          workspaceStore.activeView === 'table' &&
          workspaceStore.activeDocument
        "
      />

      <!-- Coluna principal: Conteúdo (Welcome OU Tabelas do Projeto) + Painel Inferior de Chat -->
      <main class="editor-column">
        <!-- Tela Welcome quando nenhum projeto está aberto ou usuário clicou em + / Início -->
        <WelcomeView
          v-if="workspaceStore.activeView === 'welcome' || !workspaceStore.activeDocument"
        />
        <TableReviewView v-else />

        <!-- Painel inferior de chat Antigravity (agy) — exibido apenas com projeto aberto -->
        <AgentChatPanel
          v-if="workspaceStore.activeDocument && workspaceStore.activeView === 'table'"
        />
      </main>
    </div>

    <!-- Barra de status inferior estilo VS Code -->
    <footer class="status-bar tabular-nums">
      <div class="status-left">
        <span class="status-item mono-data">Cache: ~/.extract</span>
        <span v-if="workspaceStore.openDocuments.length > 0" class="status-item">
          {{ workspaceStore.openDocuments.length }} projeto(s) aberto(s)
        </span>
        <span v-if="workspaceStore.activeTable && workspaceStore.activeView === 'table'" class="status-item">
          {{ workspaceStore.activeTable.rows.length }} linhas ·
          {{ workspaceStore.activeTable.columns.length }} colunas
        </span>
        <span
          v-if="
            workspaceStore.activeTable &&
            workspaceStore.activeView === 'table' &&
            workspaceStore.activeTable.issues.length > 0
          "
          class="status-item"
        >
          <AlertCircle :size="12" :stroke-width="2" />
          {{ workspaceStore.activeTable.issues.length }} inconsistência(s)
        </span>
        <span
          v-else-if="workspaceStore.activeTable && workspaceStore.activeView === 'table'"
          class="status-item"
        >
          <CheckCircle2 :size="12" :stroke-width="2" />
          Sem inconsistências
        </span>
      </div>

      <div class="status-right">
        <button
          type="button"
          class="status-btn"
          @click="chatStore.panelExpanded = true; chatStore.openAndDiscoverAgents()"
        >
          <Bot :size="12" :stroke-width="2" />
          <span>
            {{ chatStore.selectedAgent ? chatStore.selectedAgent.label : 'agy: sem agente' }}
          </span>
        </button>
        <span class="status-item">v{{ packageInfo.version }}</span>
      </div>
    </footer>

    <!-- Overlay global de drag-and-drop de PDF sobre a janela -->
    <div v-if="globalDragCounter > 0" class="global-drop-overlay" aria-live="polite">
      <div class="global-drop-box">
        <Upload :size="28" :stroke-width="1.75" />
        <strong>Solte o arquivo PDF, Excel ou CSV para abrir um novo projeto</strong>
        <span>Uma cópia será salva em ~/.extract/cache para conferência e reprocessamento.</span>
      </div>
    </div>

    <!-- Drawers de Exportação, Aparência e Ajuda/Ferramentas + Toasts Flutuantes -->
    <ExportDrawer />
    <LogoGalleryPanel />
    <ToolsHelpDrawer />
    <ToastStack />
  </div>
</template>

<style scoped>
.workbench-root {
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  background-color: var(--bg-shell);
  color: var(--text-primary);
  overflow: hidden;
}

.title-bar {
  height: 40px;
  padding: 0 10px 0 8px;
  display: flex;
  align-items: stretch;
  justify-content: space-between;
  gap: 10px;
  background-color: var(--bg-shell);
  border-bottom: 1px solid var(--border-subtle);
  flex-shrink: 0;
  -webkit-app-region: drag;
  user-select: none;
}

/* Reserva espaço à direita no Electron para os controles nativos Minimizar / Maximizar / Fechar */
.title-bar.is-electron {
  padding-right: 146px;
}

.title-left {
  display: flex;
  align-items: stretch;
  gap: 8px;
  min-width: 0;
  flex: 1;
}

.title-actions {
  display: flex;
  align-items: center;
  gap: 4px;
  flex-shrink: 0;
  -webkit-app-region: no-drag;
}

.brand-home-btn {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 0 8px;
  margin: 4px 0;
  border: 1px solid transparent;
  border-radius: 5px;
  background: transparent;
  color: var(--text-primary);
  flex-shrink: 0;
  -webkit-app-region: no-drag;
}

.brand-home-btn:hover {
  background-color: var(--bg-hover-subtle);
}

.app-title {
  font-size: 13px;
  font-weight: 600;
  letter-spacing: -0.01em;
}

/* Nível 1: Abas de projetos abertos na Title Bar */
.project-tabs-strip {
  display: flex;
  align-items: flex-end;
  gap: 3px;
  min-width: 0;
  overflow-x: auto;
  padding-top: 5px;
}

.project-tab {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 34px;
  padding: 0 8px 0 10px;
  border: 1px solid transparent;
  border-bottom: none;
  border-radius: 6px 6px 0 0;
  background-color: transparent;
  color: var(--text-secondary);
  font-size: 12px;
  cursor: pointer;
  user-select: none;
  white-space: nowrap;
  -webkit-app-region: no-drag;
}

.project-tab:hover {
  background-color: var(--bg-surface);
  color: var(--text-primary);
}

.project-tab.is-active {
  background-color: var(--bg-sidebar);
  border-color: var(--border-subtle);
  color: var(--text-primary);
  font-weight: 500;
  box-shadow: inset 0 2px 0 var(--accent-primary);
}

.project-status-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  flex-shrink: 0;
}

.project-status-dot.dot-ok {
  background-color: var(--status-success-text);
}

.project-status-dot.dot-error {
  background-color: var(--status-error-text);
}

.project-tab-icon {
  color: var(--text-muted);
  flex-shrink: 0;
}

.project-tab-name {
  max-width: 190px;
  overflow: hidden;
  text-overflow: ellipsis;
}

.project-close-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 18px;
  height: 18px;
  border-radius: 4px;
  border: none;
  background: transparent;
  color: var(--text-muted);
  opacity: 0;
  transition: opacity 110ms ease, background-color 110ms ease, color 110ms ease;
}

.project-tab:hover .project-close-btn,
.project-tab.is-active .project-close-btn,
.project-close-btn:focus-visible {
  opacity: 1;
}

.project-close-btn:hover {
  background-color: var(--bg-surface-hover);
  color: var(--text-primary);
}

.new-project-tab-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  margin-bottom: 3px;
  border-radius: 5px;
  border: 1px solid transparent;
  background: transparent;
  color: var(--text-secondary);
  flex-shrink: 0;
  -webkit-app-region: no-drag;
}

.new-project-tab-btn:hover,
.new-project-tab-btn.is-active {
  background-color: var(--bg-hover-subtle);
  border-color: var(--border-subtle);
  color: var(--text-primary);
}

.title-icon-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border-radius: 5px;
  border: 1px solid transparent;
  background: transparent;
  color: var(--text-secondary);
  transition: background-color 120ms ease, color 120ms ease;
}

.title-icon-btn:hover,
.title-icon-btn.is-active {
  background-color: var(--bg-hover-subtle);
  color: var(--text-primary);
}

.workbench-body {
  flex: 1;
  min-height: 0;
  display: flex;
  overflow: hidden;
}

.activity-bar {
  width: 46px;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  align-items: center;
  padding: 8px 0;
  background-color: var(--bg-shell);
  border-right: 1px solid var(--border-subtle);
}

.activity-group {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
}

.activity-btn {
  width: 34px;
  height: 34px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 6px;
  border: 1px solid transparent;
  background: transparent;
  color: var(--text-muted);
}

.activity-btn:hover:not(:disabled) {
  color: var(--text-primary);
  background-color: var(--bg-hover-subtle);
}

.activity-btn.is-active {
  color: var(--accent-text);
  background-color: var(--accent-soft);
  border-color: var(--accent-border);
}

.editor-column {
  flex: 1;
  min-width: 0;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.status-notice {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 6px 14px;
  background-color: var(--bg-surface);
  border-bottom: 1px solid var(--border-subtle);
  font-size: 12px;
  color: var(--text-secondary);
}

.notice-close {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: none;
  background: transparent;
  color: var(--text-muted);
}

.status-bar {
  height: 24px;
  padding: 0 12px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  background-color: var(--status-bar-bg);
  color: var(--status-bar-text);
  font-size: 11.5px;
  flex-shrink: 0;
}

.status-left,
.status-right {
  display: flex;
  align-items: center;
  gap: 14px;
}

.status-item {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}

.status-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 1px 6px;
  border: none;
  border-radius: 3px;
  background: transparent;
  color: inherit;
  font-size: 11.5px;
}

.status-btn:hover {
  background-color: rgba(255, 255, 255, 0.14);
}

.global-drop-overlay {
  position: fixed;
  inset: 0;
  z-index: 80;
  display: flex;
  align-items: center;
  justify-content: center;
  background-color: rgba(15, 19, 25, 0.72);
  pointer-events: none;
}

.global-drop-box {
  padding: 28px 36px;
  border-radius: 10px;
  border: 1px dashed var(--accent-primary);
  background-color: var(--bg-editor);
  color: var(--text-primary);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  text-align: center;
  box-shadow: var(--shadow-popover);
}

.global-drop-box span {
  font-size: 12px;
  color: var(--text-secondary);
}
</style>
