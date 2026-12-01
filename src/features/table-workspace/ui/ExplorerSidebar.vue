<script setup lang="ts">
import { ref } from 'vue';
import {
  AlertCircle,
  CheckCircle2,
  FilePlus2,
  FileText,
  FolderOpen,
  Layers,
  Table2,
  X,
} from '@lucide/vue';
import { useWorkspaceStore } from '../store/use-workspace-store';

const workspaceStore = useWorkspaceStore();
const addPdfInputRef = ref<HTMLInputElement | null>(null);

/**
 * Traduz o identificador do perfil heurístico de extração para rótulo legível em português.
 */
function formatHeuristicProfileLabel(
  profile: 'standard' | 'dense-columns' | 'loose-alignment',
): string {
  // Mapeia cada perfil interno para sua descrição exibida na barra lateral
  switch (profile) {
    case 'dense-columns':
      return 'Colunas Densas';
    case 'loose-alignment':
      return 'Alinhamento Flexível';
    default:
      return 'Padrão';
  }
}

/**
 * Seleciona ou reabre uma tabela do projeto ativo na barra de abas de nível 2.
 */
function handleSelectTable(tableId: string): void {
  // Abre a aba se estiver fechada e coloca a tabela em foco
  workspaceStore.selectTable(tableId);
}

/**
 * Verifica se a aba de uma tabela está atualmente aberta na barra de abas do projeto ativo.
 */
function isTableTabOpen(tableId: string): boolean {
  // Consulta a lista computada de abas abertas para sinalização sutil na sidebar
  return workspaceStore.openTablesForActiveDoc.some((tbl) => tbl.id === tableId);
}

/**
 * Abre o seletor nativo (ou input web) para anexar mais um arquivo PDF dentro do projeto ativo.
 */
async function handleAddPdfToProject(): Promise<void> {
  // No Electron utiliza diálogo nativo de seleção de arquivo PDF
  if (window.extractApi) {
    const pickedPath = await window.extractApi.pickPdfFile();
    if (!pickedPath) {
      return;
    }
    const baseName = pickedPath.split(/[\\/]/).pop() ?? pickedPath;
    await workspaceStore.addPdfToActiveProject(baseName, pickedPath);
    return;
  }

  // No preview web aciona o input oculto de arquivo PDF
  addPdfInputRef.value?.click();
}

/**
 * Processa o arquivo escolhido no input web para anexá-lo ao projeto multi-PDF ativo.
 */
async function handleHiddenPdfInputChange(event: Event): Promise<void> {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  if (!file) {
    return;
  }
  await workspaceStore.addPdfToActiveProject(file.name, file.name);
  input.value = '';
}
</script>

<template>
  <aside
    v-if="workspaceStore.activeDocument"
    class="explorer-sidebar"
    aria-label="Estrutura do projeto ativo"
  >
    <!-- Cabeçalho exclusivo do projeto atualmente em foco -->
    <div class="sidebar-header">
      <div class="project-identity">
        <span class="sidebar-title" :title="workspaceStore.activeDocument.summary.fileName">
          {{ workspaceStore.activeDocument.summary.fileName }}
        </span>
        <span
          class="sidebar-path mono-data"
          :title="workspaceStore.activeDocument.summary.cacheDirectoryPath"
        >
          {{ workspaceStore.activeDocument.summary.cacheDirectoryPath }}
        </span>
      </div>
      <button
        type="button"
        class="sidebar-close-project"
        title="Fechar este projeto"
        aria-label="Fechar projeto ativo"
        @click="workspaceStore.closeProjectTab(workspaceStore.activeDocument.summary.id)"
      >
        <X :size="14" :stroke-width="1.75" />
      </button>
    </div>

    <div class="sidebar-scroll">
      <!-- Arquivos PDF vinculados a este projeto multi-arquivo -->
      <section class="sidebar-section">
        <div class="sidebar-section-header">
          <h2 class="sidebar-section-heading">
            <FileText :size="13" :stroke-width="1.75" />
            <span>Arquivos PDF ({{ workspaceStore.activeProjectFiles.length }})</span>
          </h2>
          <button
            type="button"
            class="add-pdf-link"
            title="Adicionar outro arquivo PDF a este projeto"
            @click="handleAddPdfToProject"
          >
            <FilePlus2 :size="12" :stroke-width="1.8" />
            <span>Adicionar</span>
          </button>
        </div>

        <input
          ref="addPdfInputRef"
          type="file"
          accept=".pdf,.xlsx,.xls,.csv,application/pdf,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
          class="hidden-file-input"
          @change="handleHiddenPdfInputChange"
        />

        <ul class="sidebar-list">
          <li v-for="fileItem in workspaceStore.activeProjectFiles" :key="fileItem.summary.fileId">
            <button
              type="button"
              class="sidebar-item"
              :class="{
                'is-active':
                  workspaceStore.activeTable &&
                  fileItem.tableIds.includes(workspaceStore.activeTable.id),
              }"
              @click="workspaceStore.focusProjectFile(fileItem.summary.fileId)"
            >
              <span
                class="status-dot"
                :class="fileItem.summary.totalIssues > 0 ? 'dot-error' : 'dot-ok'"
              />
              <FileText :size="13" :stroke-width="1.75" class="item-icon" />
              <div class="table-item-text">
                <span class="item-label" :title="fileItem.summary.fileName">
                  {{ fileItem.summary.fileName }}
                </span>
                <span class="item-sublabel tabular-nums">
                  {{ fileItem.tableIds.length }} tabela(s)
                </span>
              </div>
            </button>
          </li>
        </ul>
      </section>

      <!-- Nível 2: Tabelas pertencentes exclusivamente ao projeto ativo -->
      <section class="sidebar-section">
        <div class="sidebar-section-header">
          <h2 class="sidebar-section-heading">
            <Layers :size="13" :stroke-width="1.75" />
            <span>Tabelas ({{ workspaceStore.activeDocument.tables.length }})</span>
          </h2>
          <button
            v-if="
              workspaceStore.openTablesForActiveDoc.length <
              workspaceStore.activeDocument.tables.length
            "
            type="button"
            class="reopen-link"
            @click="workspaceStore.reopenAllTableTabs()"
          >
            Reabrir todas
          </button>
        </div>

        <ul class="sidebar-list">
          <li v-for="table in workspaceStore.activeDocument.tables" :key="table.id">
            <button
              type="button"
              class="sidebar-item"
              :class="{
                'is-active':
                  workspaceStore.activeView === 'table' &&
                  workspaceStore.activeTable?.id === table.id,
                'is-closed-tab': !isTableTabOpen(table.id),
              }"
              @click="handleSelectTable(table.id)"
            >
              <span
                class="status-dot"
                :class="table.issues.length > 0 ? 'dot-error' : 'dot-ok'"
                :title="
                  table.issues.length > 0
                    ? `${table.issues.length} inconsistência(s)`
                    : 'Tabela sem inconsistências'
                "
              />
              <Table2 :size="14" :stroke-width="1.75" class="item-icon" />
              <div class="table-item-text">
                <span class="item-label" :title="table.name">{{ table.name }}</span>
                <span class="item-sublabel tabular-nums">
                  p.{{ table.pageRange.start }}–{{ table.pageRange.end }} · {{ table.rows.length }} linhas
                </span>
              </div>
              <span
                v-if="table.issues.length > 0"
                class="item-badge item-badge-error tabular-nums"
              >
                {{ table.issues.length }}
              </span>
              <CheckCircle2
                v-else
                :size="13"
                :stroke-width="2"
                class="item-ok-icon"
                title="Sem inconsistências"
              />
            </button>
          </li>
        </ul>
      </section>

      <!-- Diagnósticos das heurísticas multi-página aplicadas a este PDF -->
      <section class="sidebar-section">
        <h2 class="sidebar-section-heading">
          <AlertCircle :size="13" :stroke-width="1.75" />
          <span>Diagnóstico do PDF</span>
        </h2>

        <dl class="diagnostics-list tabular-nums">
          <div class="diag-row">
            <dt>Páginas lidas</dt>
            <dd>{{ workspaceStore.activeDocument.diagnostics.totalPages }}</dd>
          </div>
          <div class="diag-row">
            <dt>Cabeçalhos repetidos removidos</dt>
            <dd>{{ workspaceStore.activeDocument.diagnostics.repeatedHeadersRemoved }}</dd>
          </div>
          <div class="diag-row">
            <dt>Textos externos ignorados</dt>
            <dd>{{ workspaceStore.activeDocument.diagnostics.discardedTextBlocks }}</dd>
          </div>
          <div class="diag-row">
            <dt>Perfil heurístico</dt>
            <dd>{{ formatHeuristicProfileLabel(workspaceStore.activeDocument.diagnostics.heuristicProfile) }}</dd>
          </div>
        </dl>
      </section>

      <!-- Ação discreta para abrir outros projetos na tela inicial -->
      <section class="sidebar-footer-section">
        <button
          type="button"
          class="switch-project-btn"
          @click="workspaceStore.showWelcomeView()"
        >
          <FolderOpen :size="13" :stroke-width="1.75" />
          <span>Abrir ou criar projeto...</span>
        </button>
      </section>
    </div>
  </aside>
</template>

<style scoped>
.explorer-sidebar {
  width: 256px;
  min-width: 220px;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  background-color: var(--bg-sidebar);
  border-right: 1px solid var(--border-subtle);
  overflow: hidden;
}

.sidebar-header {
  padding: 10px 12px;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
  border-bottom: 1px solid var(--border-subtle);
}

.project-identity {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.sidebar-title {
  font-size: 12.5px;
  font-weight: 600;
  color: var(--text-primary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.sidebar-path {
  font-size: 10.5px;
  color: var(--text-muted);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.sidebar-close-project {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  border-radius: 4px;
  border: none;
  background: transparent;
  color: var(--text-muted);
  flex-shrink: 0;
}

.sidebar-close-project:hover {
  background-color: var(--bg-surface-hover);
  color: var(--text-primary);
}

.sidebar-scroll {
  flex: 1;
  overflow-y: auto;
  padding: 12px 0;
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.sidebar-section {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.sidebar-section-header {
  padding: 0 14px 4px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.sidebar-section-header .sidebar-section-heading {
  padding: 0;
}

.sidebar-section-heading {
  margin: 0;
  padding: 0 14px 4px;
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 11.5px;
  font-weight: 600;
  color: var(--text-secondary);
}

.reopen-link {
  border: none;
  background: transparent;
  padding: 0;
  font-size: 11px;
  color: var(--accent-text);
}

.reopen-link:hover {
  text-decoration: underline;
}

.add-pdf-link {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  border: 1px solid var(--border-subtle);
  border-radius: 4px;
  background-color: var(--bg-editor);
  padding: 2px 7px;
  font-size: 11px;
  font-weight: 500;
  color: var(--accent-text);
  transition: background-color 120ms ease, border-color 120ms ease;
}

.add-pdf-link:hover {
  background-color: var(--bg-surface-hover);
  border-color: var(--accent-primary);
}

.hidden-file-input {
  display: none;
}

.sidebar-list {
  list-style: none;
  margin: 0;
  padding: 0;
}

.sidebar-item {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 6px 14px;
  border: none;
  background: transparent;
  color: var(--text-secondary);
  text-align: left;
  transition: background-color 120ms ease, color 120ms ease;
}

.sidebar-item:hover {
  background-color: var(--bg-surface-hover);
  color: var(--text-primary);
}

.sidebar-item.is-active {
  background-color: var(--accent-soft);
  color: var(--text-primary);
}

.sidebar-item.is-closed-tab {
  opacity: 0.72;
}

.status-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  flex-shrink: 0;
}

.status-dot.dot-ok {
  background-color: var(--status-success-text);
}

.status-dot.dot-error {
  background-color: var(--status-error-text);
}

.item-icon {
  flex-shrink: 0;
  color: var(--text-muted);
}

.sidebar-item.is-active .item-icon {
  color: var(--accent-text);
}

.table-item-text {
  min-width: 0;
  flex: 1;
  display: flex;
  flex-direction: column;
}

.item-label {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 12.5px;
}

.item-sublabel {
  font-size: 11px;
  color: var(--text-muted);
}

.item-badge {
  padding: 1px 6px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 600;
  flex-shrink: 0;
}

.item-badge-error {
  color: var(--status-error-text);
  background-color: var(--status-error-bg);
  border: 1px solid var(--status-error-border);
}

.item-ok-icon {
  color: var(--status-success-text);
  flex-shrink: 0;
}

.diagnostics-list {
  margin: 0;
  padding: 4px 14px 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.diag-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 11.5px;
}

.diag-row dt {
  color: var(--text-muted);
}

.diag-row dd {
  margin: 0;
  color: var(--text-primary);
  font-weight: 500;
}

.sidebar-footer-section {
  margin-top: auto;
  padding: 10px 14px 4px;
  border-top: 1px solid var(--border-subtle);
}

.switch-project-btn {
  width: 100%;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 6px 10px;
  border-radius: 5px;
  border: 1px solid var(--border-subtle);
  background-color: var(--bg-editor);
  color: var(--text-secondary);
  font-size: 12px;
}

.switch-project-btn:hover {
  background-color: var(--bg-surface-hover);
  color: var(--text-primary);
}
</style>
