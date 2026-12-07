import { defineStore } from 'pinia';
import { computed, ref } from 'vue';
import type { SemanticColumnType } from '../../data-validation/domain/cell-validation-issue.interface';
import type {
  ColumnFormatMode,
  IColumnFormatExecutionResult,
} from '../../data-validation/domain/column-format-mode.interface';
import {
  applyComputedColumnTransform,
  convertComputedColumnToText,
  recalculateComputedColumn,
  type IComputedTransformResult,
} from '../../data-validation/domain/computed-column-transform.service';
import { applyDeterministicFormatToColumn } from '../../data-validation/domain/deterministic-column-formatter.service';
import {
  addColumnToTable,
  removeColumnFromTable,
  type IAddColumnOptions,
} from '../../data-validation/domain/table-column-operations.service';
import { auditTableColumns } from '../../data-validation/domain/validation-br.service';
import type {
  IAttachedProjectFile,
  ICacheEntrySummary,
  ICachedDocument,
} from '../../cache-storage/domain/cache-entry.interface';
import type {
  IExtractedTable,
  ITableExportPreferences,
} from '../../pdf-extraction/domain/extracted-table.interface';
import type { IExtractProjectSummary } from '../../projects/domain/extract-project.interface';
import { getAppGateway } from '../../../shared/adapters/app-gateway.registry';

/**
 * Define os modos de filtragem de linhas na grade de revisão.
 */
export type RowFilterMode = 'all' | 'issues' | 'valid';

/**
 * Define a visualização ativa dentro da área principal do workbench.
 */
export type ActiveEditorView = 'welcome' | 'table';

/**
 * Gerencia múltiplos projetos (PDFs) abertos na Title Bar, abas fecháveis de tabelas, validação e persistência.
 */
export const useWorkspaceStore = defineStore('table-workspace', () => {
  // Nível 1: Projetos (PDFs) abertos simultaneamente e projeto ativo atual
  const openDocuments = ref<ICachedDocument[]>([]);
  const activeDocumentId = ref<string | null>(null);
  const activeView = ref<ActiveEditorView>('welcome');
  const sidebarVisible = ref<boolean>(true);
  const recentProjects = ref<IExtractProjectSummary[]>([]);

  // Nível 2: Controle individual de quais abas de tabela estão abertas em cada projeto
  const openTableIdsByDoc = ref<Record<string, string[]>>({});
  const activeTableIdByDoc = ref<Record<string, string | null>>({});

  // Estado de filtro, busca e feedback operacional
  const rowFilter = ref<RowFilterMode>('all');
  const searchQuery = ref<string>('');
  const isBusy = ref<boolean>(false);
  const statusBanner = ref<string | null>(null);

  // Documento (projeto PDF) atualmente em foco na Title Bar
  const activeDocument = computed<ICachedDocument | null>(() => {
    // Retorna nulo quando nenhum projeto está selecionado
    if (!activeDocumentId.value) {
      return null;
    }
    return openDocuments.value.find((doc) => doc.summary.id === activeDocumentId.value) ?? null;
  });

  // Lista de arquivos PDF pertencentes ao projeto ativo (compatível com projetos de 1 ou vários PDFs)
  const activeProjectFiles = computed<IAttachedProjectFile[]>(() => {
    const doc = activeDocument.value;
    if (!doc) {
      return [];
    }
    if (doc.attachedFiles && doc.attachedFiles.length > 0) {
      return doc.attachedFiles;
    }
    return [
      {
        summary: {
          fileId: doc.summary.id,
          fileName: doc.summary.fileName,
          sourcePath: doc.summary.sourcePath,
          cachedPdfPath: doc.summary.cacheDirectoryPath,
          addedAt: doc.summary.analyzedAt,
          tableCount: doc.tables.length,
          totalRows: doc.summary.totalRows,
          totalIssues: doc.summary.totalIssues,
        },
        diagnostics: doc.diagnostics,
        tableIds: doc.tables.map((tbl) => tbl.id),
      },
    ];
  });

  // Lista de tabelas atualmente abertas como abas no nível 2 do projeto ativo
  const openTablesForActiveDoc = computed<IExtractedTable[]>(() => {
    const doc = activeDocument.value;
    if (!doc) {
      return [];
    }
    const openIds = openTableIdsByDoc.value[doc.summary.id] ?? [];
    return openIds
      .map((id) => doc.tables.find((tbl) => tbl.id === id))
      .filter((tbl): tbl is IExtractedTable => Boolean(tbl));
  });

  // Identificador da tabela em foco no projeto ativo
  const activeTableId = computed<string | null>(() => {
    const doc = activeDocument.value;
    if (!doc) {
      return null;
    }
    return activeTableIdByDoc.value[doc.summary.id] ?? null;
  });

  // Tabela atualmente em foco na grade principal
  const activeTable = computed<IExtractedTable | null>(() => {
    const doc = activeDocument.value;
    const focusedId = activeTableId.value;
    if (!doc || !focusedId) {
      return null;
    }
    return doc.tables.find((table) => table.id === focusedId) ?? null;
  });

  // Grupos de tabelas compatíveis aguardando decisão explícita de unificação
  const pendingMergeGroups = computed(() => {
    if (!activeDocument.value) {
      return [];
    }
    return activeDocument.value.mergeCandidates.filter((group) => !group.resolved);
  });

  // Mapa rápido de inconsistências indexado por "rowId::columnId"
  const activeIssueMap = computed(() => {
    const map = new Map<string, IExtractedTable['issues'][number]>();
    if (!activeTable.value) {
      return map;
    }
    for (const issue of activeTable.value.issues) {
      map.set(`${issue.rowId}::${issue.columnId}`, issue);
    }
    return map;
  });

  // Quantidade de linhas distintas com inconsistências na tabela ativa
  const rowsWithIssuesCount = computed<number>(() => {
    if (!activeTable.value) {
      return 0;
    }
    return new Set(activeTable.value.issues.map((item) => item.rowId)).size;
  });

  // Linhas filtradas por status de validação e texto de busca
  const filteredRows = computed(() => {
    if (!activeTable.value) {
      return [];
    }

    const issueRowIds = new Set(activeTable.value.issues.map((item) => item.rowId));
    const normalizedQuery = searchQuery.value.trim().toLowerCase();

    return activeTable.value.rows.filter((row) => {
      if (rowFilter.value === 'issues' && !issueRowIds.has(row.id)) {
        return false;
      }
      if (rowFilter.value === 'valid' && issueRowIds.has(row.id)) {
        return false;
      }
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
   * Registra ou substitui um documento na lista de projetos abertos na Title Bar e inicializa suas abas de tabela.
   */
  function attachOpenedDocument(document: ICachedDocument): void {
    const docId = document.summary.id;
    const existingIndex = openDocuments.value.findIndex((item) => item.summary.id === docId);

    // Atualiza o documento se já estiver aberto ou adiciona nova aba de projeto na Title Bar
    if (existingIndex !== -1) {
      openDocuments.value[existingIndex] = document;
    } else {
      openDocuments.value.push(document);
    }

    // Abre todas as tabelas do projeto como abas no nível 2 e seleciona a primeira
    openTableIdsByDoc.value[docId] = document.tables.map((tbl) => tbl.id);
    activeTableIdByDoc.value[docId] = document.tables[0]?.id ?? null;
    activeDocumentId.value = docId;
    activeView.value = 'table';
    rowFilter.value = 'all';
    searchQuery.value = '';
  }

  /**
   * Persiste imediatamente o working-state.json do projeto ativo no repositório configurado.
   */
  function persistActiveDocument(): void {
    const doc = activeDocument.value;
    if (!doc) {
      return;
    }

    // Envia clone simples sem proxies reativos do Vue para compatibilidade com IPC do Electron
    const plainSnapshot = JSON.parse(JSON.stringify(doc)) as ICachedDocument;
    void getAppGateway().saveWorkingState(plainSnapshot);
  }

  /**
   * Carrega a lista de projetos salvos em ~/.extract/projects-index.json.
   */
  async function loadRecentEntries(): Promise<void> {
    const gateway = getAppGateway();
    recentProjects.value = await gateway.listProjects();
  }

  /**
   * Converte um IExtractProject persistido em um ICachedDocument pronto para exibição nas abas do workspace.
   */
  function mapProjectToDocument(project: import('../../projects/domain/extract-project.interface').IExtractProject): ICachedDocument {
    const attachedFiles: IAttachedProjectFile[] = [];
    const combinedTables: IExtractedTable[] = [];

    for (const fileRecord of project.files) {
      const prefix = fileRecord.summary.fileId;
      const baseName = fileRecord.summary.fileName.replace(/\.(pdf|xlsx|xls|csv)$/i, '');
      const stampedTables = fileRecord.tables.map((tbl, idx) => ({
        ...tbl,
        id: tbl.id.startsWith(prefix) ? tbl.id : `${prefix}-${tbl.id}-${idx + 1}`,
        name: tbl.name.includes(baseName) ? tbl.name : `${baseName} · ${tbl.name}`,
      }));

      combinedTables.push(...stampedTables);
      attachedFiles.push({
        summary: {
          ...fileRecord.summary,
          tableCount: stampedTables.length,
        },
        diagnostics: fileRecord.diagnostics,
        tableIds: stampedTables.map((tbl) => tbl.id),
      });
    }

    const firstFile = project.files[0];
    return {
      projectId: project.summary.projectId,
      summary: {
        id: project.summary.projectId,
        fileName: project.summary.name,
        sourcePath: project.summary.projectDirectoryPath,
        cacheDirectoryPath: project.summary.projectDirectoryPath,
        analyzedAt: project.summary.updatedAt,
        tableCount: combinedTables.length,
        totalRows: combinedTables.reduce((acc, tbl) => acc + tbl.rows.length, 0),
        totalIssues: combinedTables.reduce((acc, tbl) => acc + tbl.issues.length, 0),
      },
      diagnostics: firstFile?.diagnostics ?? {
        totalPages: 0,
        repeatedHeadersRemoved: 0,
        discardedTextBlocks: 0,
        heuristicProfile: 'standard',
      },
      tables: combinedTables,
      mergeCandidates: firstFile?.mergeCandidates ?? [],
      attachedFiles,
    };
  }

  /**
   * Abre um projeto salvo em ~/.extract/projects/ na Title Bar com todos os seus arquivos e tabelas.
   */
  async function openProject(projectId: string): Promise<void> {
    // Se o projeto já está aberto na Title Bar, apenas alterna o foco para ele
    const alreadyOpen = openDocuments.value.find(
      (doc) => doc.projectId === projectId || doc.summary.id === projectId,
    );
    if (alreadyOpen) {
      activeDocumentId.value = alreadyOpen.summary.id;
      activeView.value = 'table';
      return;
    }

    isBusy.value = true;
    try {
      const project = await getAppGateway().loadProject(projectId);
      const projectDocument = mapProjectToDocument(project);

      attachOpenedDocument(projectDocument);
      statusBanner.value = `Projeto "${project.summary.name}" aberto (${project.files.length} arquivo(s), ${projectDocument.tables.length} tabela(s)).`;
    } finally {
      isBusy.value = false;
    }
  }

  /**
   * Processa um ou vários arquivos (PDF, Excel ou CSV) e cria um único projeto unificado na Title Bar.
   */
  async function ingestFiles(
    files: Array<{ fileName: string; sourcePath: string }>,
  ): Promise<void> {
    if (files.length === 0) {
      return;
    }
    isBusy.value = true;
    try {
      const project = await getAppGateway().ingestFilesAsProject(files);
      const projectDocument = mapProjectToDocument(project);
      attachOpenedDocument(projectDocument);
      await loadRecentEntries();
      statusBanner.value = `Projeto "${project.summary.name}" criado com ${project.files.length} arquivo(s) e ${projectDocument.tables.length} tabela(s).`;
    } finally {
      isBusy.value = false;
    }
  }

  /**
   * Adiciona múltiplos arquivos de uma vez ao projeto atualmente aberto sem criar um novo projeto.
   */
  async function addFilesToActiveProject(
    files: Array<{ fileName: string; sourcePath: string }>,
  ): Promise<void> {
    if (files.length === 0) {
      return;
    }
    if (!activeDocument.value) {
      await ingestFiles(files);
      return;
    }

    for (const file of files) {
      await addPdfToActiveProject(file.fileName, file.sourcePath);
    }
    await loadRecentEntries();
  }

  /**
   * Renomeia o projeto aberto (e seu registro em ~/.extract/projects/) sem alterar os arquivos originais.
   */
  async function renameProject(docId: string, newName: string): Promise<void> {
    const cleanName = newName.trim();
    if (!cleanName) {
      return;
    }
    const targetDoc = openDocuments.value.find(
      (doc) => doc.summary.id === docId || doc.projectId === docId,
    );
    const projectId = targetDoc?.projectId ?? docId;
    const previousName = targetDoc?.summary.fileName;

    // Atualiza temporariamente o nome exibido na aba para resposta imediata na interface
    if (targetDoc) {
      targetDoc.summary.fileName = cleanName;
    }

    const isProject =
      Boolean(targetDoc?.projectId) ||
      recentProjects.value.some((proj) => proj.projectId === projectId);

    try {
      // Persiste o novo nome no manifesto do projeto ou no estado do documento legado
      if (isProject) {
        await getAppGateway().renameProject(projectId, cleanName);
        await loadRecentEntries();
      } else if (targetDoc) {
        persistActiveDocument();
      }
      statusBanner.value = `Projeto renomeado para "${cleanName}".`;
    } catch (error) {
      // Restaura o nome anterior e sincroniza recentes caso a persistência em disco falhe
      if (targetDoc && previousName !== undefined) {
        targetDoc.summary.fileName = previousName;
      }
      await loadRecentEntries().catch(() => undefined);
      const message = error instanceof Error ? error.message : String(error);
      statusBanner.value = `Não foi possível renomear o projeto: ${message}`;
    }
  }

  /**
   * Renomeia um arquivo dentro do projeto ativo e atualiza o índice em disco.
   */
  async function renameProjectFile(fileId: string, newFileName: string): Promise<void> {
    const cleanName = newFileName.trim();
    const doc = activeDocument.value;
    if (!cleanName || !doc) {
      return;
    }

    const targetFile = doc.attachedFiles?.find((file) => file.summary.fileId === fileId);
    if (!targetFile) {
      return;
    }

    targetFile.summary.fileName = cleanName;

    if (doc.projectId) {
      await getAppGateway().renameProjectFile(doc.projectId, fileId, cleanName);
      await loadRecentEntries();
    } else {
      persistActiveDocument();
    }
    statusBanner.value = `Arquivo renomeado para "${cleanName}".`;
  }

  /**
   * Remove um arquivo e suas tabelas do projeto ativo, atualizando abas abertas e índice em disco.
   */
  async function removeProjectFile(fileId: string): Promise<void> {
    const doc = activeDocument.value;
    if (!doc || !doc.attachedFiles) {
      return;
    }

    const targetFile = doc.attachedFiles.find((file) => file.summary.fileId === fileId);
    if (!targetFile) {
      return;
    }

    const removedTableIds = new Set(targetFile.tableIds);
    doc.attachedFiles = doc.attachedFiles.filter((file) => file.summary.fileId !== fileId);
    doc.tables = doc.tables.filter((tbl) => !removedTableIds.has(tbl.id));

    const openIds = (openTableIdsByDoc.value[doc.summary.id] ?? []).filter(
      (id) => !removedTableIds.has(id),
    );
    openTableIdsByDoc.value[doc.summary.id] = openIds;

    if (removedTableIds.has(activeTableIdByDoc.value[doc.summary.id] ?? '')) {
      activeTableIdByDoc.value[doc.summary.id] = openIds[0] ?? doc.tables[0]?.id ?? null;
    }

    syncDocumentSummaryCounts();

    if (doc.projectId) {
      await getAppGateway().removeProjectFile(doc.projectId, fileId);
      await loadRecentEntries();
    } else {
      persistActiveDocument();
    }
    statusBanner.value = `Arquivo "${targetFile.summary.fileName}" removido do projeto.`;
  }

  /**
   * Renomeia uma tabela específica dentro do projeto ativo e persiste em working-state.json.
   */
  function renameTable(tableId: string, newTableName: string): void {
    const cleanName = newTableName.trim();
    const doc = activeDocument.value;
    if (!cleanName || !doc) {
      return;
    }

    const targetTable = doc.tables.find((tbl) => tbl.id === tableId);
    if (!targetTable) {
      return;
    }

    targetTable.name = cleanName;
    persistActiveDocument();
    statusBanner.value = `Tabela renomeada para "${cleanName}".`;
  }

  /**
   * Exclui um projeto salvo em ~/.extract/projects/, fecha sua aba se estiver aberta e atualiza Recentes.
   */
  async function deleteProject(projectId: string): Promise<void> {
    await getAppGateway().deleteProject(projectId);
    const openMatch = openDocuments.value.find(
      (doc) => doc.projectId === projectId || doc.summary.id === projectId,
    );
    if (openMatch) {
      closeProjectTab(openMatch.summary.id);
    }
    await loadRecentEntries();
    statusBanner.value = 'Projeto removido do histórico.';
  }

  /**
   * Abre o arquivo original salvo dentro de um projeto no visualizador padrão do sistema.
   */
  async function openProjectFile(projectId: string, fileId: string): Promise<void> {
    await getAppGateway().openProjectFile(projectId, fileId);
  }

  /**
   * Anexa um arquivo PDF adicional dentro do projeto ativo sem perder as tabelas dos PDFs anteriores.
   */
  async function addPdfToActiveProject(fileName: string, sourcePath = ''): Promise<void> {
    const doc = activeDocument.value;
    if (!doc) {
      await ingestFiles([{ fileName, sourcePath: sourcePath || fileName }]);
      return;
    }

    isBusy.value = true;
    try {
      // Garante que o arquivo original do projeto esteja registrado na lista attachedFiles
      if (!doc.attachedFiles || doc.attachedFiles.length === 0) {
        doc.attachedFiles = [
          {
            summary: {
              fileId: doc.summary.id,
              fileName: doc.summary.fileName,
              sourcePath: doc.summary.sourcePath,
              cachedPdfPath: doc.summary.cacheDirectoryPath,
              addedAt: doc.summary.analyzedAt,
              tableCount: doc.tables.length,
              totalRows: doc.summary.totalRows,
              totalIssues: doc.summary.totalIssues,
            },
            diagnostics: doc.diagnostics,
            tableIds: doc.tables.map((tbl) => tbl.id),
          },
        ];
      }

      // Extrai e persiste o novo PDF dentro de ~/.extract/projects/
      const result = await getAppGateway().addPdfToProject(
        doc.projectId ?? '',
        doc.summary.fileName.replace(/\.pdf$/i, ''),
        fileName,
        sourcePath,
      );
      doc.projectId = result.projectId;

      // Gera IDs únicos para evitar colisões entre tabelas de PDFs diferentes do mesmo projeto
      const filePrefix = result.addedFile.summary.fileId;
      const stampedTables = result.addedFile.tables.map((tbl, idx) => ({
        ...tbl,
        id: tbl.id.startsWith(filePrefix) ? tbl.id : `${filePrefix}-${tbl.id}-${idx + 1}`,
        name: tbl.name.includes(fileName.replace(/\.pdf$/i, ''))
          ? tbl.name
          : `${fileName.replace(/\.pdf$/i, '')} · ${tbl.name}`,
      }));

      // Anexa tabelas e metadados do arquivo ao projeto ativo
      doc.tables = [...doc.tables, ...stampedTables];
      doc.attachedFiles.push({
        summary: {
          ...result.addedFile.summary,
          tableCount: stampedTables.length,
        },
        diagnostics: result.addedFile.diagnostics,
        tableIds: stampedTables.map((tbl) => tbl.id),
      });

      // Abre as novas abas de tabela e foca a primeira tabela do PDF recém-adicionado
      const docId = doc.summary.id;
      const existingOpen = openTableIdsByDoc.value[docId] ?? [];
      openTableIdsByDoc.value[docId] = [...existingOpen, ...stampedTables.map((tbl) => tbl.id)];
      if (stampedTables[0]) {
        activeTableIdByDoc.value[docId] = stampedTables[0].id;
      }

      syncDocumentSummaryCounts();
      persistActiveDocument();
      statusBanner.value = `PDF "${fileName}" adicionado ao projeto (${stampedTables.length} tabela(s) extraída(s)).`;
    } finally {
      isBusy.value = false;
    }
  }

  /**
   * Foca a primeira tabela pertencente a um arquivo PDF específico listado na sidebar do projeto.
   */
  function focusProjectFile(fileId: string): void {
    const fileEntry = activeProjectFiles.value.find((file) => file.summary.fileId === fileId);
    if (!fileEntry || fileEntry.tableIds.length === 0) {
      return;
    }
    selectTable(fileEntry.tableIds[0]);
  }

  /**
   * Reprocessa o PDF original guardado no cache local sob o perfil heurístico escolhido.
   */
  async function reprocessActiveDocument(
    profile: 'standard' | 'dense-columns' | 'loose-alignment',
  ): Promise<void> {
    if (!activeDocument.value) {
      return;
    }

    isBusy.value = true;
    try {
      const updated = await getAppGateway().reprocessCachedDocument(
        activeDocument.value.summary.id,
        profile,
      );
      attachOpenedDocument(updated);
      await loadRecentEntries();
      statusBanner.value = `Arquivo reprocessado a partir do cache com o perfil "${profile}".`;
    } finally {
      isBusy.value = false;
    }
  }

  /**
   * Ativa uma aba de projeto já aberta na Title Bar.
   */
  function activateProjectTab(entryId: string): void {
    // Garante que o projeto existe na lista de abertos antes de focar
    const exists = openDocuments.value.some((doc) => doc.summary.id === entryId);
    if (!exists) {
      return;
    }
    activeDocumentId.value = entryId;
    activeView.value = 'table';
    rowFilter.value = 'all';
    searchQuery.value = '';
  }

  /**
   * Fecha uma aba de projeto da Title Bar; retorna à tela Welcome quando o último projeto for fechado.
   */
  function closeProjectTab(entryId: string): void {
    const index = openDocuments.value.findIndex((doc) => doc.summary.id === entryId);
    if (index === -1) {
      return;
    }

    // Remove o projeto e limpa o rastreamento de abas de tabela dele
    openDocuments.value.splice(index, 1);
    delete openTableIdsByDoc.value[entryId];
    delete activeTableIdByDoc.value[entryId];

    // Se fechou o projeto ativo, seleciona o vizinho ou exibe a tela Welcome quando não houver nenhum aberto
    if (activeDocumentId.value === entryId) {
      const fallbackDoc = openDocuments.value[index] ?? openDocuments.value[index - 1] ?? null;
      if (fallbackDoc) {
        activeDocumentId.value = fallbackDoc.summary.id;
        activeView.value = 'table';
      } else {
        activeDocumentId.value = null;
        activeView.value = 'welcome';
      }
    }
  }

  /**
   * Fecha todos os projetos abertos retornando à tela inicial (Welcome).
   */
  function closeAllProjectTabs(): void {
    openDocuments.value = [];
    openTableIdsByDoc.value = {};
    activeTableIdByDoc.value = {};
    activeDocumentId.value = null;
    activeView.value = 'welcome';
  }

  /**
   * Exibe a tela inicial (Welcome) para abrir um projeto existente ou iniciar um novo PDF.
   */
  function showWelcomeView(): void {
    activeView.value = 'welcome';
  }

  /**
   * Seleciona (e reabre, se estiver fechada) uma tabela do projeto ativo no nível 2.
   */
  function selectTable(tableId: string): void {
    const doc = activeDocument.value;
    if (!doc) {
      return;
    }
    const docId = doc.summary.id;
    const openIds = openTableIdsByDoc.value[docId] ?? [];
    if (!openIds.includes(tableId)) {
      openTableIdsByDoc.value[docId] = [...openIds, tableId];
    }
    activeTableIdByDoc.value[docId] = tableId;
    activeView.value = 'table';
  }

  /**
   * Fecha uma aba individual de tabela no nível 2 do projeto ativo (suporta botão X e clique do scroll).
   */
  function closeTableTab(tableId: string): void {
    const doc = activeDocument.value;
    if (!doc) {
      return;
    }
    const docId = doc.summary.id;
    const openIds = openTableIdsByDoc.value[docId] ?? [];
    const index = openIds.indexOf(tableId);
    if (index === -1) {
      return;
    }

    // Remove a tabela da barra de abas abertas e escolhe a vizinha (ou null se todas foram fechadas)
    const nextOpenIds = openIds.filter((id) => id !== tableId);
    openTableIdsByDoc.value[docId] = nextOpenIds;

    if (activeTableIdByDoc.value[docId] === tableId) {
      activeTableIdByDoc.value[docId] = nextOpenIds[index] ?? nextOpenIds[index - 1] ?? null;
    }
  }

  /**
   * Reabre todas as abas de tabela do projeto ativo de uma só vez.
   */
  function reopenAllTableTabs(): void {
    const doc = activeDocument.value;
    if (!doc) {
      return;
    }
    const docId = doc.summary.id;
    openTableIdsByDoc.value[docId] = doc.tables.map((tbl) => tbl.id);
    activeTableIdByDoc.value[docId] = doc.tables[0]?.id ?? null;
  }

  /**
   * Unifica tabelas compatíveis em uma única tabela consolidada e persiste o novo estado.
   */
  function mergeCompatibleTables(groupId: string): void {
    const doc = activeDocument.value;
    if (!doc) {
      return;
    }
    const group = doc.mergeCandidates.find((item) => item.groupId === groupId);
    if (!group || group.tableIds.length < 2) {
      return;
    }

    const matchingTables = doc.tables.filter((table) => group.tableIds.includes(table.id));
    if (matchingTables.length < 2) {
      return;
    }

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

    const remainingTables = doc.tables.filter((table) => !group.tableIds.includes(table.id));
    doc.tables = [mergedTable, ...remainingTables];
    group.resolved = true;
    group.merged = true;

    // Atualiza abas abertas substituindo as individuais pela unificada
    const docId = doc.summary.id;
    const prevOpen = (openTableIdsByDoc.value[docId] ?? []).filter(
      (id) => !group.tableIds.includes(id),
    );
    openTableIdsByDoc.value[docId] = [mergedTable.id, ...prevOpen];
    activeTableIdByDoc.value[docId] = mergedTable.id;

    syncDocumentSummaryCounts();
    persistActiveDocument();
    statusBanner.value = `${matchingTables.length} tabelas compatíveis foram unificadas em "${mergedTable.name}".`;
  }

  /**
   * Mantém tabelas compatíveis separadas em abas individuais e salva a decisão no working-state.json.
   */
  function keepTablesSeparate(groupId: string): void {
    const doc = activeDocument.value;
    if (!doc) {
      return;
    }
    const group = doc.mergeCandidates.find((item) => item.groupId === groupId);
    if (!group) {
      return;
    }
    group.resolved = true;
    group.merged = false;
    persistActiveDocument();
    statusBanner.value = 'Tabelas mantidas separadas em abas individuais.';
  }

  /**
   * Atualiza uma célula editada inline, revalida imediatamente e persiste no arquivo extraído (working-state.json).
   */
  function updateCellValue(rowId: string, columnId: string, nextValue: string): void {
    const table = activeTable.value;
    if (!table) {
      return;
    }
    const targetRow = table.rows.find((row) => row.id === rowId);
    if (!targetRow) {
      return;
    }

    targetRow.cells[columnId] = nextValue;
    table.issues = auditTableColumns(table.columns, table.rows);
    syncDocumentSummaryCounts();
    persistActiveDocument();
  }

  /**
   * Aplica em lote alterações de células vindas do agente, revalida e persiste no arquivo extraído.
   */
  function applyAgentCellUpdates(
    updates: Array<{ rowId: string; columnId: string; nextValue: string }>,
  ): void {
    const table = activeTable.value;
    if (!table) {
      return;
    }

    for (const update of updates) {
      const targetRow = table.rows.find((row) => row.id === update.rowId);
      if (targetRow) {
        targetRow.cells[update.columnId] = update.nextValue;
      }
    }

    table.issues = auditTableColumns(table.columns, table.rows);
    syncDocumentSummaryCounts();
    persistActiveDocument();
    statusBanner.value = `Alteração aplicada e salva no cache (${updates.length} célula(s) atualizada(s)).`;
  }

  /**
   * Sincroniza no workspace ativo uma tabela já atualizada pelas ferramentas locais no processo Main.
   */
  function applyBackendTableUpdate(updatedTable: IExtractedTable): void {
    const doc = activeDocument.value;
    if (!doc) {
      return;
    }

    // Substitui a tabela correspondente na lista do documento ativo para disparar reatividade na grade
    const targetIndex = doc.tables.findIndex((tbl) => tbl.id === updatedTable.id);
    if (targetIndex < 0) {
      return;
    }

    doc.tables.splice(targetIndex, 1, updatedTable);
    syncDocumentSummaryCounts();
    persistActiveDocument();
    statusBanner.value = `Tabela "${updatedTable.name}" atualizada pelo agente.`;
  }

  /**
   * Adiciona uma nova coluna determinística na posição solicitada (antes, depois, início, fim ou índice) e salva o estado.
   */
  function addColumn(options: IAddColumnOptions): void {
    const table = activeTable.value;
    if (!table) {
      return;
    }
    const created = addColumnToTable(table, options);
    syncDocumentSummaryCounts();
    persistActiveDocument();
    statusBanner.value = `Coluna "${created.header}" adicionada à tabela.`;
  }

  /**
   * Remove determinística e completamente uma coluna da tabela ativa e persiste o novo estado no cache local.
   */
  function removeColumn(columnSelector: string): void {
    // Aborta silenciosamente quando não há tabela ativa selecionada
    const table = activeTable.value;
    if (!table) {
      return;
    }

    // Executa a remoção via serviço de domínio e informa erro amigável se for a última coluna
    try {
      const removed = removeColumnFromTable(table, columnSelector);
      syncDocumentSummaryCounts();
      persistActiveDocument();
      statusBanner.value = `Coluna "${removed.header}" removida da tabela.`;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      statusBanner.value = message;
    }
  }

  /**
   * Reclassifica o tipo semântico de uma coluna, regera imediatamente a validação e salva o estado.
   */
  function setColumnSemanticType(columnId: string, nextType: SemanticColumnType): void {
    const table = activeTable.value;
    if (!table) {
      return;
    }
    const targetColumn = table.columns.find((col) => col.id === columnId);
    if (!targetColumn) {
      return;
    }

    targetColumn.semanticType = nextType;
    targetColumn.confidence = nextType === 'generic' ? 0 : 1;
    targetColumn.displayFormat = 'original';
    table.issues = auditTableColumns(table.columns, table.rows);
    syncDocumentSummaryCounts();
    persistActiveDocument();
  }

  /**
   * Altera o modo de exibição determinístico de uma coluna mantendo os valores internos imutáveis e salva o estado.
   */
  function formatColumnDeterministically(
    columnId: string,
    mode: ColumnFormatMode,
  ): IColumnFormatExecutionResult | null {
    const table = activeTable.value;
    if (!table) {
      return null;
    }

    // Atualiza apenas a projeção de exibição/exportação via Value-Objects preservando o valor interno
    const outcome = applyDeterministicFormatToColumn(table, columnId, mode);
    syncDocumentSummaryCounts();
    persistActiveDocument();
    statusBanner.value = `Exibição da coluna "${outcome.columnHeader}" alterada para "${mode}" (${outcome.formattedRows} linha(s) válidas; valor interno preservado).`;
    return outcome;
  }

  /**
   * Aplica ou edita uma fórmula determinística (JS/TS) na coluna selecionada e persiste o novo estado.
   */
  function applyColumnFormula(
    columnId: string,
    expression: string,
    description?: string,
  ): IComputedTransformResult | null {
    // Aborta silenciosamente quando não há tabela ativa aberta
    const table = activeTable.value;
    if (!table) {
      return null;
    }

    // Executa a expressão sobre todas as linhas da tabela e atualiza contadores/persistência
    const targetCol = table.columns.find((col) => col.id === columnId);
    const result = applyComputedColumnTransform(table, columnId, expression, description);
    syncDocumentSummaryCounts();
    persistActiveDocument();
    statusBanner.value = `Fórmula aplicada em "${targetCol?.header ?? columnId}": ${result.appliedCount} linha(s) calculada(s), ${result.failedRows.length} falha(s).`;
    return result;
  }

  /**
   * Recalcula manualmente uma coluna com fórmula a partir dos valores atuais da tabela e persiste o resultado.
   */
  function recalculateColumnFormula(columnId: string): IComputedTransformResult | null {
    // Aborta silenciosamente quando não há tabela ativa aberta
    const table = activeTable.value;
    if (!table) {
      return null;
    }

    // Reexecuta a fórmula já salva na coluna e informa o resumo no banner de status
    const targetCol = table.columns.find((col) => col.id === columnId);
    const result = recalculateComputedColumn(table, columnId);
    syncDocumentSummaryCounts();
    persistActiveDocument();
    statusBanner.value = `Coluna "${targetCol?.header ?? columnId}" recalculada: ${result.appliedCount} linha(s) atualizada(s), ${result.failedRows.length} falha(s).`;
    return result;
  }

  /**
   * Converte uma coluna computada em coluna de texto fixa, preservando os valores calculados em row.cells.
   */
  function convertColumnFormulaToText(columnId: string): void {
    // Aborta silenciosamente quando não há tabela ativa aberta
    const table = activeTable.value;
    if (!table) {
      return;
    }

    // Materializa os valores calculados como texto editável e remove a fórmula da coluna
    const targetCol = table.columns.find((col) => col.id === columnId);
    convertComputedColumnToText(table, columnId);
    syncDocumentSummaryCounts();
    persistActiveDocument();
    statusBanner.value = `Coluna "${targetCol?.header ?? columnId}" convertida para texto editável.`;
  }

  /**
   * Recalcula os totalizadores do projeto ativo e mantém a lista de recentes sincronizada.
   */
  function syncDocumentSummaryCounts(): void {
    const doc = activeDocument.value;
    if (!doc) {
      return;
    }

    doc.summary.tableCount = doc.tables.length;
    doc.summary.totalRows = doc.tables.reduce((acc, tbl) => acc + tbl.rows.length, 0);
    doc.summary.totalIssues = doc.tables.reduce((acc, tbl) => acc + tbl.issues.length, 0);

    const projectId = doc.projectId ?? doc.summary.id;
    const idx = recentProjects.value.findIndex((item) => item.projectId === projectId);
    if (idx !== -1) {
      recentProjects.value[idx] = {
        ...recentProjects.value[idx],
        tableCount: doc.summary.tableCount,
        totalRows: doc.summary.totalRows,
        totalIssues: doc.summary.totalIssues,
      };
    }
  }

  /**
   * Atualiza as preferências de exportação (.xlsx) de uma tabela e persiste imediatamente no cache local.
   */
  function saveTableExportPreferences(
    tableId: string,
    preferences: ITableExportPreferences,
  ): void {
    const doc = activeDocument.value;
    if (!doc) {
      return;
    }
    const target = doc.tables.find((tbl) => tbl.id === tableId);
    if (!target) {
      return;
    }
    target.exportPreferences = {
      includeHeader: preferences.includeHeader,
      rowScope: preferences.rowScope,
      columns: preferences.columns.map((c) => ({
        columnId: c.columnId,
        included: c.included,
      })),
    };
    persistActiveDocument();
  }

  /**
   * Alterna a visibilidade da barra lateral Explorer.
   */
  function toggleSidebar(): void {
    sidebarVisible.value = !sidebarVisible.value;
  }

  return {
    openDocuments,
    activeDocumentId,
    activeView,
    sidebarVisible,
    recentProjects,
    activeDocument,
    activeProjectFiles,
    openTablesForActiveDoc,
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
    openProject,
    ingestFiles,
    addFilesToActiveProject,
    addPdfToActiveProject,
    renameProject,
    renameProjectFile,
    removeProjectFile,
    renameTable,
    deleteProject,
    openProjectFile,
    focusProjectFile,
    reprocessActiveDocument,
    activateProjectTab,
    closeProjectTab,
    closeAllProjectTabs,
    showWelcomeView,
    selectTable,
    closeTableTab,
    reopenAllTableTabs,
    mergeCompatibleTables,
    keepTablesSeparate,
    updateCellValue,
    applyAgentCellUpdates,
    applyBackendTableUpdate,
    addColumn,
    removeColumn,
    setColumnSemanticType,
    formatColumnDeterministically,
    applyColumnFormula,
    recalculateColumnFormula,
    convertColumnFormulaToText,
    saveTableExportPreferences,
    toggleSidebar,
  };
});
