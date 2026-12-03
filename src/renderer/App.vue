<script setup lang="ts">
import { nextTick, onMounted, onUnmounted, ref, watch } from 'vue';
import packageInfo from '../../package.json';
import type { IAutoUpdateStatus } from '../features/auto-update/domain/auto-update-status.interface';
import {
  AlertCircle,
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
import ConversationsSidebar from '../features/agent-chat/ui/ConversationsSidebar.vue';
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
// Estado do menu de contexto e renomeação inline das abas de projeto na Title Bar
const projectContextMenu = ref<{ docId: string; x: number; y: number } | null>(null);
const renamingProjectId = ref<string | null>(null);
const renamingProjectDraft = ref<string>('');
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
 * Fecha o menu de contexto das abas ao clicar fora ou pressionar Escape.
 */
function closeProjectContextMenu(): void {
  projectContextMenu.value = null;
}

/**
 * Abre o menu de contexto ao clicar com o botão direito em uma aba de projeto na Title Bar.
 */
function openProjectContextMenu(docId: string, event: MouseEvent): void {
  event.preventDefault();
  projectContextMenu.value = { docId, x: event.clientX, y: event.clientY };
}

/**
 * Inicia a edição inline do nome de um projeto diretamente na aba superior.
 */
async function startProjectRename(docId: string): Promise<void> {
  const doc = workspaceStore.openDocuments.find((item) => item.summary.id === docId);
  if (!doc) {
    return;
  }
  closeProjectContextMenu();
  renamingProjectId.value = docId;
  renamingProjectDraft.value = doc.summary.fileName;
  await nextTick();
  const input = document.querySelector<HTMLInputElement>('.project-tab-rename-input');
  input?.focus();
  input?.select();
}

/**
 * Confirma a renomeação do projeto na Title Bar e persiste no manifesto em disco.
 */
async function commitProjectRename(docId: string): Promise<void> {
  if (renamingProjectId.value !== docId) {
    return;
  }
  const nextName = renamingProjectDraft.value.trim();
  renamingProjectId.value = null;
  renamingProjectDraft.value = '';
  if (nextName) {
    await workspaceStore.renameProject(docId, nextName);
  }
}

/**
 * Cancela a renomeação inline do projeto na Title Bar.
 */
function cancelProjectRename(): void {
  renamingProjectId.value = null;
  renamingProjectDraft.value = '';
}

const autoUpdateStatus = ref<IAutoUpdateStatus>({ state: 'idle' });
let stopAutoUpdateListener: (() => void) | null = null;

/**
 * Solicita a reinicialização e instalação da atualização já baixada.
 */
function handleInstallAutoUpdate(): void {
  void window.extractApi?.installAutoUpdate?.();
}

/**
 * Carrega os projetos recentes, restaura o modelo padrão salvo e registra atalhos globais ao montar a aplicação.
 */
onMounted(async () => {
  window.addEventListener('keydown', handleGlobalKeydown);
  window.addEventListener('click', closeProjectContextMenu);
  if (window.extractApi?.onAutoUpdateStatus) {
    stopAutoUpdateListener = window.extractApi.onAutoUpdateStatus((status) => {
      autoUpdateStatus.value = status;
    });
  }
  if (window.extractApi?.getAutoUpdateStatus) {
    autoUpdateStatus.value = await window.extractApi.getAutoUpdateStatus();
  }
  await Promise.all([
    workspaceStore.loadRecentEntries(),
    chatStore.initializeAgentPreferences(),
  ]);
});

/**
 * Remove ouvintes globais de teclado e clique ao desmontar a aplicação.
 */
onUnmounted(() => {
  window.removeEventListener('keydown', handleGlobalKeydown);
  window.removeEventListener('click', closeProjectContextMenu);
  stopAutoUpdateListener?.();
  stopAutoUpdateListener = null;
});

const activeSidebarPanel = ref<'explorer' | 'conversations'>('explorer');

// Carrega as múltiplas conversas salvas sempre que o projeto ativo muda
watch(
  () => workspaceStore.activeDocumentId,
  (docId) => {
    if (docId) {
      void chatStore.loadConversationsForProject(docId);
    }
  },
  { immediate: true },
);

/**
 * Alterna o painel exibido no drawer lateral esquerdo (Estrutura do Projeto ou Conversas), no padrão VS Code.
 */
function selectLeftSidebarPanel(panel: 'explorer' | 'conversations'): void {
  workspaceStore.activeView = 'table';
  if (workspaceStore.sidebarVisible && activeSidebarPanel.value === panel) {
    workspaceStore.toggleSidebar();
    return;
  }
  activeSidebarPanel.value = panel;
  if (!workspaceStore.sidebarVisible) {
    workspaceStore.toggleSidebar();
  }
  if (panel === 'conversations') {
    chatStore.panelExpanded = true;
  }
}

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
 * Recebe um ou múltiplos arquivos soltos sobre a janela: adiciona ao projeto aberto ou cria um único projeto novo.
 */
async function handleWindowDrop(event: DragEvent): Promise<void> {
  event.preventDefault();
  globalDragCounter.value = 0;

  const droppedFiles = Array.from(event.dataTransfer?.files ?? []);
  if (droppedFiles.length === 0) {
    return;
  }

  const mappedFiles = droppedFiles.map((droppedFile) => ({
    fileName: droppedFile.name,
    sourcePath: window.extractApi ? window.extractApi.getPathForFile(droppedFile) : droppedFile.name,
  }));

  // Se houver um projeto aberto em foco, anexa os arquivos dentro dele em vez de criar outro projeto
  if (workspaceStore.activeView === 'table' && workspaceStore.activeDocument) {
    await workspaceStore.addFilesToActiveProject(mappedFiles);
    return;
  }

  // Na tela inicial (ou sem projeto ativo), cria um único projeto com todos os arquivos soltos
  await workspaceStore.ingestFiles(mappedFiles);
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
          <span class="app-title">Rowbot</span>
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
            @contextmenu="openProjectContextMenu(doc.summary.id, $event)"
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
            <input
              v-if="renamingProjectId === doc.summary.id"
              v-model="renamingProjectDraft"
              type="text"
              class="project-tab-rename-input"
              aria-label="Novo nome do projeto"
              @click.stop
              @keydown.enter.stop="commitProjectRename(doc.summary.id)"
              @keydown.escape.stop="cancelProjectRename()"
              @blur="commitProjectRename(doc.summary.id)"
            />
            <span v-else class="project-tab-name" :title="doc.summary.fileName">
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
            v-if="workspaceStore.activeDocument && workspaceStore.activeView === 'table'"
            type="button"
            class="activity-btn"
            title="Tela Inicial (Projetos e Recentes)"
            aria-label="Tela Inicial"
            @click="workspaceStore.showWelcomeView()"
          >
            <Home :size="20" :stroke-width="1.65" />
          </button>

          <button
            v-if="workspaceStore.activeDocument && workspaceStore.activeView === 'table'"
            type="button"
            class="activity-btn"
            :class="{
              'is-active':
                workspaceStore.sidebarVisible && activeSidebarPanel === 'explorer',
            }"
            title="Estrutura de Tabelas do Projeto Ativo"
            aria-label="Estrutura do Projeto"
            @click="selectLeftSidebarPanel('explorer')"
          >
            <Layers :size="20" :stroke-width="1.65" />
          </button>

          <button
            v-if="workspaceStore.activeDocument && workspaceStore.activeView === 'table'"
            type="button"
            class="activity-btn"
            :class="{
              'is-active':
                workspaceStore.sidebarVisible && activeSidebarPanel === 'conversations',
            }"
            title="Conversas do Projeto"
            aria-label="Conversas do Projeto"
            @click="selectLeftSidebarPanel('conversations')"
          >
            <MessageSquare :size="19" :stroke-width="1.65" />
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
        </div>
      </nav>

      <!-- Barra lateral estritamente vinculada ao projeto ativo (oculta na tela inicial de projetos) -->
      <template
        v-if="
          workspaceStore.sidebarVisible &&
          workspaceStore.activeView === 'table' &&
          workspaceStore.activeDocument
        "
      >
        <ExplorerSidebar v-if="activeSidebarPanel === 'explorer'" />
        <ConversationsSidebar v-else />
      </template>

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
        <span class="status-item mono-data">Dados: AppData\Rowbot</span>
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
          v-if="autoUpdateStatus.state === 'downloaded'"
          type="button"
          class="status-btn"
          title="Reiniciar o Rowbot e aplicar a atualização baixada"
          @click="handleInstallAutoUpdate"
        >
          Atualizar para v{{ autoUpdateStatus.version }}
        </button>
        <span
          v-else-if="autoUpdateStatus.state === 'downloading'"
          class="status-item"
        >
          Baixando atualização ({{ autoUpdateStatus.progressPercent ?? 0 }}%)...
        </span>
        <span class="status-item">v{{ packageInfo.version }}</span>
      </div>
    </footer>

    <!-- Overlay global de drag-and-drop sobre a janela -->
    <div v-if="globalDragCounter > 0" class="global-drop-overlay" aria-live="polite">
      <div class="global-drop-box">
        <Upload :size="28" :stroke-width="1.75" />
        <strong v-if="workspaceStore.activeView === 'table' && workspaceStore.activeDocument">
          Solte os arquivos para adicionar ao projeto "{{ workspaceStore.activeDocument.summary.fileName }}"
        </strong>
        <strong v-else>
          Solte o(s) arquivo(s) PDF, Excel ou CSV para abrir um novo projeto
        </strong>
        <span v-if="workspaceStore.activeView === 'table' && workspaceStore.activeDocument">
          Os arquivos serão anexados a este projeto e salvos em ~/.extract/projects.
        </span>
        <span v-else>
          Uma cópia será salva em ~/.extract/projects para conferência e reprocessamento.
        </span>
      </div>
    </div>

    <!-- Menu de contexto (botão direito) das abas de projeto -->
    <div
      v-if="projectContextMenu"
      class="context-menu-popover"
      :style="{ left: `${projectContextMenu.x}px`, top: `${projectContextMenu.y}px` }"
      role="menu"
      @click.stop
    >
      <button
        type="button"
        class="context-menu-item"
        role="menuitem"
        @click="startProjectRename(projectContextMenu.docId)"
      >
        Renomear projeto...
      </button>
      <button
        type="button"
        class="context-menu-item"
        role="menuitem"
        @click="
          workspaceStore.closeProjectTab(projectContextMenu.docId);
          closeProjectContextMenu();
        "
      >
        Fechar projeto
      </button>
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
  width: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
}

.activity-btn {
  position: relative;
  width: 100%;
  height: 44px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: none;
  background: transparent;
  color: var(--text-muted);
  cursor: pointer;
}

.activity-btn:hover:not(:disabled) {
  color: var(--text-primary);
}

.activity-btn.is-active {
  color: var(--text-primary);
}

.activity-btn.is-active::before {
  content: '';
  position: absolute;
  left: 0;
  top: 6px;
  bottom: 6px;
  width: 2px;
  background-color: var(--accent-primary);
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

.project-tab-rename-input {
  width: 140px;
  height: 20px;
  padding: 0 4px;
  border-radius: 3px;
  border: 1px solid var(--accent-primary);
  background-color: var(--bg-editor);
  color: var(--text-primary);
  font-size: 12px;
  outline: none;
}

.context-menu-popover {
  position: fixed;
  z-index: 120;
  min-width: 170px;
  padding: 4px;
  border-radius: 6px;
  border: 1px solid var(--border-subtle);
  background-color: var(--bg-elevated, var(--bg-sidebar));
  box-shadow: var(--shadow-popover);
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.context-menu-item {
  width: 100%;
  text-align: left;
  padding: 6px 10px;
  border: none;
  border-radius: 4px;
  background: transparent;
  color: var(--text-primary);
  font-size: 12px;
  cursor: pointer;
}

.context-menu-item:hover {
  background-color: var(--accent-primary);
  color: var(--text-inverse, #ffffff);
}

.activity-conversations-anchor {
  position: relative;
}

.conversations-sheet {
  position: absolute;
  top: 0;
  left: calc(100% + 8px);
  width: 280px;
  max-width: 80vw;
  z-index: 90;
  border-radius: 6px;
  border: 1px solid var(--border-strong);
  background-color: var(--bg-editor);
  box-shadow: var(--shadow-popover);
  outline: none;
  overflow: hidden;
}

.conversations-sheet-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 8px 10px;
  border-bottom: 1px solid var(--border-subtle);
  font-size: 11.5px;
  font-weight: 600;
  color: var(--text-secondary);
}

.sheet-new-conv-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 3px 8px;
  border-radius: 4px;
  border: 1px solid var(--accent-border);
  background-color: var(--accent-subtle, transparent);
  color: var(--accent-text);
  font-size: 11px;
  font-weight: 500;
  cursor: pointer;
}

.sheet-new-conv-btn:hover {
  background-color: var(--accent-primary);
  color: #ffffff;
}

.conversations-sheet-list {
  list-style: none;
  margin: 0;
  padding: 6px;
  max-height: min(280px, 50vh);
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.conversations-sheet-row {
  display: flex;
  align-items: center;
  gap: 4px;
}

.conversations-sheet-item {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 6px 8px;
  border: 1px solid transparent;
  border-radius: 4px;
  background: transparent;
  color: var(--text-primary);
  font-size: 12px;
  text-align: left;
  cursor: pointer;
}

.conversations-sheet-item:hover {
  background-color: var(--bg-surface-hover);
}

.conversations-sheet-item.is-active {
  background-color: var(--bg-surface-hover);
  border-color: var(--accent-border);
  color: var(--accent-text);
  font-weight: 500;
}

.conv-item-title {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.conv-item-count {
  flex-shrink: 0;
  font-size: 10.5px;
  color: var(--text-muted);
}

.conv-delete-btn {
  flex-shrink: 0;
  width: 24px;
  height: 24px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: none;
  border-radius: 4px;
  background: transparent;
  color: var(--text-muted);
  cursor: pointer;
}

.conv-delete-btn:hover {
  color: var(--status-error-text);
  background-color: var(--status-error-bg);
}
</style>
