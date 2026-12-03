<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref } from 'vue';
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  FilePlus2,
  FileText,
  FolderTree,
  Table2,
  X,
} from '@lucide/vue';
import type { IAttachedProjectFile } from '../../cache-storage/domain/cache-entry.interface';
import type {
  IExtractedTable,
  IExtractionDiagnostics,
} from '../../pdf-extraction/domain/extracted-table.interface';
import { useWorkspaceStore } from '../store/use-workspace-store';

const workspaceStore = useWorkspaceStore();
const addPdfInputRef = ref<HTMLInputElement | null>(null);
const collapsedFileIds = ref<Set<string>>(new Set());
const sidebarContextMenu = ref<
  | { kind: 'file'; fileId: string; currentName: string; x: number; y: number }
  | { kind: 'table'; tableId: string; currentName: string; x: number; y: number }
  | null
>(null);
const renamingFileId = ref<string | null>(null);
const renamingFileDraft = ref<string>('');
const renamingTableId = ref<string | null>(null);
const renamingTableDraft = ref<string>('');

/**
 * Identifica o arquivo do projeto ao qual a tabela atualmente em foco pertence.
 */
const activeFileEntry = computed<IAttachedProjectFile | null>(() => {
  const files = workspaceStore.activeProjectFiles;
  if (files.length === 0) {
    return null;
  }

  // Quando há uma tabela ativa, prioriza o arquivo dono dessa tabela
  const focusedTableId = workspaceStore.activeTable?.id;
  if (focusedTableId) {
    const ownerFile = files.find((file) => file.tableIds.includes(focusedTableId));
    if (ownerFile) {
      return ownerFile;
    }
  }

  // Como fallback, retorna o primeiro arquivo do projeto
  return files[0] ?? null;
});

/**
 * Retorna os diagnósticos referentes ao arquivo atualmente em foco na grade.
 */
const activeFileDiagnostics = computed<IExtractionDiagnostics | null>(() => {
  if (activeFileEntry.value) {
    return activeFileEntry.value.diagnostics;
  }
  return workspaceStore.activeDocument?.diagnostics ?? null;
});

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
 * Verifica se o nó de um arquivo está expandido na árvore da barra lateral.
 */
function isFileExpanded(fileId: string): boolean {
  // Todos os arquivos iniciam expandidos por padrão, salvo quando recolhidos manualmente
  return !collapsedFileIds.value.has(fileId);
}

/**
 * Alterna o estado expandido ou recolhido de um arquivo na árvore de navegação.
 */
function toggleFileExpanded(fileId: string): void {
  const nextSet = new Set(collapsedFileIds.value);
  // Remove do conjunto para expandir ou adiciona para recolher
  if (nextSet.has(fileId)) {
    nextSet.delete(fileId);
  } else {
    nextSet.add(fileId);
  }
  collapsedFileIds.value = nextSet;
}

/**
 * Retorna as tabelas extraídas pertencentes a um arquivo específico do projeto.
 */
function getTablesForFile(fileItem: IAttachedProjectFile): IExtractedTable[] {
  const doc = workspaceStore.activeDocument;
  if (!doc) {
    return [];
  }

  // Resolve cada ID vinculado preservando a ordem declarada no arquivo
  return fileItem.tableIds
    .map((tableId) => doc.tables.find((table) => table.id === tableId))
    .filter((table): table is IExtractedTable => Boolean(table));
}

/**
 * Verifica se o arquivo contém a tabela atualmente ativa no editor.
 */
function isFileActive(fileItem: IAttachedProjectFile): boolean {
  const activeTableId = workspaceStore.activeTable?.id;
  if (!activeTableId) {
    return false;
  }
  return fileItem.tableIds.includes(activeTableId);
}

/**
 * Remove o prefixo redundante do nome do arquivo quando a tabela é exibida dentro dele na árvore.
 */
function formatNestedTableName(tableName: string, fileName: string): string {
  const baseName = fileName.replace(/\.(pdf|xlsx|xls|csv)$/i, '');
  const redundantPrefix = `${baseName} · `;
  // Mantém apenas o nome da tabela dentro da árvore, preservando o nome completo nas abas
  if (tableName.startsWith(redundantPrefix)) {
    return tableName.slice(redundantPrefix.length);
  }
  return tableName;
}

/**
 * Formata o intervalo de páginas de uma tabela de forma compacta.
 */
function formatPageRange(pageRange: { start: number; end: number }): string {
  // Exibe página única quando início e fim coincidem
  if (pageRange.start === pageRange.end) {
    return `p.${pageRange.start}`;
  }
  return `p.${pageRange.start}–${pageRange.end}`;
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
 * Abre o seletor nativo (ou input web) para anexar um ou mais arquivos dentro do projeto ativo.
 */
async function handleAddPdfToProject(): Promise<void> {
  // No Electron utiliza diálogo nativo com seleção múltipla
  if (window.extractApi) {
    const pickedPaths = await window.extractApi.pickFiles();
    if (pickedPaths.length === 0) {
      return;
    }
    const mapped = pickedPaths.map((pickedPath) => ({
      fileName: pickedPath.split(/[\\/]/).pop() ?? pickedPath,
      sourcePath: pickedPath,
    }));
    await workspaceStore.addFilesToActiveProject(mapped);
    return;
  }

  // No preview web aciona o input oculto com seleção múltipla
  addPdfInputRef.value?.click();
}

/**
 * Processa os arquivos escolhidos no input web para anexá-los ao projeto ativo.
 */
async function handleHiddenPdfInputChange(event: Event): Promise<void> {
  const input = event.target as HTMLInputElement;
  const files = Array.from(input.files ?? []);
  if (files.length === 0) {
    return;
  }
  const mapped = files.map((file) => ({
    fileName: file.name,
    sourcePath: window.extractApi ? window.extractApi.getPathForFile(file) : file.name,
  }));
  await workspaceStore.addFilesToActiveProject(mapped);
  input.value = '';
}

/**
 * Fecha o menu de contexto da barra lateral.
 */
function closeSidebarContextMenu(): void {
  sidebarContextMenu.value = null;
}

/**
 * Abre o menu de contexto ao clicar com o botão direito em um arquivo do projeto.
 */
function openFileContextMenu(fileItem: IAttachedProjectFile, event: MouseEvent): void {
  event.preventDefault();
  sidebarContextMenu.value = {
    kind: 'file',
    fileId: fileItem.summary.fileId,
    currentName: fileItem.summary.fileName,
    x: event.clientX,
    y: event.clientY,
  };
}

/**
 * Abre o menu de contexto ao clicar com o botão direito em uma tabela na árvore.
 */
function openTableContextMenu(table: IExtractedTable, event: MouseEvent): void {
  event.preventDefault();
  sidebarContextMenu.value = {
    kind: 'table',
    tableId: table.id,
    currentName: table.name,
    x: event.clientX,
    y: event.clientY,
  };
}

/**
 * Inicia a renomeação inline de um arquivo do projeto na barra lateral.
 */
async function startFileRename(fileId: string, currentName: string): Promise<void> {
  closeSidebarContextMenu();
  renamingFileId.value = fileId;
  renamingFileDraft.value = currentName;
  await nextTick();
  const input = document.querySelector<HTMLInputElement>('.tree-inline-rename-input');
  input?.focus();
  input?.select();
}

/**
 * Confirma a renomeação inline de um arquivo do projeto.
 */
async function commitFileRename(fileId: string): Promise<void> {
  if (renamingFileId.value !== fileId) {
    return;
  }
  const nextName = renamingFileDraft.value.trim();
  renamingFileId.value = null;
  renamingFileDraft.value = '';
  if (nextName) {
    await workspaceStore.renameProjectFile(fileId, nextName);
  }
}

/**
 * Inicia a renomeação inline de uma tabela na barra lateral.
 */
async function startSidebarTableRename(tableId: string, currentName: string): Promise<void> {
  closeSidebarContextMenu();
  renamingTableId.value = tableId;
  renamingTableDraft.value = currentName;
  await nextTick();
  const input = document.querySelector<HTMLInputElement>('.tree-inline-rename-input');
  input?.focus();
  input?.select();
}

/**
 * Confirma a renomeação inline de uma tabela na barra lateral.
 */
function commitSidebarTableRename(tableId: string): void {
  if (renamingTableId.value !== tableId) {
    return;
  }
  const nextName = renamingTableDraft.value.trim();
  renamingTableId.value = null;
  renamingTableDraft.value = '';
  if (nextName) {
    workspaceStore.renameTable(tableId, nextName);
  }
}

/**
 * Cancela qualquer edição inline em andamento na barra lateral.
 */
function cancelSidebarRename(): void {
  renamingFileId.value = null;
  renamingFileDraft.value = '';
  renamingTableId.value = null;
  renamingTableDraft.value = '';
}

onMounted(() => {
  window.addEventListener('click', closeSidebarContextMenu);
});

onUnmounted(() => {
  window.removeEventListener('click', closeSidebarContextMenu);
});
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
      <!-- Árvore hierárquica unificada: Arquivos do projeto e suas tabelas aninhadas -->
      <section class="sidebar-section">
        <div class="sidebar-section-header">
          <h2 class="sidebar-section-heading">
            <FolderTree :size="13" :stroke-width="1.75" />
            <span>Arquivos ({{ workspaceStore.activeProjectFiles.length }})</span>
          </h2>
          <button
            type="button"
            class="add-pdf-link"
            title="Adicionar outro arquivo a este projeto"
            @click="handleAddPdfToProject"
          >
            <FilePlus2 :size="12" :stroke-width="1.8" />
            <span>Adicionar</span>
          </button>
        </div>

        <input
          ref="addPdfInputRef"
          type="file"
          multiple
          accept=".pdf,.xlsx,.xls,.csv,application/pdf,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
          class="hidden-file-input"
          @change="handleHiddenPdfInputChange"
        />

        <ul class="tree-root" role="tree" aria-label="Arquivos e tabelas do projeto">
          <li
            v-for="fileItem in workspaceStore.activeProjectFiles"
            :key="fileItem.summary.fileId"
            class="tree-file-node"
            data-testid="tree-file-node"
            role="treeitem"
            :aria-expanded="isFileExpanded(fileItem.summary.fileId)"
          >
            <div v-if="renamingFileId === fileItem.summary.fileId" class="tree-file-row">
              <FileText :size="13" :stroke-width="1.75" class="item-icon" />
              <input
                v-model="renamingFileDraft"
                type="text"
                class="tree-inline-rename-input"
                aria-label="Novo nome do arquivo"
                @keydown.enter="commitFileRename(fileItem.summary.fileId)"
                @keydown.escape="cancelSidebarRename()"
                @blur="commitFileRename(fileItem.summary.fileId)"
              />
            </div>
            <button
              v-else
              type="button"
              class="tree-file-row"
              data-testid="tree-file-toggle"
              :class="{ 'is-active-file': isFileActive(fileItem) }"
              :aria-expanded="isFileExpanded(fileItem.summary.fileId)"
              @click="toggleFileExpanded(fileItem.summary.fileId)"
              @contextmenu="openFileContextMenu(fileItem, $event)"
            >
              <ChevronDown
                v-if="isFileExpanded(fileItem.summary.fileId)"
                :size="13"
                :stroke-width="2"
                class="tree-chevron"
              />
              <ChevronRight
                v-else
                :size="13"
                :stroke-width="2"
                class="tree-chevron"
              />
              <FileText :size="13" :stroke-width="1.75" class="item-icon" />
              <span class="tree-file-name" :title="fileItem.summary.fileName">
                {{ fileItem.summary.fileName }}
              </span>
              <span
                class="tree-file-count tabular-nums"
                :title="`${getTablesForFile(fileItem).length} tabela(s)`"
              >
                {{ getTablesForFile(fileItem).length }}
              </span>
            </button>

            <ul
              v-show="isFileExpanded(fileItem.summary.fileId)"
              class="tree-children"
              role="group"
            >
              <li
                v-for="table in getTablesForFile(fileItem)"
                :key="table.id"
                data-testid="tree-table-node"
                role="treeitem"
                :aria-selected="
                  workspaceStore.activeView === 'table' &&
                  workspaceStore.activeTable?.id === table.id
                "
              >
                <div v-if="renamingTableId === table.id" class="sidebar-item tree-table-item">
                  <Table2 :size="13" :stroke-width="1.75" class="item-icon" />
                  <input
                    v-model="renamingTableDraft"
                    type="text"
                    class="tree-inline-rename-input"
                    aria-label="Novo nome da tabela"
                    @keydown.enter="commitSidebarTableRename(table.id)"
                    @keydown.escape="cancelSidebarRename()"
                    @blur="commitSidebarTableRename(table.id)"
                  />
                </div>
                <button
                  v-else
                  type="button"
                  class="sidebar-item tree-table-item"
                  :class="{
                    'is-active':
                      workspaceStore.activeView === 'table' &&
                      workspaceStore.activeTable?.id === table.id,
                    'is-closed-tab': !isTableTabOpen(table.id),
                  }"
                  @click="handleSelectTable(table.id)"
                  @contextmenu="openTableContextMenu(table, $event)"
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
                  <Table2 :size="13" :stroke-width="1.75" class="item-icon" />
                  <div class="table-item-text">
                    <span class="item-label" :title="table.name">
                      {{ formatNestedTableName(table.name, fileItem.summary.fileName) }}
                    </span>
                    <span class="item-sublabel tabular-nums">
                      {{ formatPageRange(table.pageRange) }} · {{ table.rows.length }} linhas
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

              <li v-if="getTablesForFile(fileItem).length === 0" class="tree-empty-item">
                Nenhuma tabela extraída
              </li>
            </ul>
          </li>
        </ul>
      </section>

      <!-- Diagnósticos das heurísticas aplicados ao arquivo da tabela em foco -->
      <section v-if="activeFileDiagnostics" class="sidebar-section">
        <div class="sidebar-section-header">
          <h2 class="sidebar-section-heading">
            <AlertCircle :size="13" :stroke-width="1.75" />
            <span>Diagnóstico</span>
          </h2>
          <span
            v-if="activeFileEntry && workspaceStore.activeProjectFiles.length > 1"
            class="diag-file-pill"
            :title="activeFileEntry.summary.fileName"
          >
            {{ activeFileEntry.summary.fileName }}
          </span>
        </div>

        <dl class="diagnostics-list tabular-nums">
          <div class="diag-row">
            <dt>Páginas lidas</dt>
            <dd>{{ activeFileDiagnostics.totalPages }}</dd>
          </div>
          <div class="diag-row">
            <dt>Cabeçalhos repetidos removidos</dt>
            <dd>{{ activeFileDiagnostics.repeatedHeadersRemoved }}</dd>
          </div>
          <div class="diag-row">
            <dt>Textos externos ignorados</dt>
            <dd>{{ activeFileDiagnostics.discardedTextBlocks }}</dd>
          </div>
          <div class="diag-row">
            <dt>Perfil heurístico</dt>
            <dd>{{ formatHeuristicProfileLabel(activeFileDiagnostics.heuristicProfile) }}</dd>
          </div>
        </dl>
      </section>
    </div>

    <!-- Menu de contexto (botão direito) para arquivos e tabelas na árvore -->
    <div
      v-if="sidebarContextMenu"
      class="sidebar-context-menu"
      :style="{ left: `${sidebarContextMenu.x}px`, top: `${sidebarContextMenu.y}px` }"
      role="menu"
      @click.stop
    >
      <template v-if="sidebarContextMenu.kind === 'file'">
        <button
          type="button"
          class="sidebar-context-item"
          role="menuitem"
          @click="startFileRename(sidebarContextMenu.fileId, sidebarContextMenu.currentName)"
        >
          Renomear arquivo...
        </button>
        <button
          v-if="workspaceStore.activeDocument?.projectId"
          type="button"
          class="sidebar-context-item"
          role="menuitem"
          @click="
            workspaceStore.openProjectFile(
              workspaceStore.activeDocument.projectId,
              sidebarContextMenu.fileId,
            );
            closeSidebarContextMenu();
          "
        >
          Abrir arquivo original
        </button>
        <button
          v-if="workspaceStore.activeDocument?.projectId"
          type="button"
          class="sidebar-context-item sidebar-context-item-danger"
          role="menuitem"
          @click="
            void workspaceStore.removeProjectFile(sidebarContextMenu.fileId);
            closeSidebarContextMenu();
          "
        >
          Remover do projeto
        </button>
      </template>
      <template v-else>
        <button
          type="button"
          class="sidebar-context-item"
          role="menuitem"
          @click="startSidebarTableRename(sidebarContextMenu.tableId, sidebarContextMenu.currentName)"
        >
          Renomear tabela...
        </button>
      </template>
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
  font-size: 11px;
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
  padding: 0 12px 4px;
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
  padding: 0 12px 4px;
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 11.5px;
  font-weight: 600;
  color: var(--text-secondary);
  white-space: nowrap;
  flex-shrink: 0;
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
  white-space: nowrap;
  flex-shrink: 0;
  transition: background-color 120ms ease, border-color 120ms ease;
}

.add-pdf-link:hover {
  background-color: var(--bg-surface-hover);
  border-color: var(--accent-primary);
}

.hidden-file-input {
  display: none;
}

.tree-root {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.tree-file-node {
  display: flex;
  flex-direction: column;
}

.tree-file-row {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 5px;
  padding: 5px 12px 5px 8px;
  border: none;
  background: transparent;
  color: var(--text-secondary);
  text-align: left;
  transition: background-color 120ms ease, color 120ms ease;
}

.tree-file-row:hover {
  background-color: var(--bg-surface-hover);
  color: var(--text-primary);
}

.tree-file-row.is-active-file {
  color: var(--text-primary);
  font-weight: 600;
}

.tree-chevron {
  flex-shrink: 0;
  color: var(--text-muted);
}

.tree-file-name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 12px;
}

.tree-file-count {
  font-size: 11px;
  color: var(--text-muted);
  padding: 0 5px;
  border-radius: 999px;
  background-color: var(--bg-editor);
  border: 1px solid var(--border-subtle);
  flex-shrink: 0;
}

.tree-children {
  list-style: none;
  margin: 0 0 2px 15px;
  padding: 2px 0 2px 6px;
  border-left: 1px solid var(--border-subtle);
  display: flex;
  flex-direction: column;
  gap: 1px;
}

.sidebar-item {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 5px 10px 5px 8px;
  border: none;
  border-radius: 4px;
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

.tree-empty-item {
  padding: 5px 10px;
  font-size: 11px;
  color: var(--text-muted);
  font-style: italic;
}

.status-dot {
  width: 6px;
  height: 6px;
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

.sidebar-item.is-active .item-icon,
.tree-file-row.is-active-file .item-icon {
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
  font-size: 12px;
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

.diag-file-pill {
  max-width: 110px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 11px;
  color: var(--text-muted);
}

.diagnostics-list {
  margin: 0;
  padding: 4px 12px 0;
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
  padding: 10px 12px 4px;
  border-top: 1px solid var(--border-subtle);
}

.switch-project-btn {
  width: 100%;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 6px 10px;
  border-radius: 4px;
  border: 1px solid var(--border-subtle);
  background-color: var(--bg-editor);
  color: var(--text-secondary);
  font-size: 12px;
}

.switch-project-btn:hover {
  background-color: var(--bg-surface-hover);
  color: var(--text-primary);
}

.tree-inline-rename-input {
  flex: 1;
  min-width: 0;
  height: 22px;
  padding: 0 6px;
  border-radius: 3px;
  border: 1px solid var(--accent-primary);
  background-color: var(--bg-editor);
  color: var(--text-primary);
  font-size: 12px;
  outline: none;
}

.sidebar-context-menu {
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

.sidebar-context-item {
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

.sidebar-context-item:hover {
  background-color: var(--accent-primary);
  color: var(--text-inverse, #ffffff);
}

.sidebar-context-item-danger {
  color: var(--status-error-text);
}

.sidebar-context-item-danger:hover {
  background-color: var(--status-error-bg);
  color: var(--status-error-text);
}
</style>
