import { defineStore } from 'pinia';
import { computed, ref } from 'vue';
import { auditTableColumns } from '../../data-validation/domain/validation-br.service';
import type { SemanticColumnType } from '../../data-validation/domain/cell-validation-issue.interface';
import type {
  ICacheEntrySummary,
  ICachedDocument,
} from '../../cache-storage/domain/cache-entry.interface';
import type { IExtractedTable } from '../../pdf-extraction/domain/extracted-table.interface';
import { getAppGateway } from '../../../shared/adapters/app-gateway.registry';

/**
 * Define os modos de filtragem de linhas na grade de revisão.
 */
export type RowFilterMode = 'all' | 'issues' | 'valid';

/**
 * Define a visualização ativa dentro da área principal de editor do workbench.
 */
export type ActiveEditorView = 'welcome' | 'table';

/**
 * Gerencia o estado do workspace de extração, cache recente, abas de tabelas e validação em tempo real.
 */
export const useWorkspaceStore = defineStore('table-workspace', () => {
  // Estado do shell e navegação do editor
  const activeView = ref<ActiveEditorView>('welcome');
  const sidebarVisible = ref<boolean>(true);
  const recentEntries = ref<ICacheEntrySummary[]>([]);
  const activeDocument = ref<ICachedDocument | null>(null);
  const activeTableId = ref<string | null>(null);

  // Estado de filtro, busca e feedback operacional
  const rowFilter = ref<RowFilterMode>('all');
  const searchQuery = ref<string>('');
  const isBusy = ref<boolean>(false);
  const statusBanner = ref<string | null>(null);

  // Tabela atualmente selecionada na barra de abas do documento
  const activeTable = computed<IExtractedTable | null>(() => {
    // Retorna nulo quando nenhum documento está aberto
    if (!activeDocument.value) {
      return null;
    }

    // Procura a tabela pelo ID ativo ou usa a primeira tabela disponível
    return (
      activeDocument.value.tables.find((table) => table.id === activeTableId.value) ??
      activeDocument.value.tables[0] ??
      null
    );
  });

  // Conjunto de grupos candidatos à mesclagem ainda não decididos pelo usuário
  const pendingMergeGroups = computed(() => {
    // Filtra grupos de tabelas compatíveis aguardando decisão explícita
    if (!activeDocument.value) {
      return [];
    }
    return activeDocument.value.mergeCandidates.filter((group) => !group.resolved);
  });

  // Mapa rápido de inconsistências indexado por "rowId::columnId" para consulta O(1) na grade
  const activeIssueMap = computed(() => {
    const map = new Map<string, IExtractedTable['issues'][number]>();
    if (!activeTable.value) {
      return map;
    }

    // Indexa cada inconsistência pela chave composta da célula
    for (const issue of activeTable.value.issues) {
      map.set(`${issue.rowId}::${issue.columnId}`, issue);
    }
    return map;
  });

  // Quantidade de linhas distintas que possuem pelo menos uma inconsistência na tabela ativa
  const rowsWithIssuesCount = computed<number>(() => {
    if (!activeTable.value) {
      return 0;
    }
    // Conta IDs únicos de linha presentes na lista de inconsistências
    return new Set(activeTable.value.issues.map((item) => item.rowId)).size;
  });

  // Linhas filtradas por status de validação e texto de busca
  const filteredRows = computed(() => {
    if (!activeTable.value) {
      return [];
    }

    // Pré-calcula o conjunto de linhas com inconsistências para filtragem imediata
    const issueRowIds = new Set(activeTable.value.issues.map((item) => item.rowId));
    const normalizedQuery = searchQuery.value.trim().toLowerCase();

    return activeTable.value.rows.filter((row) => {
      // Aplica o filtro de status (todas, apenas com erros ou apenas válidas)
      if (rowFilter.value === 'issues' && !issueRowIds.has(row.id)) {
        return false;
      }
      if (rowFilter.value === 'valid' && issueRowIds.has(row.id)) {
        return false;
      }

      // Aplica a busca textual livre sobre todas as células da linha
      if (normalizedQuery) {
        const matchesAnyCell = Object.values(row.cells).some((cellVal) =>
          cellVal.toLowerCase().includes(normalizedQuery),
        );
        if (!matchesAnyCell) {
          return false;
        }
      }

      return true;
    });
  });

  /**
   * Carrega a lista de documentos recentes persistidos em ~/.extract/.
   */
  async function loadRecentEntries(): Promise<void> {
    // Consulta a porta de entrada configurada para preencher Welcome e Sidebar
    recentEntries.value = await getAppGateway().listRecentEntries();
  }

  /**
   * Abre um documento existente a partir do cache local e exibe sua primeira tabela.
   */
  async function openCachedDocument(entryId: string): Promise<void> {
    // Sinaliza carregamento e busca o documento completo pelo adaptador
    isBusy.value = true;
    try {
      const document = await getAppGateway().loadCachedDocument(entryId);
      activeDocument.value = document;
      activeTableId.value = document.tables[0]?.id ?? null;
      activeView.value = 'table';
      rowFilter.value = 'all';
      searchQuery.value = '';
      statusBanner.value = `Carregado do cache local (${document.summary.cacheDirectoryPath}).`;
    } finally {
      isBusy.value = false;
    }
  }

  /**
   * Processa um arquivo PDF arrastado ou escolhido, armazena no cache ~/.extract e abre no workspace.
   */
  async function ingestPdfFile(fileName: string, sourcePath = ''): Promise<void> {
    // Inicia ingestão do PDF pela porta configurada
    isBusy.value = true;
    try {
      const document = await getAppGateway().ingestPdfFile(fileName, sourcePath);
      activeDocument.value = document;
      activeTableId.value = document.tables[0]?.id ?? null;
      activeView.value = 'table';
      rowFilter.value = 'all';
      searchQuery.value = '';
      await loadRecentEntries();
      statusBanner.value = `PDF "${fileName}" copiado para ${document.summary.cacheDirectoryPath} e extraído com sucesso.`;
    } finally {
      isBusy.value = false;
    }
  }

  /**
   * Reprocessa o PDF original guardado no cache local sob o perfil heurístico escolhido.
   */
  async function reprocessActiveDocument(
    profile: 'standard' | 'dense-columns' | 'loose-alignment',
  ): Promise<void> {
    // Interrompe quando não há documento ativo
    if (!activeDocument.value) {
      return;
    }

    // Dispara reprocessamento pela porta e atualiza o estado da tela
    isBusy.value = true;
    try {
      const updated = await getAppGateway().reprocessCachedDocument(
        activeDocument.value.summary.id,
        profile,
      );
      activeDocument.value = updated;
      activeTableId.value = updated.tables[0]?.id ?? null;
      await loadRecentEntries();
      statusBanner.value = `PDF reprocessado a partir do cache com o perfil "${profile}".`;
    } finally {
      isBusy.value = false;
    }
  }

  /**
   * Alterna a tela principal para a página Welcome estilo VS Code.
   */
  function showWelcomeView(): void {
    // Mantém o documento em aberto na aba para retorno rápido enquanto exibe a tela inicial
    activeView.value = 'welcome';
  }

  /**
   * Seleciona uma tabela específica dentro do documento ativo.
   */
  function selectTable(tableId: string): void {
    // Atualiza a aba ativa e garante visibilidade da grade tabular
    activeTableId.value = tableId;
    activeView.value = 'table';
  }

  /**
   * Unifica tabelas compatíveis (mesmas colunas na mesma ordem) em uma única tabela consolidada.
   */
  function mergeCompatibleTables(groupId: string): void {
    // Verifica se há documento e grupo candidato pendente
    if (!activeDocument.value) {
      return;
    }
    const group = activeDocument.value.mergeCandidates.find((item) => item.groupId === groupId);
    if (!group || group.tableIds.length < 2) {
      return;
    }

    // Coleta as tabelas pertencentes ao grupo na ordem original
    const matchingTables = activeDocument.value.tables.filter((table) =>
      group.tableIds.includes(table.id),
    );
    if (matchingTables.length < 2) {
      return;
    }

    // Combina linhas e faixa de páginas preservando as colunas da primeira tabela
    const primary = matchingTables[0];
    const combinedRows = matchingTables.flatMap((table) => table.rows);
    const startPage = Math.min(...matchingTables.map((table) => table.pageRange.start));
    const endPage = Math.max(...matchingTables.map((table) => table.pageRange.end));
    const mergedTable: IExtractedTable = {
      id: `${primary.id}-merged`,
      name: `${primary.name} (Unificada · ${matchingTables.length} tabelas)`,
      pageRange: { start: startPage, end: endPage },
      columns: primary.columns,
      rows: combinedRows,
      issues: auditTableColumns(primary.columns, combinedRows),
    };

    // Substitui as tabelas individuais pela tabela unificada e marca o grupo como resolvido
    const remainingTables = activeDocument.value.tables.filter(
      (table) => !group.tableIds.includes(table.id),
    );
    activeDocument.value.tables = [mergedTable, ...remainingTables];
    group.resolved = true;
    group.merged = true;
    activeTableId.value = mergedTable.id;
    syncDocumentSummaryCounts();
    statusBanner.value = `${matchingTables.length} tabelas compatíveis foram unificadas em "${mergedTable.name}".`;
  }

  /**
   * Mantém tabelas compatíveis separadas em abas individuais sem unificá-las.
   */
  function keepTablesSeparate(groupId: string): void {
    // Localiza o grupo candidato e marca a decisão como concluída
    if (!activeDocument.value) {
      return;
    }
    const group = activeDocument.value.mergeCandidates.find((item) => item.groupId === groupId);
    if (!group) {
      return;
    }
    group.resolved = true;
    group.merged = false;
    statusBanner.value = 'Tabelas mantidas separadas em abas individuais.';
  }

  /**
   * Atualiza o valor de uma célula editada inline e reexecuta a validação via validation-br imediatamente.
   */
  function updateCellValue(rowId: string, columnId: string, nextValue: string): void {
    // Garante que existe uma tabela ativa antes de alterar a célula
    const table = activeTable.value;
    if (!table) {
      return;
    }
    const targetRow = table.rows.find((row) => row.id === rowId);
    if (!targetRow) {
      return;
    }

    // Persiste o novo valor na célula e reaudita toda a tabela com validation-br
    targetRow.cells[columnId] = nextValue;
    table.issues = auditTableColumns(table.columns, table.rows);
    syncDocumentSummaryCounts();
  }

  /**
   * Aplica em lote um conjunto de alterações de células vindas do agente Antigravity (agy).
   */
  function applyAgentCellUpdates(
    updates: Array<{ rowId: string; columnId: string; nextValue: string }>,
  ): void {
    // Verifica se a tabela ativa está disponível para receber o patch
    const table = activeTable.value;
    if (!table) {
      return;
    }

    // Aplica cada célula modificada sobre as linhas correspondentes
    for (const update of updates) {
      const targetRow = table.rows.find((row) => row.id === update.rowId);
      if (targetRow) {
        targetRow.cells[update.columnId] = update.nextValue;
      }
    }

    // Reexecuta a validação completa após aplicar o patch do agente
    table.issues = auditTableColumns(table.columns, table.rows);
    syncDocumentSummaryCounts();
    statusBanner.value = `Alteração do agente aplicada (${updates.length} célula(s) atualizada(s) e revalidadas).`;
  }

  /**
   * Permite ao usuário reclassificar manualmente o tipo semântico de uma coluna e revalidar os dados.
   */
  function setColumnSemanticType(columnId: string, nextType: SemanticColumnType): void {
    // Localiza a coluna dentro da tabela ativa
    const table = activeTable.value;
    if (!table) {
      return;
    }
    const targetColumn = table.columns.find((col) => col.id === columnId);
    if (!targetColumn) {
      return;
    }

    // Atualiza o tipo semântico e recalcula as inconsistências da tabela
    targetColumn.semanticType = nextType;
    targetColumn.confidence = nextType === 'generic' ? 0 : 1;
    table.issues = auditTableColumns(table.columns, table.rows);
    syncDocumentSummaryCounts();
  }

  /**
   * Recalcula os totalizadores agregados do resumo do documento ativo e sincroniza a lista de recentes.
   */
  function syncDocumentSummaryCounts(): void {
    // Sai quando nenhum documento estiver carregado
    if (!activeDocument.value) {
      return;
    }

    // Recalcula contadores globais a partir das tabelas atuais
    const tables = activeDocument.value.tables;
    activeDocument.value.summary.tableCount = tables.length;
    activeDocument.value.summary.totalRows = tables.reduce((acc, tbl) => acc + tbl.rows.length, 0);
    activeDocument.value.summary.totalIssues = tables.reduce(
      (acc, tbl) => acc + tbl.issues.length,
      0,
    );

    // Atualiza o item correspondente na lista de recentes exibida na Sidebar e Welcome
    const idx = recentEntries.value.findIndex((item) => item.id === activeDocument.value?.summary.id);
    if (idx !== -1) {
      recentEntries.value[idx] = { ...activeDocument.value.summary };
    }
  }

  /**
   * Alterna a visibilidade da barra lateral Explorer estilo VS Code.
   */
  function toggleSidebar(): void {
    // Inverte o estado expandido/recolhido da barra lateral
    sidebarVisible.value = !sidebarVisible.value;
  }

  return {
    activeView,
    sidebarVisible,
    recentEntries,
    activeDocument,
    activeTableId,
    activeTable,
    pendingMergeGroups,
    activeIssueMap,
    rowsWithIssuesCount,
    filteredRows,
    rowFilter,
    searchQuery,
    isBusy,
    statusBanner,
    loadRecentEntries,
    openCachedDocument,
    ingestPdfFile,
    reprocessActiveDocument,
    showWelcomeView,
    selectTable,
    mergeCompatibleTables,
    keepTablesSeparate,
    updateCellValue,
    applyAgentCellUpdates,
    setColumnSemanticType,
    toggleSidebar,
  };
});
