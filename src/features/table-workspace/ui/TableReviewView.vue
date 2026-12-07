<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref } from 'vue';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FunctionSquare,
  GitMerge,
  IdCard,
  Mail,
  Phone,
  RefreshCw,
  Search,
  Table2,
  Type,
  Wand2,
  X,
} from '@lucide/vue';
import type { SemanticColumnType } from '../../data-validation/domain/cell-validation-issue.interface';
import type { ColumnFormatMode } from '../../data-validation/domain/column-format-mode.interface';
import {
  formatCellForDisplay,
  getColumnFormatOptions,
} from '../../data-validation/domain/deterministic-column-formatter.service';
import { formatSemanticLabel } from '../../data-validation/domain/validation-br.service';
import type { ITableColumn } from '../../pdf-extraction/domain/extracted-table.interface';
import { useExportStore } from '../../xls-export/store/use-export-store';
import { useWorkspaceStore } from '../store/use-workspace-store';
import FormulaEditorModal from './FormulaEditorModal.vue';

const workspaceStore = useWorkspaceStore();
const exportStore = useExportStore();

const editingKey = ref<string | null>(null);
const editingDraft = ref<string>('');
const selectedProfile = ref<'standard' | 'dense-columns' | 'loose-alignment'>('standard');
const tableTabContextMenu = ref<{ tableId: string; currentName: string; x: number; y: number } | null>(
  null,
);
const renamingTableTabId = ref<string | null>(null);
const renamingTableTabDraft = ref<string>('');
const formulaEditorState = ref<{ columnId: string; sampleRowId?: string } | null>(null);

// Coluna atualmente aberta no editor de fórmulas
const formulaEditorColumn = computed<ITableColumn | null>(() => {
  if (!formulaEditorState.value || !workspaceStore.activeTable) {
    return null;
  }
  return (
    workspaceStore.activeTable.columns.find((col) => col.id === formulaEditorState.value?.columnId) ??
    null
  );
});

// Coluna atualmente alvo do menu de contexto do cabeçalho
const contextMenuColumn = computed<ITableColumn | null>(() => {
  if (!columnHeaderContextMenu.value || !workspaceStore.activeTable) {
    return null;
  }
  return (
    workspaceStore.activeTable.columns.find(
      (col) => col.id === columnHeaderContextMenu.value?.columnId,
    ) ?? null
  );
});

/**
 * Conta quantas inconsistências existem atualmente em uma coluna específica da tabela ativa.
 */
function countIssuesInColumn(columnId: string): number {
  if (!workspaceStore.activeTable) {
    return 0;
  }
  return workspaceStore.activeTable.issues.filter((issue) => issue.columnId === columnId).length;
}

/**
 * Consulta a inconsistência de uma célula específica a partir do índice reativo da store.
 */
function getCellIssue(rowId: string, columnId: string) {
  return workspaceStore.activeIssueMap.get(`${rowId}::${columnId}`) ?? null;
}

/**
 * Inicia a edição inline de uma célula ou abre o editor de fórmula quando a coluna é computada (somente leitura).
 */
function handleCellDoubleClick(rowId: string, column: ITableColumn, currentValue: string): void {
  // Colunas com fórmula são somente leitura na célula: duplo clique abre o editor/inspetor da fórmula
  if (column.computedDisplayExpression) {
    openFormulaEditor(column.id, rowId);
    return;
  }
  startCellEdit(rowId, column.id, currentValue);
}

/**
 * Abre o modal do editor de fórmula com destaque sintático para uma coluna específica.
 */
function openFormulaEditor(columnId: string, sampleRowId?: string): void {
  columnHeaderContextMenu.value = null;
  formulaEditorState.value = { columnId, sampleRowId };
}

/**
 * Fecha o modal do editor de fórmula sem aplicar alterações pendentes.
 */
function closeFormulaEditor(): void {
  formulaEditorState.value = null;
}

/**
 * Aplica a fórmula editada na coluna alvo e fecha o modal do editor.
 */
function handleApplyFormula(payload: {
  columnId: string;
  expression: string;
  description?: string;
}): void {
  workspaceStore.applyColumnFormula(payload.columnId, payload.expression, payload.description);
  formulaEditorState.value = null;
}

/**
 * Recalcula manualmente uma coluna com fórmula a partir dos valores atuais das células.
 */
function handleRecalculateColumn(columnId: string): void {
  columnHeaderContextMenu.value = null;
  workspaceStore.recalculateColumnFormula(columnId);
}

/**
 * Converte uma coluna computada em texto editável preservando os valores calculados e fecha menus/modais.
 */
function handleConvertFormulaToText(columnId: string): void {
  columnHeaderContextMenu.value = null;
  formulaEditorState.value = null;
  workspaceStore.convertColumnFormulaToText(columnId);
}

/**
 * Inicia a edição inline de uma célula para correção manual imediata.
 */
function startCellEdit(rowId: string, columnId: string, currentValue: string): void {
  editingKey.value = `${rowId}::${columnId}`;
  editingDraft.value = currentValue;
}

/**
 * Confirma a edição inline, revalida imediatamente e persiste no working-state.json.
 */
function commitCellEdit(rowId: string, columnId: string): void {
  if (editingKey.value !== `${rowId}::${columnId}`) {
    return;
  }
  workspaceStore.updateCellValue(rowId, columnId, editingDraft.value);
  editingKey.value = null;
  editingDraft.value = '';
}

/**
 * Cancela a edição inline restaurando o valor anterior sem modificar a tabela.
 */
function cancelCellEdit(): void {
  editingKey.value = null;
  editingDraft.value = '';
}

/**
 * Altera manualmente o tipo semântico de uma coluna, regera a validação e persiste a alteração.
 */
function handleColumnTypeChange(columnId: string, event: Event): void {
  const target = event.target as HTMLSelectElement;
  workspaceStore.setColumnSemanticType(columnId, target.value as SemanticColumnType);
}

/**
 * Altera o modo de exibição determinístico da coluna (mask, raw, redact, original) sem sobrescrever o valor interno.
 */
function handleColumnFormatSelect(columnId: string, event: Event): void {
  // Aplica a projeção escolhida mantendo o valor interno imutável e reversível
  const target = event.target as HTMLSelectElement;
  const chosenMode = target.value as ColumnFormatMode;
  workspaceStore.formatColumnDeterministically(columnId, chosenMode);
}

/**
 * Fecha uma aba de tabela quando clicada com o botão do meio (scroll do mouse).
 */
function handleTableTabMiddleClick(tableId: string, event: MouseEvent): void {
  // Verifica explicitamente o botão do meio (button === 1) no evento auxclick
  if (event.button === 1) {
    event.preventDefault();
    workspaceStore.closeTableTab(tableId);
  }
}

/**
 * Reprocessa o PDF preservado em ~/.extract/ aplicando o perfil heurístico escolhido.
 */
async function handleReprocessFromCache(): Promise<void> {
  await workspaceStore.reprocessActiveDocument(selectedProfile.value);
}

/**
 * Abre o drawer de exportação .xlsx preenchido com as colunas da tabela ativa.
 */
function handleOpenExport(): void {
  if (!workspaceStore.activeTable) {
    return;
  }
  exportStore.openDrawerForTable(workspaceStore.activeTable);
}

/**
 * Fecha o menu de contexto das abas de tabela.
 */
function closeTableTabContextMenu(): void {
  tableTabContextMenu.value = null;
  columnHeaderContextMenu.value = null;
}

const columnHeaderContextMenu = ref<{ columnId: string; x: number; y: number } | null>(null);

/**
 * Abre o menu de contexto ao clicar com o botão direito no cabeçalho de uma coluna.
 */
function openColumnHeaderContextMenu(columnId: string, event: MouseEvent): void {
  event.preventDefault();
  tableTabContextMenu.value = null;
  columnHeaderContextMenu.value = {
    columnId,
    x: event.clientX,
    y: event.clientY,
  };
}

/**
 * Insere uma nova coluna determinística antes ou depois da coluna clicada.
 */
function handleInsertColumnRelative(position: 'before' | 'after'): void {
  const menu = columnHeaderContextMenu.value;
  if (!menu) {
    return;
  }
  const totalCols = workspaceStore.activeTable?.columns.length ?? 0;
  workspaceStore.addColumn({
    header: `Coluna ${totalCols + 1}`,
    position,
    referenceColumnId: menu.columnId,
  });
  columnHeaderContextMenu.value = null;
}

/**
 * Remove a coluna clicada com o botão direito no cabeçalho da tabela e fecha o menu de contexto.
 */
function handleRemoveColumnFromMenu(): void {
  // Garante que existe um menu de contexto aberto com coluna alvo válida
  const menu = columnHeaderContextMenu.value;
  if (!menu) {
    return;
  }

  // Cancela edição inline caso o usuário estivesse editando uma célula da coluna que será removida
  if (editingKey.value?.endsWith(`::${menu.columnId}`)) {
    cancelCellEdit();
  }

  // Solicita remoção determinística na store e fecha o menu imediatamente
  workspaceStore.removeColumn(menu.columnId);
  columnHeaderContextMenu.value = null;
}

/**
 * Abre o menu de contexto ao clicar com o botão direito em uma aba de tabela.
 */
function openTableTabContextMenu(tableId: string, currentName: string, event: MouseEvent): void {
  event.preventDefault();
  tableTabContextMenu.value = {
    tableId,
    currentName,
    x: event.clientX,
    y: event.clientY,
  };
}

/**
 * Inicia a renomeação inline do nome da tabela diretamente na aba.
 */
async function startTableTabRename(tableId: string, currentName: string): Promise<void> {
  closeTableTabContextMenu();
  renamingTableTabId.value = tableId;
  renamingTableTabDraft.value = currentName;
  await nextTick();
  const input = document.querySelector<HTMLInputElement>('.table-tab-rename-input');
  input?.focus();
  input?.select();
}

/**
 * Confirma a renomeação da tabela na aba e persiste no projeto.
 */
function commitTableTabRename(tableId: string): void {
  if (renamingTableTabId.value !== tableId) {
    return;
  }
  const nextName = renamingTableTabDraft.value.trim();
  renamingTableTabId.value = null;
  renamingTableTabDraft.value = '';
  if (nextName) {
    workspaceStore.renameTable(tableId, nextName);
  }
}

/**
 * Cancela a renomeação inline da aba de tabela.
 */
function cancelTableTabRename(): void {
  renamingTableTabId.value = null;
  renamingTableTabDraft.value = '';
}

onMounted(() => {
  window.addEventListener('click', closeTableTabContextMenu);
});

onUnmounted(() => {
  window.removeEventListener('click', closeTableTabContextMenu);
});
</script>

<template>
  <div v-if="workspaceStore.activeDocument" class="review-shell">
    <!-- Nível 2: Barra de abas fecháveis das tabelas do projeto ativo (hover X + clique no scroll + marcador de status) -->
    <div class="table-tabs-bar" role="tablist" aria-label="Tabelas abertas do projeto">
      <div
        v-for="table in workspaceStore.openTablesForActiveDoc"
        :key="table.id"
        class="table-tab"
        role="tab"
        tabindex="0"
        :aria-selected="workspaceStore.activeTable?.id === table.id"
        :class="{ 'is-active': workspaceStore.activeTable?.id === table.id }"
        @click="workspaceStore.selectTable(table.id)"
        @keydown.enter="workspaceStore.selectTable(table.id)"
        @auxclick="handleTableTabMiddleClick(table.id, $event)"
        @contextmenu="openTableTabContextMenu(table.id, table.name, $event)"
      >
        <span
          class="tab-status-dot"
          :class="table.issues.length > 0 ? 'dot-error' : 'dot-ok'"
          :title="
            table.issues.length > 0
              ? `${table.issues.length} inconsistência(s) nesta tabela`
              : 'Tabela validada sem erros'
          "
        />
        <Table2 :size="13" :stroke-width="1.75" />
        <input
          v-if="renamingTableTabId === table.id"
          v-model="renamingTableTabDraft"
          type="text"
          class="table-tab-rename-input"
          aria-label="Novo nome da tabela"
          @click.stop
          @keydown.enter.stop="commitTableTabRename(table.id)"
          @keydown.escape.stop="cancelTableTabRename()"
          @blur="commitTableTabRename(table.id)"
        />
        <span v-else class="tab-label">{{ table.name }}</span>
        <span class="tab-pages tabular-nums">p.{{ table.pageRange.start }}–{{ table.pageRange.end }}</span>
        <span
          v-if="table.issues.length > 0"
          class="tab-issue-count tabular-nums"
        >
          {{ table.issues.length }}
        </span>
        <button
          type="button"
          class="tab-close-btn"
          :title="`Fechar aba ${table.name} (ou clique com o scroll)`"
          :aria-label="`Fechar aba ${table.name}`"
          @click.stop="workspaceStore.closeTableTab(table.id)"
        >
          <X :size="12" :stroke-width="2" />
        </button>
      </div>
    </div>

    <!-- Estado limpo quando o usuário fechou todas as abas de tabela do projeto -->
    <div v-if="!workspaceStore.activeTable" class="no-table-open-state">
      <Table2 :size="28" :stroke-width="1.5" class="empty-table-icon" />
      <h2 class="empty-table-title">Nenhuma tabela aberta neste projeto</h2>
      <p class="empty-table-copy">
        Selecione uma tabela na barra lateral à esquerda ou reabra todas as tabelas extraídas de
        <strong>{{ workspaceStore.activeDocument.summary.fileName }}</strong>.
      </p>
      <button type="button" class="primary-btn" @click="workspaceStore.reopenAllTableTabs()">
        Reabrir todas as tabelas
      </button>
    </div>

    <template v-else>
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

      <!-- Barra de ferramentas da tabela -->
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

      <!-- Grade tabular principal com cabeçalhos limpos e formatação determinística por coluna -->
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
                @contextmenu.prevent="openColumnHeaderContextMenu(column.id, $event)"
              >
                <div class="header-top-row">
                  <span class="header-name">{{ column.header }}</span>
                  <button
                    v-if="column.computedDisplayExpression"
                    type="button"
                    class="col-fx-pill"
                    :title="
                      column.computedDisplayDescription
                        ? `${column.computedDisplayDescription} (${column.computedDisplayExpression})`
                        : `Fórmula: ${column.computedDisplayExpression}`
                    "
                    @click="openFormulaEditor(column.id)"
                  >
                    <FunctionSquare :size="11" :stroke-width="2" />
                    <span>fx</span>
                  </button>
                  <span
                    v-if="countIssuesInColumn(column.id) > 0"
                    class="col-issue-pill tabular-nums"
                    :title="`${countIssuesInColumn(column.id)} valor(es) fora do padrão nesta coluna`"
                  >
                    <AlertTriangle :size="11" :stroke-width="2" />
                    {{ countIssuesInColumn(column.id) }} inválido(s)
                  </span>
                  <span
                    v-else-if="
                      column.semanticType === 'cpf' ||
                      column.semanticType === 'email' ||
                      column.semanticType === 'phone'
                    "
                    class="col-ok-pill"
                    title="Todos os valores desta coluna foram validados com sucesso"
                  >
                    <CheckCircle2 :size="11" :stroke-width="2" />
                    OK
                  </span>
                </div>

                <!-- Controles de fórmula (quando computada) ou tipo semântico + formatador determinístico local -->
                <div v-if="column.computedDisplayExpression" class="header-formula-row">
                  <button
                    type="button"
                    class="header-formula-btn"
                    :title="`Editar fórmula da coluna ${column.header}`"
                    @click="openFormulaEditor(column.id)"
                  >
                    <FunctionSquare :size="11" :stroke-width="1.9" />
                    <span>Fórmula</span>
                  </button>
                  <button
                    type="button"
                    class="header-formula-btn is-recalc"
                    :title="`Recalcular coluna ${column.header} com os valores atuais`"
                    @click="handleRecalculateColumn(column.id)"
                  >
                    <RefreshCw :size="11" :stroke-width="1.9" />
                    <span>Recalcular</span>
                  </button>
                </div>

                <div v-else class="header-semantic-row">
                  <span class="semantic-icon">
                    <Mail v-if="column.semanticType === 'email'" :size="12" :stroke-width="1.75" />
                    <IdCard v-else-if="column.semanticType === 'cpf'" :size="12" :stroke-width="1.75" />
                    <Phone v-else-if="column.semanticType === 'phone'" :size="12" :stroke-width="1.75" />
                    <Type v-else :size="12" :stroke-width="1.75" />
                  </span>
                  <select
                    :value="column.semanticType === 'name' ? 'generic' : column.semanticType"
                    class="semantic-select"
                    :aria-label="`Tipo da coluna ${column.header}`"
                    @change="handleColumnTypeChange(column.id, $event)"
                  >
                    <option value="generic">Texto</option>
                    <option value="numeric">Número</option>
                    <option value="date">Data</option>
                    <option value="datetime">Data/Hora</option>
                    <option value="email">E-mail</option>
                    <option value="cpf">CPF</option>
                    <option value="phone">Telefone</option>
                  </select>

                  <div
                    v-if="getColumnFormatOptions(column.semanticType).length > 0"
                    class="format-picker"
                    title="Modo de exibição e exportação (valor interno permanece imutável e reversível)"
                  >
                    <Wand2 :size="11" :stroke-width="1.75" class="format-icon" />
                    <select
                      :value="column.displayFormat ?? 'original'"
                      class="format-select"
                      :aria-label="`Modo de exibição da coluna ${column.header}`"
                      @change="handleColumnFormatSelect(column.id, $event)"
                    >
                      <option
                        v-for="opt in getColumnFormatOptions(column.semanticType)"
                        :key="opt.mode"
                        :value="opt.mode"
                      >
                        {{ opt.label }}
                      </option>
                    </select>
                  </div>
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
                  'is-computed-cell': Boolean(column.computedDisplayExpression),
                  'tabular-nums':
                    column.semanticType === 'cpf' ||
                    column.semanticType === 'phone' ||
                    column.semanticType === 'numeric' ||
                    column.semanticType === 'date' ||
                    column.semanticType === 'datetime',
                }"
                :title="
                  getCellIssue(row.id, column.id)?.message ??
                  (column.computedDisplayExpression
                    ? 'Coluna com fórmula (somente leitura) — clique duas vezes para inspecionar ou editar a fórmula'
                    : 'Clique duas vezes para editar e salvar automaticamente')
                "
                @dblclick="handleCellDoubleClick(row.id, column, row.cells[column.id] ?? '')"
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
                  <span class="cell-value">
                    {{
                      row.computedDisplayCells?.[column.id] ??
                        (formatCellForDisplay(
                          column.semanticType,
                          column.displayFormat,
                          row.cells[column.id] ?? '',
                        ) ||
                          '—')
                    }}
                  </span>
                  <span
                    v-if="getCellIssue(row.id, column.id)"
                    class="cell-error-tag"
                    :title="getCellIssue(row.id, column.id)?.message"
                  >
                    <AlertTriangle :size="12" :stroke-width="2" />
                    <span>{{
                      getCellIssue(row.id, column.id)?.code === 'COMPUTED_RULE_ERROR'
                        ? 'Erro na regra'
                        : `${formatSemanticLabel(column.semanticType)} inválido`
                    }}</span>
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
    </template>

    <!-- Menu de contexto (botão direito) nos cabeçalhos das colunas -->
    <div
      v-if="columnHeaderContextMenu"
      class="table-tab-context-menu"
      :style="{ left: `${columnHeaderContextMenu.x}px`, top: `${columnHeaderContextMenu.y}px` }"
      role="menu"
      @click.stop
    >
      <template v-if="contextMenuColumn?.computedDisplayExpression">
        <button
          type="button"
          class="table-tab-context-item"
          role="menuitem"
          @click="openFormulaEditor(columnHeaderContextMenu.columnId)"
        >
          Editar fórmula (fx)...
        </button>
        <button
          type="button"
          class="table-tab-context-item"
          role="menuitem"
          @click="handleRecalculateColumn(columnHeaderContextMenu.columnId)"
        >
          Recalcular coluna
        </button>
        <button
          type="button"
          class="table-tab-context-item"
          role="menuitem"
          @click="handleConvertFormulaToText(columnHeaderContextMenu.columnId)"
        >
          Converter para texto
        </button>
        <div class="table-tab-context-separator" role="separator" />
      </template>
      <template v-else>
        <button
          type="button"
          class="table-tab-context-item"
          role="menuitem"
          @click="openFormulaEditor(columnHeaderContextMenu.columnId)"
        >
          Definir fórmula (fx)...
        </button>
        <div class="table-tab-context-separator" role="separator" />
      </template>
      <button
        type="button"
        class="table-tab-context-item"
        role="menuitem"
        @click="handleInsertColumnRelative('before')"
      >
        Adicionar coluna antes
      </button>
      <button
        type="button"
        class="table-tab-context-item"
        role="menuitem"
        @click="handleInsertColumnRelative('after')"
      >
        Adicionar coluna depois
      </button>
      <div class="table-tab-context-separator" role="separator" />
      <button
        type="button"
        class="table-tab-context-item is-danger"
        role="menuitem"
        :disabled="(workspaceStore.activeTable?.columns.length ?? 0) <= 1"
        :title="
          (workspaceStore.activeTable?.columns.length ?? 0) <= 1
            ? 'Não é possível remover a última coluna restante da tabela'
            : 'Remover esta coluna e suas células da tabela'
        "
        @click="handleRemoveColumnFromMenu()"
      >
        Remover coluna
      </button>
    </div>

    <!-- Menu de contexto (botão direito) das abas de tabela -->
    <div
      v-if="tableTabContextMenu"
      class="table-tab-context-menu"
      :style="{ left: `${tableTabContextMenu.x}px`, top: `${tableTabContextMenu.y}px` }"
      role="menu"
      @click.stop
    >
      <button
        type="button"
        class="table-tab-context-item"
        role="menuitem"
        @click="
          startTableTabRename(tableTabContextMenu.tableId, tableTabContextMenu.currentName)
        "
      >
        Renomear tabela...
      </button>
      <button
        type="button"
        class="table-tab-context-item"
        role="menuitem"
        @click="
          workspaceStore.closeTableTab(tableTabContextMenu.tableId);
          closeTableTabContextMenu();
        "
      >
        Fechar aba
      </button>
    </div>

    <!-- Modal leve de edição e preview de fórmulas com destaque sintático -->
    <FormulaEditorModal
      :open="Boolean(formulaEditorState)"
      :table="workspaceStore.activeTable"
      :column="formulaEditorColumn"
      :sample-row-id="formulaEditorState?.sampleRowId"
      @close="closeFormulaEditor"
      @apply="handleApplyFormula"
      @convert-to-text="handleConvertFormulaToText"
    />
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
  min-height: 36px;
  display: flex;
  align-items: stretch;
  gap: 2px;
  padding: 5px 10px 0;
  background-color: var(--bg-sidebar);
  border-bottom: 1px solid var(--border-subtle);
  overflow-x: auto;
  flex-shrink: 0;
}

.table-tab {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 5px 8px 5px 11px;
  border: 1px solid transparent;
  border-bottom: none;
  border-radius: 5px 5px 0 0;
  background: transparent;
  color: var(--text-secondary);
  font-size: 12px;
  white-space: nowrap;
  cursor: pointer;
  user-select: none;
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
  box-shadow: inset 0 1px 0 var(--accent-primary);
}

.tab-status-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  flex-shrink: 0;
}

.tab-status-dot.dot-ok {
  background-color: var(--status-success-text);
}

.tab-status-dot.dot-error {
  background-color: var(--status-error-text);
}

.tab-label {
  max-width: 220px;
  overflow: hidden;
  text-overflow: ellipsis;
}

.tab-pages {
  font-size: 11px;
  color: var(--text-muted);
}

.tab-issue-count {
  padding: 0 5px;
  border-radius: 999px;
  font-size: 10.5px;
  font-weight: 600;
  color: var(--status-error-text);
  background-color: var(--status-error-bg);
  border: 1px solid var(--status-error-border);
}

/* Botão fechar no padrão VS Code: aparece no hover ou na aba ativa */
.tab-close-btn {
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

.table-tab:hover .tab-close-btn,
.table-tab.is-active .tab-close-btn,
.tab-close-btn:focus-visible {
  opacity: 1;
}

.tab-close-btn:hover {
  background-color: var(--bg-surface-hover);
  color: var(--text-primary);
}

.no-table-open-state {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  padding: 32px;
  text-align: center;
}

.empty-table-icon {
  color: var(--text-muted);
}

.empty-table-title {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
  color: var(--text-primary);
}

.empty-table-copy {
  margin: 0;
  font-size: 12.5px;
  color: var(--text-secondary);
  max-width: 48ch;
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
  min-width: 154px;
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
  flex-shrink: 0;
}

.semantic-select {
  flex: 1;
  min-width: 78px;
  padding: 2px 5px;
  border-radius: 4px;
  border: 1px solid var(--border-subtle);
  background-color: var(--bg-input);
  color: var(--text-secondary);
  font-size: 11px;
}

.format-picker {
  position: relative;
  display: inline-flex;
  align-items: center;
}

.format-icon {
  position: absolute;
  left: 5px;
  color: var(--accent-text);
  pointer-events: none;
}

.format-select {
  width: 96px;
  padding: 2px 3px 2px 18px;
  border-radius: 4px;
  border: 1px solid var(--border-subtle);
  background-color: var(--bg-surface);
  color: var(--text-primary);
  font-size: 11px;
}

.data-row:nth-child(even) td {
  background-color: var(--bg-table-row-alt);
}

.data-row:hover td {
  background-color: var(--bg-surface-hover);
}

.data-row:hover .cell-index,
.data-row:hover .cell-page {
  color: var(--text-primary);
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

.cell-data.is-computed-cell {
  cursor: pointer;
}

.col-fx-pill {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 1px 6px;
  border-radius: 999px;
  border: 1px solid var(--accent-border);
  background-color: var(--accent-soft);
  color: var(--accent-text);
  font-size: 10.5px;
  font-weight: 700;
  font-family: var(--font-mono, monospace);
  cursor: pointer;
}

.col-fx-pill:hover {
  background-color: var(--accent-primary);
  color: var(--text-inverse, #ffffff);
}

.header-formula-row {
  display: flex;
  align-items: center;
  gap: 5px;
  margin-top: 6px;
}

.header-formula-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 7px;
  border-radius: 4px;
  border: 1px solid var(--border-subtle);
  background-color: var(--bg-surface);
  color: var(--text-primary);
  font-size: 11px;
  cursor: pointer;
}

.header-formula-btn:hover {
  border-color: var(--accent-primary);
  background-color: var(--accent-soft);
  color: var(--accent-text);
}

.header-formula-btn.is-recalc {
  color: var(--accent-text);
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

.table-tab-rename-input {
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

.table-tab-context-menu {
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

.table-tab-context-item {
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

.table-tab-context-item:hover {
  background-color: var(--accent-primary);
  color: var(--text-inverse, #ffffff);
}

.table-tab-context-separator {
  height: 1px;
  margin: 3px 4px;
  background-color: var(--border-subtle);
}

.table-tab-context-item.is-danger {
  color: var(--status-error-text);
}

.table-tab-context-item.is-danger:hover:not(:disabled) {
  background-color: var(--status-error-bg);
  color: var(--status-error-text);
}

.table-tab-context-item:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}
</style>
