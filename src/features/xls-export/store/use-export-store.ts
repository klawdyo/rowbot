import { defineStore } from 'pinia';
import { computed, ref, watch } from 'vue';
import type { IExtractedTable } from '../../pdf-extraction/domain/extracted-table.interface';
import { useWorkspaceStore } from '../../table-workspace/store/use-workspace-store';
import type {
  ExportRowScope,
  IExportColumnConfig,
  SpreadsheetExportFormat,
} from '../domain/export-options.interface';
import { getAppGateway } from '../../../shared/adapters/app-gateway.registry';

/**
 * Gerencia o drawer de exportação XLS/XLSX, cabeçalho opcional, seleção e reordenação de colunas.
 */
export const useExportStore = defineStore('xls-export', () => {
  // Estado de abertura e configuração da exportação (.xlsx OpenXML)
  const isOpen = ref<boolean>(false);
  const activeTableId = ref<string | null>(null);
  const isRestoringPreferences = ref<boolean>(false);
  const format = ref<SpreadsheetExportFormat>('xlsx');
  const exportScope = ref<'active-table' | 'all-tables'>('active-table');
  const includeHeader = ref<boolean>(true);
  const rowScope = ref<ExportRowScope>('all');
  const columns = ref<IExportColumnConfig[]>([]);
  const isExporting = ref<boolean>(false);
  const lastExportFeedback = ref<string | null>(null);

  /**
   * Persiste imediatamente as preferências atuais na tabela ativa e no working-state.json.
   */
  function persistCurrentPreferences(): void {
    if (isRestoringPreferences.value || !activeTableId.value) {
      return;
    }
    const workspaceStore = useWorkspaceStore();
    workspaceStore.saveTableExportPreferences(activeTableId.value, {
      includeHeader: includeHeader.value,
      rowScope: rowScope.value,
      columns: columns.value.map((col) => ({
        columnId: col.columnId,
        included: col.included,
      })),
    });
  }

  // Persiste automaticamente (síncrono) quando o usuário alternar cabeçalho ou filtro de linhas
  watch(
    [includeHeader, rowScope],
    () => {
      persistCurrentPreferences();
    },
    { flush: 'sync' },
  );

  // Lista apenas das colunas selecionadas na ordem exata de saída
  const selectedColumns = computed(() => {
    // Filtra colunas marcadas preservando o índice de reordenação
    return columns.value.filter((col) => col.included);
  });

  /**
   * Abre o drawer de exportação restaurando preferências salvas da tabela (ou padrões quando ausentes).
   */
  function openDrawerForTable(table: IExtractedTable): void {
    isRestoringPreferences.value = true;
    activeTableId.value = table.id;

    const saved = table.exportPreferences;
    if (saved) {
      includeHeader.value = saved.includeHeader;
      rowScope.value = saved.rowScope;

      // Reconcilia colunas salvas com as colunas atuais da tabela (preservando ordem e novos campos)
      const byId = new Map(table.columns.map((c) => [c.id, c]));
      const reconciled: IExportColumnConfig[] = [];
      const seenIds = new Set<string>();

      for (const savedCol of saved.columns) {
        const current = byId.get(savedCol.columnId);
        if (current && !seenIds.has(current.id)) {
          reconciled.push({
            columnId: current.id,
            header: current.header,
            semanticType: current.semanticType,
            included: savedCol.included,
          });
          seenIds.add(current.id);
        }
      }

      for (const col of table.columns) {
        if (!seenIds.has(col.id)) {
          reconciled.push({
            columnId: col.id,
            header: col.header,
            semanticType: col.semanticType,
            included: true,
          });
        }
      }

      columns.value = reconciled;
    } else {
      includeHeader.value = true;
      rowScope.value = 'all';
      columns.value = table.columns.map((col) => ({
        columnId: col.id,
        header: col.header,
        semanticType: col.semanticType,
        included: true,
      }));
    }

    lastExportFeedback.value = null;
    isOpen.value = true;
    isRestoringPreferences.value = false;
  }

  /**
   * Fecha o drawer lateral de exportação.
   */
  function closeDrawer(): void {
    // Oculta o painel de exportação
    isOpen.value = false;
  }

  /**
   * Alterna a inclusão de uma coluna específica na planilha exportada.
   */
  function toggleColumnIncluded(columnId: string): void {
    // Localiza a coluna e inverte sua marcação de exportação
    const target = columns.value.find((col) => col.columnId === columnId);
    if (target) {
      target.included = !target.included;
      persistCurrentPreferences();
    }
  }

  /**
   * Seleciona todas as colunas ou apenas as colunas semânticas identificadas (Email, CPF, Telefone).
   */
  function applyColumnPreset(preset: 'all' | 'semantic-only'): void {
    // Atualiza a seleção de cada coluna de acordo com o preset escolhido
    for (const col of columns.value) {
      col.included =
        preset === 'all'
          ? true
          : col.semanticType === 'email' ||
            col.semanticType === 'cpf' ||
            col.semanticType === 'phone';
    }
    persistCurrentPreferences();
  }

  /**
   * Move uma coluna uma posição acima ou abaixo na ordem final de exportação.
   */
  function moveColumnByOffset(index: number, offset: -1 | 1): void {
    // Calcula o índice de destino e protege contra limites inválidos
    const targetIndex = index + offset;
    if (targetIndex < 0 || targetIndex >= columns.value.length) {
      return;
    }

    // Reordena o array de forma imutável para reatividade previsível no Vue
    const nextOrder = [...columns.value];
    const [moved] = nextOrder.splice(index, 1);
    nextOrder.splice(targetIndex, 0, moved);
    columns.value = nextOrder;
    persistCurrentPreferences();
  }

  /**
   * Reordena uma coluna a partir de uma operação de drag-and-drop entre dois índices.
   */
  function reorderColumn(fromIndex: number, toIndex: number): void {
    // Ignora movimentos inválidos ou para a mesma posição
    if (
      fromIndex === toIndex ||
      fromIndex < 0 ||
      toIndex < 0 ||
      fromIndex >= columns.value.length ||
      toIndex >= columns.value.length
    ) {
      return;
    }

    // Move o elemento da posição de origem para a posição de destino
    const nextOrder = [...columns.value];
    const [moved] = nextOrder.splice(fromIndex, 1);
    nextOrder.splice(toIndex, 0, moved);
    columns.value = nextOrder;
    persistCurrentPreferences();
  }

  /**
   * Executa a exportação de uma única tabela ou de todas as tabelas do arquivo em abas .xlsx.
   */
  async function executeExport(
    table: IExtractedTable,
    allTablesInFile?: IExtractedTable[],
    sourceFileName?: string,
  ): Promise<void> {
    if (exportScope.value === 'all-tables' && allTablesInFile && allTablesInFile.length > 0) {
      isExporting.value = true;
      try {
        const result = await getAppGateway().exportAllTablesSpreadsheet(
          sourceFileName || table.name,
          allTablesInFile,
          {
            includeHeader: includeHeader.value,
            rowScope: rowScope.value,
          },
        );
        const headerLabel = includeHeader.value ? 'com cabeçalho' : 'sem cabeçalho';
        lastExportFeedback.value = `Planilha XLSX gerada com ${result.sheetCount} aba(s) (${result.exportedRows} linhas, ${headerLabel}) em ${result.filePath}.`;
      } finally {
        isExporting.value = false;
      }
      return;
    }

    // Impede exportação sem colunas selecionadas no modo tabela única
    if (selectedColumns.value.length === 0) {
      lastExportFeedback.value = 'Selecione pelo menos uma coluna antes de exportar.';
      return;
    }

    // Chama o adaptador de exportação com as opções atuais e exibe erro caso a gravação falhe
    isExporting.value = true;
    try {
      const result = await getAppGateway().exportSpreadsheet(table, {
        format: format.value,
        includeHeader: includeHeader.value,
        rowScope: rowScope.value,
        columns: columns.value,
      });
      const headerLabel = includeHeader.value ? 'com cabeçalho' : 'sem cabeçalho';
      lastExportFeedback.value = `Planilha ${format.value.toUpperCase()} gerada (${result.exportedRows} linhas, ${selectedColumns.value.length} colunas, ${headerLabel}) em ${result.filePath}.`;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      lastExportFeedback.value = `Erro ao exportar planilha: ${message}`;
    } finally {
      isExporting.value = false;
    }
  }

  return {
    isOpen,
    format,
    exportScope,
    includeHeader,
    rowScope,
    columns,
    selectedColumns,
    isExporting,
    lastExportFeedback,
    openDrawerForTable,
    closeDrawer,
    toggleColumnIncluded,
    applyColumnPreset,
    moveColumnByOffset,
    reorderColumn,
    executeExport,
  };
});
