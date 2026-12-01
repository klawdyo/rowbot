<script setup lang="ts">
import { ref } from 'vue';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Download,
  GripVertical,
  X,
} from '@lucide/vue';
import { formatSemanticLabel } from '../../data-validation/domain/validation-br.service';
import { useWorkspaceStore } from '../../table-workspace/store/use-workspace-store';
import { useExportStore } from '../store/use-export-store';

const exportStore = useExportStore();
const workspaceStore = useWorkspaceStore();

const draggedIndex = ref<number | null>(null);

/**
 * Inicia o arraste de uma coluna na lista de ordenação da exportação.
 */
function handleDragStart(index: number): void {
  // Armazena o índice original do item arrastado
  draggedIndex.value = index;
}

/**
 * Conclui a reordenação da coluna quando solta sobre outra posição da lista.
 */
function handleDropOnItem(targetIndex: number): void {
  // Ignora soltura sem índice válido de origem
  if (draggedIndex.value === null) {
    return;
  }

  // Reordena as colunas na store Pinia e limpa o estado temporário de arraste
  exportStore.reorderColumn(draggedIndex.value, targetIndex);
  draggedIndex.value = null;
}

/**
 * Dispara a geração da planilha .xls ou .xlsx para a tabela atualmente aberta.
 */
async function handleConfirmExport(): Promise<void> {
  // Protege contra clique quando não há tabela selecionada
  if (!workspaceStore.activeTable) {
    return;
  }

  // Encaminha para a store de exportação informando todas as tabelas do arquivo atual para suporte a múltiplas abas
  await exportStore.executeExport(
    workspaceStore.activeTable,
    workspaceStore.activeDocument?.tables,
    workspaceStore.activeDocument?.summary.fileName,
  );
}
</script>

<template>
  <aside
    v-if="exportStore.isOpen && workspaceStore.activeTable"
    class="drawer-backdrop"
    role="dialog"
    aria-label="Exportar planilha XLSX"
    @click.self="exportStore.closeDrawer()"
  >
    <div class="export-drawer">
      <header class="drawer-header">
        <div>
          <h2 class="drawer-title">Exportar Planilha (.xlsx)</h2>
          <p class="drawer-subtitle">{{ workspaceStore.activeTable.name }}</p>
        </div>
        <button
          type="button"
          class="icon-btn"
          aria-label="Fechar painel de exportação"
          @click="exportStore.closeDrawer()"
        >
          <X :size="16" :stroke-width="1.75" />
        </button>
      </header>

      <div class="drawer-body">
        <!-- Escopo quando o arquivo PDF contém múltiplas tabelas -->
        <section
          v-if="workspaceStore.activeDocument && workspaceStore.activeDocument.tables.length > 1"
          class="field-group"
        >
          <h3 class="field-heading">Escopo da exportação</h3>
          <div class="scope-pair">
            <button
              type="button"
              class="scope-btn"
              :class="{ 'is-active': exportStore.exportScope === 'active-table' }"
              @click="exportStore.exportScope = 'active-table'"
            >
              <strong>Apenas esta tabela</strong>
              <span>Permite escolher e reordenar colunas</span>
            </button>
            <button
              type="button"
              class="scope-btn"
              :class="{ 'is-active': exportStore.exportScope === 'all-tables' }"
              @click="exportStore.exportScope = 'all-tables'"
            >
              <strong>Todas do arquivo ({{ workspaceStore.activeDocument.tables.length }} abas)</strong>
              <span>Uma aba por tabela no .xlsx</span>
            </button>
          </div>
        </section>

        <!-- Opção com ou sem cabeçalho + escopo de linhas -->
        <section class="field-group">
          <h3 class="field-heading">Estrutura da planilha</h3>
          <label class="checkbox-row">
            <input v-model="exportStore.includeHeader" type="checkbox" />
            <span>Incluir linha de cabeçalho (nomes das colunas na primeira linha)</span>
          </label>

          <label class="select-field">
            <span>Linhas exportadas</span>
            <select v-model="exportStore.rowScope">
              <option value="all">Todas as linhas extraídas</option>
              <option value="valid-only">Somente linhas sem inconsistências</option>
            </select>
          </label>
        </section>

        <!-- Seleção e reordenação de colunas (modo tabela única) -->
        <section v-if="exportStore.exportScope === 'active-table'" class="field-group">
          <div class="columns-header">
            <h3 class="field-heading">Colunas e Ordem ({{ exportStore.selectedColumns.length }}/{{ exportStore.columns.length }})</h3>
            <div class="preset-links">
              <button type="button" class="link-btn" @click="exportStore.applyColumnPreset('all')">
                Todas
              </button>
              <button
                type="button"
                class="link-btn"
                @click="exportStore.applyColumnPreset('semantic-only')"
              >
                Apenas E-mail/CPF/Tel
              </button>
            </div>
          </div>

          <ul class="column-order-list">
            <li
              v-for="(col, index) in exportStore.columns"
              :key="col.columnId"
              class="column-order-item"
              :class="{ 'is-excluded': !col.included }"
              draggable="true"
              @dragstart="handleDragStart(index)"
              @dragover.prevent
              @drop="handleDropOnItem(index)"
            >
              <GripVertical :size="14" :stroke-width="1.75" class="drag-handle" />
              <label class="column-check-label">
                <input
                  type="checkbox"
                  :checked="col.included"
                  @change="exportStore.toggleColumnIncluded(col.columnId)"
                />
                <span class="column-label-text">{{ col.header }}</span>
              </label>
              <span
                v-if="col.semanticType !== 'generic'"
                class="semantic-tag"
              >
                {{ formatSemanticLabel(col.semanticType) }}
              </span>
              <div class="order-controls">
                <button
                  type="button"
                  class="order-btn"
                  :disabled="index === 0"
                  :aria-label="`Mover coluna ${col.header} para cima`"
                  @click="exportStore.moveColumnByOffset(index, -1)"
                >
                  <ArrowUp :size="13" :stroke-width="1.75" />
                </button>
                <button
                  type="button"
                  class="order-btn"
                  :disabled="index === exportStore.columns.length - 1"
                  :aria-label="`Mover coluna ${col.header} para baixo`"
                  @click="exportStore.moveColumnByOffset(index, 1)"
                >
                  <ArrowDown :size="13" :stroke-width="1.75" />
                </button>
              </div>
            </li>
          </ul>
        </section>

        <!-- Prévia da ordem final (apenas no modo de tabela única) -->
        <section v-if="exportStore.exportScope === 'active-table'" class="preview-strip">
          <span class="preview-label">Ordem final:</span>
          <span class="preview-sequence">
            {{
              exportStore.selectedColumns.length > 0
                ? exportStore.selectedColumns.map((col, idx) => `${idx + 1}. ${col.header}`).join(' → ')
                : 'Nenhuma coluna selecionada'
            }}
          </span>
        </section>

        <div v-if="exportStore.lastExportFeedback" class="feedback-box" role="status">
          <CheckCircle2 :size="15" :stroke-width="2" />
          <span>{{ exportStore.lastExportFeedback }}</span>
        </div>
      </div>

      <footer class="drawer-footer">
        <button type="button" class="secondary-btn" @click="exportStore.closeDrawer()">
          Fechar
        </button>
        <button
          type="button"
          class="primary-btn"
          :disabled="
            (exportStore.exportScope === 'active-table' && exportStore.selectedColumns.length === 0) ||
            exportStore.isExporting
          "
          @click="handleConfirmExport"
        >
          <Download :size="14" :stroke-width="1.75" />
          <span>Exportar .{{ exportStore.format }}</span>
        </button>
      </footer>
    </div>
  </aside>
</template>

<style scoped>
.drawer-backdrop {
  position: fixed;
  top: 40px;
  right: 0;
  bottom: 0;
  left: 0;
  z-index: 55;
  display: flex;
  justify-content: flex-end;
  background-color: rgba(10, 12, 16, 0.5);
}

.export-drawer {
  width: 440px;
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
  padding: 16px 20px;
  border-bottom: 1px solid var(--border-subtle);
}

.drawer-title {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
  color: var(--text-primary);
}

.drawer-subtitle {
  margin: 3px 0 0;
  font-size: 12px;
  color: var(--text-secondary);
}

.icon-btn {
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

.icon-btn:hover {
  background-color: var(--bg-surface-hover);
  color: var(--text-primary);
}

.drawer-body {
  flex: 1;
  overflow-y: auto;
  padding: 18px 20px;
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.field-group {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.field-heading {
  margin: 0;
  font-size: 12.5px;
  font-weight: 600;
  color: var(--text-primary);
}

.scope-pair {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}

.scope-btn {
  padding: 9px 11px;
  border-radius: 6px;
  border: 1px solid var(--border-subtle);
  background-color: var(--bg-editor);
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 2px;
  text-align: left;
  transition: background-color 120ms ease, border-color 120ms ease;
}

.scope-btn:hover {
  background-color: var(--bg-surface-hover);
}

.scope-btn strong {
  font-size: 12px;
  color: var(--text-primary);
}

.scope-btn span {
  font-size: 11px;
  color: var(--text-secondary);
}

.scope-btn.is-active {
  border-color: var(--accent-primary);
  background-color: var(--accent-soft);
}

.format-pair {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}

.format-btn {
  padding: 10px 12px;
  border-radius: 6px;
  border: 1px solid var(--border-subtle);
  background-color: var(--bg-editor);
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 2px;
  text-align: left;
}

.format-btn strong {
  font-size: 13px;
  color: var(--text-primary);
}

.format-btn span {
  font-size: 11.5px;
  color: var(--text-secondary);
}

.format-btn.is-active {
  border-color: var(--accent-primary);
  background-color: var(--accent-soft);
}

.checkbox-row {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12.5px;
  color: var(--text-primary);
  cursor: pointer;
}

.select-field {
  display: flex;
  flex-direction: column;
  gap: 5px;
  font-size: 12px;
  color: var(--text-secondary);
}

.select-field select {
  padding: 6px 8px;
  border-radius: 5px;
  border: 1px solid var(--border-subtle);
  background-color: var(--bg-input);
  color: var(--text-primary);
}

.columns-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.preset-links {
  display: flex;
  gap: 10px;
}

.link-btn {
  padding: 0;
  border: none;
  background: transparent;
  color: var(--accent-text);
  font-size: 11.5px;
}

.link-btn:hover {
  text-decoration: underline;
}

.column-order-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.column-order-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 7px 10px;
  border-radius: 5px;
  border: 1px solid var(--border-subtle);
  background-color: var(--bg-editor);
}

.column-order-item.is-excluded {
  opacity: 0.55;
}

.drag-handle {
  color: var(--text-muted);
  cursor: grab;
  flex-shrink: 0;
}

.column-check-label {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 8px;
  cursor: pointer;
}

.column-label-text {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 12.5px;
  color: var(--text-primary);
}

.semantic-tag {
  padding: 1px 6px;
  border-radius: 4px;
  font-size: 10.5px;
  font-weight: 500;
  background-color: var(--accent-soft);
  color: var(--accent-text);
}

.order-controls {
  display: inline-flex;
  gap: 2px;
}

.order-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  border-radius: 4px;
  border: 1px solid var(--border-subtle);
  background-color: var(--bg-surface);
  color: var(--text-primary);
}

.order-btn:disabled {
  border-color: transparent;
  background-color: transparent;
  color: var(--text-muted);
}

.order-btn:hover:not(:disabled) {
  background-color: var(--bg-surface-hover);
  border-color: var(--border-strong);
}

.preview-strip {
  padding: 10px 12px;
  border-radius: 6px;
  border: 1px solid var(--border-subtle);
  background-color: var(--bg-editor);
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.preview-label {
  font-size: 11px;
  font-weight: 600;
  color: var(--text-muted);
}

.preview-sequence {
  font-size: 12px;
  color: var(--text-primary);
}

.feedback-box {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 10px 12px;
  border-radius: 6px;
  background-color: var(--status-success-bg);
  border: 1px solid var(--status-success-border);
  color: var(--status-success-text);
  font-size: 12px;
}

.drawer-footer {
  padding: 14px 20px;
  border-top: 1px solid var(--border-subtle);
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
}

.primary-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 7px 14px;
  border-radius: 5px;
  border: 1px solid var(--accent-button-bg);
  background-color: var(--accent-button-bg);
  color: var(--text-on-accent);
  font-size: 12.5px;
  font-weight: 500;
}

.primary-btn:hover:not(:disabled) {
  background-color: var(--accent-button-hover);
  border-color: var(--accent-button-hover);
}

.secondary-btn {
  padding: 7px 13px;
  border-radius: 5px;
  border: 1px solid var(--border-strong);
  background-color: var(--bg-surface);
  color: var(--text-primary);
  font-size: 12.5px;
}

.secondary-btn:hover {
  background-color: var(--bg-surface-hover);
}
</style>
