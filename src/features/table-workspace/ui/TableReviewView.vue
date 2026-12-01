<script setup lang="ts">
import { ref } from 'vue';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  GitMerge,
  IdCard,
  Mail,
  Phone,
  RefreshCw,
  Search,
  Table2,
  Type,
} from '@lucide/vue';
import type { SemanticColumnType } from '../../data-validation/domain/cell-validation-issue.interface';
import { formatSemanticLabel } from '../../data-validation/domain/validation-br.service';
import { useExportStore } from '../../xls-export/store/use-export-store';
import { useWorkspaceStore } from '../store/use-workspace-store';

const workspaceStore = useWorkspaceStore();
const exportStore = useExportStore();

const editingKey = ref<string | null>(null);
const editingDraft = ref<string>('');
const selectedProfile = ref<'standard' | 'dense-columns' | 'loose-alignment'>('standard');

/**
 * Conta quantas inconsistências existem atualmente em uma coluna específica da tabela ativa.
 */
function countIssuesInColumn(columnId: string): number {
  // Interrompe caso não exista tabela aberta
  if (!workspaceStore.activeTable) {
    return 0;
  }

  // Soma todas as inconsistências associadas ao columnId informado
  return workspaceStore.activeTable.issues.filter((issue) => issue.columnId === columnId).length;
}

/**
 * Consulta a inconsistência de uma célula específica a partir do índice reativo da store.
 */
function getCellIssue(rowId: string, columnId: string) {
  // Busca em O(1) no mapa indexado da tabela ativa
  return workspaceStore.activeIssueMap.get(`${rowId}::${columnId}`) ?? null;
}

/**
 * Inicia a edição inline de uma célula para correção manual imediata.
 */
function startCellEdit(rowId: string, columnId: string, currentValue: string): void {
  // Registra a chave da célula em edição e carrega o valor atual no rascunho
  editingKey.value = `${rowId}::${columnId}`;
  editingDraft.value = currentValue;
}

/**
 * Confirma a edição inline e dispara a revalidação imediata via validation-br.
 */
function commitCellEdit(rowId: string, columnId: string): void {
  // Evita confirmação duplicada caso o editor já tenha sido encerrado
  if (editingKey.value !== `${rowId}::${columnId}`) {
    return;
  }

  // Salva o valor editado na store (que reaudita automaticamente) e limpa o estado de edição
  workspaceStore.updateCellValue(rowId, columnId, editingDraft.value);
  editingKey.value = null;
  editingDraft.value = '';
}

/**
 * Cancela a edição inline restaurando o valor anterior sem modificar a tabela.
 */
function cancelCellEdit(): void {
  // Limpa a chave em edição e descarta o rascunho
  editingKey.value = null;
  editingDraft.value = '';
}

/**
 * Altera manualmente o tipo semântico de uma coluna através do seletor no cabeçalho.
 */
function handleColumnTypeChange(columnId: string, event: Event): void {
  // Extrai o novo tipo escolhido e dispara revalidação na store
  const target = event.target as HTMLSelectElement;
  workspaceStore.setColumnSemanticType(columnId, target.value as SemanticColumnType);
}

/**
 * Reprocessa o PDF preservado em ~/.extract/ aplicando o perfil heurístico escolhido.
 */
async function handleReprocessFromCache(): Promise<void> {
  // Solicita reprocessamento à store do workspace
  await workspaceStore.reprocessActiveDocument(selectedProfile.value);
}

/**
 * Abre o drawer de exportação XLS/XLSX preenchido com as colunas da tabela ativa.
 */
function handleOpenExport(): void {
  // Garante existência de tabela ativa antes de abrir a configuração de exportação
  if (!workspaceStore.activeTable) {
    return;
  }
  exportStore.openDrawerForTable(workspaceStore.activeTable);
}
</script>

<template>
  <div v-if="workspaceStore.activeDocument && workspaceStore.activeTable" class="review-shell">
    <!-- Barra de abas das tabelas extraídas do PDF -->
    <div class="table-tabs-bar" role="tablist" aria-label="Tabelas detectadas no PDF">
      <button
        v-for="table in workspaceStore.activeDocument.tables"
        :key="table.id"
        type="button"
        role="tab"
        class="table-tab"
        :aria-selected="workspaceStore.activeTable.id === table.id"
        :class="{ 'is-active': workspaceStore.activeTable.id === table.id }"
        @click="workspaceStore.selectTable(table.id)"
      >
        <Table2 :size="13" :stroke-width="1.75" />
        <span>{{ table.name }}</span>
        <span class="tab-pages tabular-nums">p.{{ table.pageRange.start }}–{{ table.pageRange.end }}</span>
        <span
          v-if="table.issues.length > 0"
          class="tab-issue-count tabular-nums"
        >
          {{ table.issues.length }}
        </span>
      </button>
    </div>

    <!-- Banner consultivo quando múltiplas tabelas têm as mesmas colunas na mesma ordem -->
    <div
      v-for="group in workspaceStore.pendingMergeGroups"
      :key="group.groupId"
      class="merge-banner"
      role="region"
      aria-label="Consulta de unificação de tabelas compatíveis"
    >
      <div class="merge-banner-info">
        <GitMerge :size="16" :stroke-width="1.75" class="merge-icon" />
        <div>
          <strong class="merge-title">
            {{ group.tableIds.length }} tabelas compartilham as mesmas colunas na mesma ordem
          </strong>
          <p class="merge-desc">
            Colunas em comum: {{ group.sharedHeaders.join(' · ') }}. Deseja unificar em uma única planilha ou manter em abas separadas?
          </p>
        </div>
      </div>
      <div class="merge-actions">
        <button
          type="button"
          class="primary-btn"
          @click="workspaceStore.mergeCompatibleTables(group.groupId)"
        >
          Unificar tabelas
        </button>
        <button
          type="button"
          class="secondary-btn"
          @click="workspaceStore.keepTablesSeparate(group.groupId)"
        >
          Manter separadas
        </button>
      </div>
    </div>

    <!-- Barra de ferramentas da tabela: busca, filtro de inconsistências, reprocessar e exportar -->
    <div class="toolbar">
      <div class="toolbar-left">
        <label class="search-field">
          <Search :size="14" :stroke-width="1.75" class="search-icon" />
          <input
            v-model="workspaceStore.searchQuery"
            type="search"
            placeholder="Filtrar por texto, CPF, e-mail ou telefone..."
            aria-label="Filtrar linhas da tabela"
          />
        </label>

        <div class="segmented-filter" role="group" aria-label="Filtro de status das linhas">
          <button
            type="button"
            class="seg-btn tabular-nums"
            :class="{ 'is-active': workspaceStore.rowFilter === 'all' }"
            @click="workspaceStore.rowFilter = 'all'"
          >
            Todas ({{ workspaceStore.activeTable.rows.length }})
          </button>
          <button
            type="button"
            class="seg-btn tabular-nums"
            :class="{ 'is-active': workspaceStore.rowFilter === 'issues' }"
            @click="workspaceStore.rowFilter = 'issues'"
          >
            Inconsistências ({{ workspaceStore.rowsWithIssuesCount }})
          </button>
          <button
            type="button"
            class="seg-btn tabular-nums"
            :class="{ 'is-active': workspaceStore.rowFilter === 'valid' }"
            @click="workspaceStore.rowFilter = 'valid'"
          >
            Válidas ({{ workspaceStore.activeTable.rows.length - workspaceStore.rowsWithIssuesCount }})
          </button>
        </div>
      </div>

      <div class="toolbar-right">
        <div class="reprocess-group">
          <select
            v-model="selectedProfile"
            class="profile-select"
            aria-label="Perfil heurístico de reprocessamento"
          >
            <option value="standard">Heurística: Padrão</option>
            <option value="dense-columns">Heurística: Colunas Densas</option>
            <option value="loose-alignment">Heurística: Alinhamento Flexível</option>
          </select>
          <button
            type="button"
            class="secondary-btn"
            :disabled="workspaceStore.isBusy"
            @click="handleReprocessFromCache"
          >
            <RefreshCw :size="13" :stroke-width="1.75" />
            <span>Reprocessar</span>
          </button>
        </div>

        <button type="button" class="primary-btn" @click="handleOpenExport">
          <Download :size="14" :stroke-width="1.75" />
          <span>Exportar XLSX</span>
        </button>
      </div>
    </div>

    <!-- Grade tabular principal com cabeçalho fixo, trilhos semânticos e edição inline -->
    <div class="grid-viewport">
      <table class="data-grid">
        <thead>
          <tr>
            <th class="col-index">#</th>
            <th class="col-page">Pág.</th>
            <th
              v-for="column in workspaceStore.activeTable.columns"
              :key="column.id"
              class="col-data-header"
              :class="{
                'has-column-issues': countIssuesInColumn(column.id) > 0,
                'is-semantic-column': column.semanticType !== 'generic',
              }"
            >
              <div class="header-top-row">
                <span class="header-name">{{ column.header }}</span>
                <span
                  v-if="countIssuesInColumn(column.id) > 0"
                  class="col-issue-pill tabular-nums"
                  :title="`${countIssuesInColumn(column.id)} valor(es) fora do padrão nesta coluna`"
                >
                  <AlertTriangle :size="11" :stroke-width="2" />
                  {{ countIssuesInColumn(column.id) }} inválido(s)
                </span>
                <span
                  v-else-if="column.semanticType !== 'generic'"
                  class="col-ok-pill"
                  title="Todos os valores desta coluna foram validados com sucesso"
                >
                  <CheckCircle2 :size="11" :stroke-width="2" />
                  OK
                </span>
              </div>

              <div class="header-semantic-row">
                <span class="semantic-icon">
                  <Mail v-if="column.semanticType === 'email'" :size="12" :stroke-width="1.75" />
                  <IdCard v-else-if="column.semanticType === 'cpf'" :size="12" :stroke-width="1.75" />
                  <Phone v-else-if="column.semanticType === 'phone'" :size="12" :stroke-width="1.75" />
                  <Type v-else :size="12" :stroke-width="1.75" />
                </span>
                <select
                  :value="column.semanticType"
                  class="semantic-select"
                  :aria-label="`Tipo semântico da coluna ${column.header}`"
                  @change="handleColumnTypeChange(column.id, $event)"
                >
                  <option value="generic">Texto</option>
                  <option value="email">E-mail (validation-br)</option>
                  <option value="cpf">CPF (validation-br)</option>
                  <option value="phone">Telefone (validation-br)</option>
                </select>
              </div>
            </th>
          </tr>
        </thead>

        <tbody>
          <tr
            v-for="(row, rowIndex) in workspaceStore.filteredRows"
            :key="row.id"
            class="data-row"
          >
            <td class="cell-index tabular-nums">{{ rowIndex + 1 }}</td>
            <td class="cell-page tabular-nums">p.{{ row.sourcePage }}</td>

            <td
              v-for="column in workspaceStore.activeTable.columns"
              :key="`${row.id}-${column.id}`"
              class="cell-data"
              :class="{
                'is-invalid': Boolean(getCellIssue(row.id, column.id)),
                'tabular-nums': column.semanticType === 'cpf' || column.semanticType === 'phone',
              }"
              :title="
                getCellIssue(row.id, column.id)?.message ??
                'Clique duas vezes para editar o valor desta célula'
              "
              @dblclick="startCellEdit(row.id, column.id, row.cells[column.id] ?? '')"
            >
              <input
                v-if="editingKey === `${row.id}::${column.id}`"
                v-model="editingDraft"
                type="text"
                class="inline-cell-input"
                autofocus
                @blur="commitCellEdit(row.id, column.id)"
                @keydown.enter="commitCellEdit(row.id, column.id)"
                @keydown.escape="cancelCellEdit"
              />
              <div v-else class="cell-content">
                <span class="cell-value">{{ row.cells[column.id] || '—' }}</span>
                <span
                  v-if="getCellIssue(row.id, column.id)"
                  class="cell-error-tag"
                >
                  <AlertTriangle :size="12" :stroke-width="2" />
                  <span>{{ formatSemanticLabel(column.semanticType) }} inválido</span>
                </span>
              </div>
            </td>
          </tr>

          <tr v-if="workspaceStore.filteredRows.length === 0">
            <td :colspan="workspaceStore.activeTable.columns.length + 2" class="empty-grid-cell">
              Nenhuma linha corresponde ao filtro atual. Limpe a busca ou alterne para "Todas".
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

<style scoped>
.review-shell {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  background-color: var(--bg-editor);
  overflow: hidden;
}

.table-tabs-bar {
  display: flex;
  align-items: center;
  gap: 2px;
  padding: 6px 12px 0;
  background-color: var(--bg-sidebar);
  border-bottom: 1px solid var(--border-subtle);
  overflow-x: auto;
}

.table-tab {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 6px 12px;
  border: 1px solid transparent;
  border-bottom: none;
  border-radius: 5px 5px 0 0;
  background: transparent;
  color: var(--text-secondary);
  font-size: 12px;
  white-space: nowrap;
}

.table-tab:hover {
  color: var(--text-primary);
  background-color: var(--bg-surface);
}

.table-tab.is-active {
  background-color: var(--bg-editor);
  border-color: var(--border-subtle);
  color: var(--text-primary);
  font-weight: 500;
}

.tab-pages {
  font-size: 11px;
  color: var(--text-muted);
}

.tab-issue-count {
  padding: 0 6px;
  border-radius: 999px;
  font-size: 10.5px;
  font-weight: 600;
  color: var(--status-error-text);
  background-color: var(--status-error-bg);
  border: 1px solid var(--status-error-border);
}

.merge-banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 10px 16px;
  background-color: var(--accent-soft);
  border-bottom: 1px solid var(--accent-border);
  flex-wrap: wrap;
}

.merge-banner-info {
  display: flex;
  align-items: flex-start;
  gap: 10px;
}

.merge-icon {
  margin-top: 2px;
  color: var(--accent-text);
  flex-shrink: 0;
}

.merge-title {
  display: block;
  font-size: 12.5px;
  color: var(--text-primary);
}

.merge-desc {
  margin: 2px 0 0;
  font-size: 12px;
  color: var(--text-secondary);
}

.merge-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 16px;
  border-bottom: 1px solid var(--border-subtle);
  background-color: var(--bg-editor);
  flex-wrap: wrap;
}

.toolbar-left,
.toolbar-right,
.reprocess-group {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.search-field {
  position: relative;
  display: inline-flex;
  align-items: center;
}

.search-icon {
  position: absolute;
  left: 9px;
  color: var(--text-muted);
  pointer-events: none;
}

.search-field input {
  width: 286px;
  padding: 6px 10px 6px 30px;
  border-radius: 5px;
  border: 1px solid var(--border-subtle);
  background-color: var(--bg-input);
  color: var(--text-primary);
  font-size: 12px;
}

.search-field input::placeholder {
  color: var(--text-muted);
}

.segmented-filter {
  display: inline-flex;
  padding: 2px;
  border-radius: 6px;
  border: 1px solid var(--border-subtle);
  background-color: var(--bg-sidebar);
}

.seg-btn {
  padding: 4px 10px;
  border: none;
  border-radius: 4px;
  background: transparent;
  color: var(--text-secondary);
  font-size: 12px;
}

.seg-btn:hover {
  color: var(--text-primary);
}

.seg-btn.is-active {
  background-color: var(--bg-surface-hover);
  color: var(--text-primary);
  font-weight: 500;
}

.profile-select {
  padding: 6px 8px;
  border-radius: 5px;
  border: 1px solid var(--border-subtle);
  background-color: var(--bg-input);
  color: var(--text-primary);
  font-size: 12px;
}

.primary-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 12px;
  border-radius: 5px;
  border: 1px solid var(--accent-button-bg);
  background-color: var(--accent-button-bg);
  color: var(--text-on-accent);
  font-size: 12px;
  font-weight: 500;
}

.primary-btn:hover {
  background-color: var(--accent-button-hover);
  border-color: var(--accent-button-hover);
}

.secondary-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 11px;
  border-radius: 5px;
  border: 1px solid var(--border-strong);
  background-color: var(--bg-surface);
  color: var(--text-primary);
  font-size: 12px;
  font-weight: 500;
}

.secondary-btn:hover {
  background-color: var(--bg-surface-hover);
}

.grid-viewport {
  flex: 1;
  min-height: 0;
  overflow: auto;
}

.data-grid {
  width: 100%;
  border-collapse: separate;
  border-spacing: 0;
  text-align: left;
}

.data-grid thead th {
  position: sticky;
  top: 0;
  z-index: 5;
  background-color: var(--bg-table-header);
  border-bottom: 1px solid var(--border-strong);
  border-right: 1px solid var(--border-subtle);
  padding: 8px 12px;
  vertical-align: top;
}

.col-index,
.col-page {
  width: 48px;
  color: var(--text-muted);
  font-size: 11.5px;
  font-weight: 600;
}

.col-data-header {
  min-width: 175px;
}

.col-data-header.is-semantic-column {
  border-bottom-color: var(--accent-primary);
}

.col-data-header.has-column-issues {
  border-bottom-color: var(--status-error-border);
}

.header-top-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.header-name {
  font-size: 12.5px;
  font-weight: 600;
  color: var(--text-primary);
}

.col-issue-pill {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 1px 6px;
  border-radius: 999px;
  font-size: 10.5px;
  font-weight: 600;
  color: var(--status-error-text);
  background-color: var(--status-error-bg);
  border: 1px solid var(--status-error-border);
  white-space: nowrap;
}

.col-ok-pill {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 1px 6px;
  border-radius: 999px;
  font-size: 10.5px;
  font-weight: 600;
  color: var(--status-success-text);
  background-color: var(--status-success-bg);
  border: 1px solid var(--status-success-border);
}

.header-semantic-row {
  margin-top: 6px;
  display: flex;
  align-items: center;
  gap: 5px;
}

.semantic-icon {
  display: inline-flex;
  color: var(--accent-text);
}

.semantic-select {
  width: 100%;
  padding: 2px 5px;
  border-radius: 4px;
  border: 1px solid var(--border-subtle);
  background-color: var(--bg-input);
  color: var(--text-secondary);
  font-size: 11px;
}

.data-row:nth-child(even) td {
  background-color: var(--bg-table-row-alt);
}

.data-row:hover td {
  background-color: var(--bg-surface);
}

.data-grid tbody td {
  padding: 8px 12px;
  border-bottom: 1px solid var(--border-subtle);
  border-right: 1px solid var(--border-subtle);
  vertical-align: middle;
}

.cell-index,
.cell-page {
  color: var(--text-muted);
  font-size: 11.5px;
}

.cell-data {
  cursor: text;
}

.cell-data.is-invalid {
  background-color: var(--status-error-bg) !important;
  box-shadow: inset 0 0 0 1px var(--status-error-border);
}

.cell-content {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.cell-value {
  color: var(--text-primary);
  font-size: 12.5px;
}

.cell-error-tag {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 11px;
  font-weight: 500;
  color: var(--status-error-text);
  white-space: nowrap;
}

.inline-cell-input {
  width: 100%;
  padding: 3px 6px;
  border-radius: 4px;
  border: 1px solid var(--accent-primary);
  background-color: var(--bg-input);
  color: var(--text-primary);
  font-size: 12.5px;
}

.empty-grid-cell {
  padding: 36px 16px !important;
  text-align: center;
  color: var(--text-secondary);
}
</style>
