<script setup lang="ts">
import { onMounted, ref } from 'vue';
import packageInfo from '../../package.json';
import {
  AlertCircle,
  Bot,
  CheckCircle2,
  Download,
  FolderArchive,
  Home,
  Moon,
  Palette,
  PanelBottom,
  PanelLeft,
  Sun,
  Table2,
  Upload,
  X,
} from '@lucide/vue';
import { useAgentChatStore } from '../features/agent-chat/store/use-agent-chat-store';
import AgentChatPanel from '../features/agent-chat/ui/AgentChatPanel.vue';
import { useWorkspaceStore } from '../features/table-workspace/store/use-workspace-store';
import ExplorerSidebar from '../features/table-workspace/ui/ExplorerSidebar.vue';
import TableReviewView from '../features/table-workspace/ui/TableReviewView.vue';
import { useThemeStore } from '../features/theme-and-branding/store/use-theme-store';
import ExtractLogo from '../features/theme-and-branding/ui/ExtractLogo.vue';
import LogoGalleryPanel from '../features/theme-and-branding/ui/LogoGalleryPanel.vue';
import WelcomeView from '../features/welcome/ui/WelcomeView.vue';
import { useExportStore } from '../features/xls-export/store/use-export-store';
import ExportDrawer from '../features/xls-export/ui/ExportDrawer.vue';

const workspaceStore = useWorkspaceStore();
const themeStore = useThemeStore();
const exportStore = useExportStore();
const chatStore = useAgentChatStore();

const globalDragCounter = ref<number>(0);

/**
 * Carrega os registros recentes persistidos em ~/.extract/ ao montar a aplicação.
 */
onMounted(async () => {
  // Inicializa a lista de extrações recentes para Welcome e Sidebar
  await workspaceStore.loadRecentEntries();
});

/**
 * Incrementa o contador de drag global para exibir o overlay de soltura de PDF sobre toda a janela.
 */
function handleWindowDragEnter(event: DragEvent): void {
  // Ativa o overlay apenas quando o arraste contém arquivos
  if (event.dataTransfer?.types.includes('Files')) {
    globalDragCounter.value += 1;
  }
}

/**
 * Mantém o evento dragover ativo para permitir soltura de PDFs em qualquer área do workbench.
 */
function handleWindowDragOver(event: DragEvent): void {
  // Previne o navegador de abrir o PDF na aba
  if (event.dataTransfer?.types.includes('Files')) {
    event.preventDefault();
  }
}

/**
 * Decrementa o contador de drag global ao sair de elementos filhos da janela.
 */
function handleWindowDragLeave(): void {
  // Garante que o contador nunca fique negativo
  globalDragCounter.value = Math.max(0, globalDragCounter.value - 1);
}

/**
 * Recebe um PDF solto sobre qualquer ponto da janela e inicia a extração imediatamente.
 */
async function handleWindowDrop(event: DragEvent): Promise<void> {
  // Reseta o overlay global e previne abertura nativa do arquivo
  event.preventDefault();
  globalDragCounter.value = 0;

  // Extrai o primeiro arquivo solto, resolve caminho nativo no Electron e dispara a ingestão no cache ~/.extract/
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
 * Abre o drawer de exportação XLS/XLSX quando existir uma tabela ativa no editor.
 */
function handleOpenExportFromShell(): void {
  // Abre a configuração de exportação para a tabela atual
  if (workspaceStore.activeTable) {
    exportStore.openDrawerForTable(workspaceStore.activeTable);
  }
}

/**
 * Retorna o nome legível da paleta monocromática atualmente aplicada à logo.
 */
function getActivePaletteLabel(): string {
  // Busca o metadado da paleta selecionada na store de tema
  const found = themeStore.paletteOptions.find((opt) => opt.id === themeStore.accentPalette);
  return found?.label ?? themeStore.accentPalette;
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
    <!-- Barra superior estilo VS Code Title Bar -->
    <header class="title-bar">
      <div class="title-left">
        <button
          type="button"
          class="brand-home-btn"
          title="Voltar para a tela inicial"
          @click="workspaceStore.showWelcomeView()"
        >
          <ExtractLogo
            :palette="themeStore.accentPalette"
            :theme="themeStore.themeMode"
            :size="20"
          />
          <span class="app-title">Extract</span>
        </button>

        <span v-if="workspaceStore.activeDocument" class="active-doc-crumb">
          / {{ workspaceStore.activeDocument.summary.fileName }}
        </span>
      </div>

      <div class="title-actions">
        <button
          type="button"
          class="title-pill-btn"
          @click="themeStore.setLogoGalleryOpen(true)"
        >
          <Palette :size="13" :stroke-width="1.75" />
          <span>Logo: {{ getActivePaletteLabel() }}</span>
        </button>

        <button
          type="button"
          class="title-pill-btn"
          :aria-label="
            themeStore.themeMode === 'dark' ? 'Alternar para tema claro' : 'Alternar para tema escuro'
          "
          @click="themeStore.toggleThemeMode()"
        >
          <Sun v-if="themeStore.themeMode === 'dark'" :size="13" :stroke-width="1.75" />
          <Moon v-else :size="13" :stroke-width="1.75" />
          <span>{{ themeStore.themeMode === 'dark' ? 'Tema Claro' : 'Tema Escuro' }}</span>
        </button>

        <button
          type="button"
          class="title-icon-btn"
          :class="{ 'is-active': workspaceStore.sidebarVisible }"
          title="Alternar barra lateral"
          aria-label="Alternar barra lateral"
          @click="workspaceStore.toggleSidebar()"
        >
          <PanelLeft :size="15" :stroke-width="1.75" />
        </button>

        <button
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

    <!-- Área central do workbench: Activity Bar + Sidebar + Editor & Chat Inferior -->
    <div class="workbench-body">
      <nav class="activity-bar" aria-label="Navegação principal do workbench">
        <div class="activity-group">
          <button
            type="button"
            class="activity-btn"
            :class="{ 'is-active': workspaceStore.activeView === 'welcome' }"
            title="Tela Inicial (Welcome)"
            aria-label="Tela Inicial"
            @click="workspaceStore.showWelcomeView()"
          >
            <Home :size="19" :stroke-width="1.75" />
          </button>

          <button
            type="button"
            class="activity-btn"
            :class="{ 'is-active': workspaceStore.sidebarVisible }"
            title="Explorador de Cache e Tabelas"
            aria-label="Explorador de Cache"
            @click="workspaceStore.toggleSidebar()"
          >
            <FolderArchive :size="19" :stroke-width="1.75" />
          </button>

          <button
            type="button"
            class="activity-btn"
            :class="{ 'is-active': workspaceStore.activeView === 'table' }"
            :disabled="!workspaceStore.activeDocument"
            title="Grade de Tabelas Extraídas"
            aria-label="Grade de Tabelas"
            @click="
              workspaceStore.activeTable && workspaceStore.selectTable(workspaceStore.activeTable.id)
            "
          >
            <Table2 :size="19" :stroke-width="1.75" />
          </button>

          <button
            type="button"
            class="activity-btn"
            :disabled="!workspaceStore.activeTable"
            title="Exportar Planilha (.xlsx)"
            aria-label="Exportar Planilha"
            @click="handleOpenExportFromShell"
          >
            <Download :size="19" :stroke-width="1.75" />
          </button>
        </div>

        <div class="activity-group">
          <button
            type="button"
            class="activity-btn"
            title="Comparar opções de logo"
            aria-label="Comparar opções de logo"
            @click="themeStore.setLogoGalleryOpen(true)"
          >
            <Palette :size="18" :stroke-width="1.75" />
          </button>
        </div>
      </nav>

      <!-- Barra lateral Explorer -->
      <ExplorerSidebar v-if="workspaceStore.sidebarVisible" />

      <!-- Coluna principal: Abas de Editor + Conteúdo + Painel Inferior de Chat -->
      <main class="editor-column">
        <div class="editor-tabs" role="tablist" aria-label="Abas abertas no editor">
          <button
            type="button"
            role="tab"
            class="editor-tab"
            :aria-selected="workspaceStore.activeView === 'welcome'"
            :class="{ 'is-active': workspaceStore.activeView === 'welcome' }"
            @click="workspaceStore.showWelcomeView()"
          >
            <Home :size="13" :stroke-width="1.75" />
            <span>Início</span>
          </button>

          <button
            v-if="workspaceStore.activeDocument"
            type="button"
            role="tab"
            class="editor-tab"
            :aria-selected="workspaceStore.activeView === 'table'"
            :class="{ 'is-active': workspaceStore.activeView === 'table' }"
            @click="
              workspaceStore.activeTable && workspaceStore.selectTable(workspaceStore.activeTable.id)
            "
          >
            <Table2 :size="13" :stroke-width="1.75" />
            <span>{{ workspaceStore.activeDocument.summary.fileName }}</span>
          </button>
        </div>

        <!-- Faixa discreta de status operacional -->
        <div v-if="workspaceStore.statusBanner" class="status-notice" role="status">
          <span>{{ workspaceStore.statusBanner }}</span>
          <button
            type="button"
            class="notice-close"
            aria-label="Dispensar aviso"
            @click="workspaceStore.statusBanner = null"
          >
            <X :size="13" :stroke-width="1.75" />
          </button>
        </div>

        <!-- Área principal: Welcome ou Revisão Tabular -->
        <WelcomeView v-if="workspaceStore.activeView === 'welcome'" />
        <TableReviewView v-else />

        <!-- Painel inferior fixo do chat Antigravity (agy) -->
        <AgentChatPanel />
      </main>
    </div>

    <!-- Barra de status inferior estilo VS Code -->
    <footer class="status-bar tabular-nums">
      <div class="status-left">
        <span class="status-item mono-data">Cache: ~/.extract</span>
        <span v-if="workspaceStore.activeTable" class="status-item">
          {{ workspaceStore.activeTable.rows.length }} linhas ·
          {{ workspaceStore.activeTable.columns.length }} colunas
        </span>
        <span
          v-if="workspaceStore.activeTable && workspaceStore.activeTable.issues.length > 0"
          class="status-item"
        >
          <AlertCircle :size="12" :stroke-width="2" />
          {{ workspaceStore.activeTable.issues.length }} inconsistência(s)
        </span>
        <span
          v-else-if="workspaceStore.activeTable"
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
        <strong>Solte o arquivo PDF para extrair tabelas</strong>
        <span>Uma cópia será salva em ~/.extract/cache para conferência e reprocessamento.</span>
      </div>
    </div>

    <!-- Drawers de Exportação e Galeria da Logo -->
    <ExportDrawer />
    <LogoGalleryPanel />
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
  height: 38px;
  padding: 0 12px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  background-color: var(--bg-shell);
  border-bottom: 1px solid var(--border-subtle);
  flex-shrink: 0;
}

.title-left,
.title-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.brand-home-btn {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 3px 6px;
  border: 1px solid transparent;
  border-radius: 5px;
  background: transparent;
  color: var(--text-primary);
}

.brand-home-btn:hover {
  background-color: var(--bg-surface);
}

.app-title {
  font-size: 13px;
  font-weight: 600;
  letter-spacing: -0.01em;
}

.active-doc-crumb {
  font-size: 12px;
  color: var(--text-secondary);
}

.title-pill-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 9px;
  border-radius: 5px;
  border: 1px solid var(--border-subtle);
  background-color: var(--bg-sidebar);
  color: var(--text-secondary);
  font-size: 11.5px;
}

.title-pill-btn:hover {
  background-color: var(--bg-surface-hover);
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
}

.title-icon-btn:hover,
.title-icon-btn.is-active {
  background-color: var(--bg-surface);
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
  background-color: var(--bg-surface);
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

.editor-tabs {
  height: 35px;
  display: flex;
  align-items: stretch;
  background-color: var(--bg-shell);
  border-bottom: 1px solid var(--border-subtle);
  flex-shrink: 0;
}

.editor-tab {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 0 14px;
  border: none;
  border-right: 1px solid var(--border-subtle);
  background-color: var(--bg-sidebar);
  color: var(--text-secondary);
  font-size: 12px;
}

.editor-tab:hover {
  color: var(--text-primary);
}

.editor-tab.is-active {
  background-color: var(--bg-editor);
  color: var(--text-primary);
  font-weight: 500;
  box-shadow: inset 0 1px 0 var(--accent-primary);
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
