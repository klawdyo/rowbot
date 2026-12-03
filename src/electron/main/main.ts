import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { app, BrowserWindow, dialog, ipcMain, Menu, nativeImage, nativeTheme, shell } from 'electron';
import { AgyCliRunnerAdapter } from '../../features/agent-chat/adapters/agy-cli-runner.adapter';
import { HomeDirectoryChatStorageAdapter } from '../../features/agent-chat/adapters/home-directory-chat-storage.adapter';
import { RunAgentToolLoopUseCase } from '../../features/agent-chat/application/run-agent-tool-loop.use-case';
import type {
  IAgentDescriptor,
  IAgentPreferences,
  IAgentToolContinuation,
  IChatConversationStoreSnapshot,
} from '../../features/agent-chat/domain/agent-chat.interface';
import { ActiveWorkspaceStateService } from '../../features/agent-tools/application/active-workspace-state.service';
import { createFullToolRegistry } from '../../features/agent-tools/application/default-tools-catalog.factory';
import { ExecuteAgentToolUseCase } from '../../features/agent-tools/application/execute-agent-tool.use-case';
import { HomeDirectoryCacheAdapter } from '../../features/cache-storage/adapters/home-directory-cache.adapter';
import { ReprocessCachedPdfUseCase } from '../../features/cache-storage/application/reprocess-cached-pdf.use-case';
import { NodeFilesystemAdapter } from '../../features/machine-tools/adapters/node-filesystem.adapter';
import { SafeShellCommandAdapter } from '../../features/machine-tools/adapters/safe-shell-command.adapter';
import { PdfjsReaderAdapter } from '../../features/pdf-extraction/adapters/pdfjs-reader.adapter';
import { ExtractPdfTablesUseCase } from '../../features/pdf-extraction/application/extract-pdf-tables.use-case';
import type { IExtractedTable } from '../../features/pdf-extraction/domain/extracted-table.interface';
import type { HeuristicProfile } from '../../features/pdf-extraction/domain/pdf-token.interface';
import { HomeDirectoryPermissionAdapter } from '../../features/permissions/adapters/home-directory-permission.adapter';
import { PermissionPolicyService } from '../../features/permissions/application/permission-policy.service';
import type { PermissionGrantScope } from '../../features/permissions/domain/permission-rule.interface';
import { HomeDirectoryProjectAdapter } from '../../features/projects/adapters/home-directory-project.adapter';
import type {
  BrandAccentPalette,
  ThemeMode,
} from '../../features/theme-and-branding/domain/brand-theme.interface';
import { FetchWebSearchAdapter } from '../../features/web-tools/adapters/fetch-web-search.adapter';
import { CsvTabularReaderAdapter } from '../../features/tabular-import/adapters/csv-tabular-reader.adapter';
import { ExcelTabularReaderAdapter } from '../../features/tabular-import/adapters/excel-tabular-reader.adapter';
import { PdfTabularReaderAdapter } from '../../features/tabular-import/adapters/pdf-tabular-reader.adapter';
import { ElectronAutoUpdaterAdapter } from '../../features/auto-update/adapters/electron-auto-updater.adapter';
import { AutoUpdateService } from '../../features/auto-update/application/auto-update.service';
import { IngestTabularFileUseCase } from '../../features/tabular-import/application/ingest-tabular-file.use-case';
import { ExcelJsWriterAdapter } from '../../features/xls-export/adapters/exceljs-writer.adapter';
import { ExportTableSpreadsheetUseCase } from '../../features/xls-export/application/export-table-spreadsheet.use-case';
import type { IExportOptions } from '../../features/xls-export/domain/export-options.interface';

const currentFilePath = fileURLToPath(import.meta.url);
const currentDir = path.dirname(currentFilePath);

let mainWindowRef: BrowserWindow | null = null;
const autoUpdateService = new AutoUpdateService(new ElectronAutoUpdaterAdapter());

// Propaga eventos de atualização automática para a janela ativa do Rowbot
autoUpdateService.subscribe((status) => {
  if (mainWindowRef && !mainWindowRef.isDestroyed()) {
    mainWindowRef.webContents.send('rowbot:auto-update-status', status);
  }
});

/**
 * Resolve o caminho absoluto do ícone PNG transparente correspondente à paleta e ao tema ativos.
 */
function resolveWindowIconPath(palette: BrandAccentPalette, theme: ThemeMode): string {
  // Aponta para assets/logos/ na raiz do aplicativo fora de dist-electron/
  return path.resolve(
    currentDir,
    '..',
    'assets',
    'logos',
    `rowbot-icon-${palette}-${theme}.png`,
  );
}

/**
 * Calcula as cores nativas da barra de título integrada (titleBarOverlay) para acompanhar o tema claro/escuro.
 */
function resolveTitleBarChromeColors(theme: ThemeMode): {
  color: string;
  symbolColor: string;
} {
  // Sincroniza exatamente com --bg-shell e --text-primary definidos em tokens.css
  if (theme === 'light') {
    return { color: '#eef1f5', symbolColor: '#141923' };
  }
  return { color: '#141619', symbolColor: '#e8ecf2' };
}

/**
 * Aplica cores do titleBarOverlay, fundo da janela e ícone da barra de tarefas ao alterar tema ou paleta.
 */
function applyWindowChrome(
  win: BrowserWindow,
  theme: ThemeMode,
  palette: BrandAccentPalette,
): void {
  // Sincroniza nativeTheme do Electron para o Windows desenhar hover claro sobre fundo escuro e escuro sobre fundo claro
  nativeTheme.themeSource = theme;

  // Atualiza cores da barra de título integrada no Windows/Linux
  const chromeColors = resolveTitleBarChromeColors(theme);
  win.setBackgroundColor(chromeColors.color);
  if (typeof win.setTitleBarOverlay === 'function') {
    win.setTitleBarOverlay({
      color: chromeColors.color,
      symbolColor: chromeColors.symbolColor,
      height: 40,
    });
  }

  // Atualiza o ícone nativo da janela e barra de tarefas com o PNG oficial do Extract
  const iconImage = nativeImage.createFromPath(resolveWindowIconPath(palette, theme));
  if (!iconImage.isEmpty()) {
    win.setIcon(iconImage);
  }
}

/**
 * Registra todos os handlers IPC do Electron conectando o renderer aos casos de uso hexagonais reais.
 */
function registerExtractIpcHandlers(): void {
  // Instancia os adaptadores reais (pdfjs-dist, Excel/CSV, cache e projetos em ~/.extract, ExcelJS e CLI agy)
  const pdfExtractUseCase = new ExtractPdfTablesUseCase(new PdfjsReaderAdapter());
  const tabularIngestUseCase = new IngestTabularFileUseCase([
    new PdfTabularReaderAdapter(pdfExtractUseCase),
    new ExcelTabularReaderAdapter(),
    new CsvTabularReaderAdapter(),
  ]);
  const cacheRepository = new HomeDirectoryCacheAdapter();
  const chatStorageAdapter = new HomeDirectoryChatStorageAdapter();
  const reprocessCachedUseCase = new ReprocessCachedPdfUseCase(cacheRepository, tabularIngestUseCase);
  const projectRepository = new HomeDirectoryProjectAdapter();
  const permissionPolicy = new PermissionPolicyService(
    new HomeDirectoryPermissionAdapter(),
    projectRepository,
  );
  const xlsxExportUseCase = new ExportTableSpreadsheetUseCase(new ExcelJsWriterAdapter());
  const agentRunner = new AgyCliRunnerAdapter();
  const activeWorkspaceState = new ActiveWorkspaceStateService((doc) =>
    cacheRepository.saveWorkingState(doc),
  );
  const toolRegistry = createFullToolRegistry(
    {
      getActiveTable: () => activeWorkspaceState.getActiveTable(),
      getActiveDocument: () => activeWorkspaceState.getActiveDocument(),
      saveActiveTable: (tbl) => activeWorkspaceState.saveActiveTable(tbl),
      replaceActiveTables: (tables) => activeWorkspaceState.replaceActiveTables(tables),
      exportTableToXlsx: (tbl, opts, outPath) =>
        xlsxExportUseCase.exportSingleTableToFile(tbl, opts, outPath),
      listProjects: () => projectRepository.listProjects(),
      createProject: (name) => projectRepository.createProject(name),
      openProject: (projectId) => projectRepository.loadProject(projectId),
      listRecentCacheEntries: () => cacheRepository.listRecentEntries(),
      reprocessCachedEntry: async (entryId, profile) => {
        const updated = await reprocessCachedUseCase.execute(entryId, profile);
        activeWorkspaceState.setActiveDocument(updated);
        return updated;
      },
    },
    {
      filesystem: new NodeFilesystemAdapter(),
      shell: new SafeShellCommandAdapter(),
      pdfExtractUseCase,
      projectRepository,
    },
    {
      webSearch: new FetchWebSearchAdapter(),
    },
  );
  const executeAgentToolUseCase = new ExecuteAgentToolUseCase(toolRegistry, permissionPolicy);
  const runAgentToolLoopUseCase = new RunAgentToolLoopUseCase(
    toolRegistry,
    executeAgentToolUseCase,
    agentRunner,
  );

  // Sincroniza tema claro/escuro e paleta da logo com o titleBarOverlay e ícone nativo do Electron
  ipcMain.handle(
    'extract:sync-window-chrome',
    async (_event, theme: ThemeMode, palette: BrandAccentPalette) => {
      if (mainWindowRef && !mainWindowRef.isDestroyed()) {
        applyWindowChrome(mainWindowRef, theme, palette);
      }
    },
  );

  // Abre diálogo nativo do sistema operacional para seleção de um ou múltiplos arquivos (PDF, Excel ou CSV)
  ipcMain.handle('extract:pick-pdf', async () => {
    const selection = await dialog.showOpenDialog({
      title: 'Selecionar arquivo PDF, Excel (.xlsx/.xls) ou CSV',
      properties: ['openFile'],
      filters: [
        { name: 'Arquivos Tabulares (PDF, Excel, CSV)', extensions: ['pdf', 'xlsx', 'xls', 'csv'] },
        { name: 'Documentos PDF', extensions: ['pdf'] },
        { name: 'Planilhas Excel', extensions: ['xlsx', 'xls'] },
        { name: 'Arquivos CSV', extensions: ['csv'] },
      ],
    });
    if (selection.canceled || selection.filePaths.length === 0) {
      return null;
    }
    return selection.filePaths[0];
  });

  // Abre diálogo nativo permitindo selecionar um ou vários arquivos para criar ou ampliar um projeto
  ipcMain.handle('extract:pick-files', async () => {
    const selection = await dialog.showOpenDialog({
      title: 'Selecionar arquivos PDF, Excel (.xlsx/.xls) ou CSV',
      properties: ['openFile', 'multiSelections'],
      filters: [
        { name: 'Arquivos Tabulares (PDF, Excel, CSV)', extensions: ['pdf', 'xlsx', 'xls', 'csv'] },
        { name: 'Documentos PDF', extensions: ['pdf'] },
        { name: 'Planilhas Excel', extensions: ['xlsx', 'xls'] },
        { name: 'Arquivos CSV', extensions: ['csv'] },
      ],
    });
    if (selection.canceled || selection.filePaths.length === 0) {
      return [];
    }
    return selection.filePaths;
  });

  // Lista histórico de documentos salvos em ~/.extract/index.json
  ipcMain.handle('extract:list-recent', async () => {
    return cacheRepository.listRecentEntries();
  });

  // Carrega um documento completo salvo anteriormente em ~/.extract/cache/<entryId>
  ipcMain.handle('extract:load-cached', async (_event, entryId: string) => {
    const loaded = await cacheRepository.loadDocument(entryId);
    activeWorkspaceState.setActiveDocument(loaded);
    return loaded;
  });

  // Exclui uma entrada do cache local (~/.extract/cache/<entryId>) e atualiza index.json
  ipcMain.handle('extract:delete-cached', async (_event, entryId: string) => {
    await cacheRepository.deleteEntry(entryId);
    if (activeWorkspaceState.getActiveDocument()?.summary.id === entryId) {
      activeWorkspaceState.setActiveDocument(null);
    }
  });

  // Abre o original.pdf guardado no cache no leitor padrão do sistema para conferência
  ipcMain.handle('extract:open-original-pdf', async (_event, entryId: string) => {
    const cachedPdfPath = cacheRepository.getCachedPdfPath(entryId);
    const openError = await shell.openPath(cachedPdfPath);
    if (openError) {
      throw new Error(openError);
    }
  });

  // Persiste alterações diretas na tabela em ~/.extract/projects/ ou ~/.extract/cache/
  ipcMain.handle('extract:save-working-state', async (_event, document) => {
    activeWorkspaceState.setActiveDocument(document, activeWorkspaceState.getActiveTable()?.id ?? null);
    if (document?.projectId && Array.isArray(document.attachedFiles) && document.attachedFiles.length > 0) {
      try {
        const existingProject = await projectRepository.loadProject(document.projectId);
        for (const attached of document.attachedFiles) {
          const existingFile = existingProject.files.find(
            (f) => f.summary.fileId === attached.summary.fileId,
          );
          if (!existingFile) {
            continue;
          }
          const updatedTables = (document.tables ?? []).filter((tbl: { id: string }) =>
            attached.tableIds.includes(tbl.id),
          );
          await projectRepository.saveFileWorkingState(document.projectId, {
            ...existingFile,
            diagnostics: attached.diagnostics ?? existingFile.diagnostics,
            tables: updatedTables,
          });
        }
        return;
      } catch {
        // Fallback para cache legado caso o projeto ainda não exista no índice
      }
    }
    await cacheRepository.saveWorkingState(document);
  });

  // Atualiza qual aba de tabela está em foco no renderer para as ferramentas locais
  ipcMain.handle('extract:set-active-table', async (_event, tableId: string | null) => {
    activeWorkspaceState.setActiveTableId(tableId);
  });

  // Extrai tabelas de PDF, Excel ou CSV, audita com validation-br e copia o original para ~/.extract/
  ipcMain.handle('extract:ingest-pdf', async (_event, filePath: string) => {
    const extraction = await tabularIngestUseCase.executeFromPath(filePath, 'standard');
    const saved = await cacheRepository.saveExtractionFromPdfPath(filePath, extraction);
    activeWorkspaceState.setActiveDocument(saved);
    return saved;
  });

  // Extrai um ou múltiplos arquivos (PDF, Excel ou CSV) e cria um único projeto unificado
  ipcMain.handle('extract:ingest-files-as-project', async (_event, filePaths: string[]) => {
    if (!Array.isArray(filePaths) || filePaths.length === 0) {
      throw new Error('Nenhum arquivo informado para criar o projeto.');
    }
    const firstFileName = path.basename(filePaths[0]).replace(/\.(pdf|xlsx|xls|csv)$/i, '');
    const created = await projectRepository.createProject(firstFileName || 'Novo Projeto');
    let latestProject = created;

    for (const filePath of filePaths) {
      const extraction = await tabularIngestUseCase.executeFromPath(filePath, 'standard');
      const result = await projectRepository.addPdfFileToProject(
        created.summary.projectId,
        filePath,
        extraction,
      );
      latestProject = result.project;
    }

    return latestProject;
  });

  // Lista projetos persistidos em ~/.extract/projects-index.json
  ipcMain.handle('extract:list-projects', async () => {
    return projectRepository.listProjects();
  });

  // Cria um novo projeto vazio em ~/.extract/projects/
  ipcMain.handle('extract:create-project', async (_event, name: string) => {
    return projectRepository.createProject(name);
  });

  // Carrega um projeto completo do disco
  ipcMain.handle('extract:load-project', async (_event, projectId: string) => {
    return projectRepository.loadProject(projectId);
  });

  // Renomeia um projeto persistido em ~/.extract/projects/
  ipcMain.handle('extract:rename-project', async (_event, projectId: string, newName: string) => {
    return projectRepository.renameProject(projectId, newName);
  });

  // Renomeia um arquivo dentro de um projeto
  ipcMain.handle(
    'extract:rename-project-file',
    async (_event, projectId: string, fileId: string, newFileName: string) => {
      return projectRepository.renameProjectFile(projectId, fileId, newFileName);
    },
  );

  // Remove um arquivo específico de um projeto em ~/.extract/projects/
  ipcMain.handle(
    'extract:remove-project-file',
    async (_event, projectId: string, fileId: string) => {
      return projectRepository.removeProjectFile(projectId, fileId);
    },
  );

  // Exclui um projeto persistido em ~/.extract/projects/
  ipcMain.handle('extract:delete-project', async (_event, projectId: string) => {
    await projectRepository.deleteProject(projectId);
  });

  // Abre o arquivo original armazenado dentro de um projeto no visualizador padrão do sistema
  ipcMain.handle('extract:open-project-file', async (_event, projectId: string, fileId: string) => {
    const project = await projectRepository.loadProject(projectId);
    const targetFile = project.files.find((f) => f.summary.fileId === fileId);
    if (!targetFile) {
      throw new Error('Arquivo não encontrado no projeto.');
    }
    const openError = await shell.openPath(targetFile.summary.cachedPdfPath);
    if (openError) {
      throw new Error(openError);
    }
  });

  // Extrai um PDF adicional e anexa ao projeto multi-arquivo (criando o projeto caso ainda seja legado)
  ipcMain.handle(
    'extract:add-pdf-to-project',
    async (_event, projectId: string, projectName: string, filePath: string) => {
      let resolvedProjectId = projectId;
      if (!resolvedProjectId) {
        const created = await projectRepository.createProject(projectName || path.basename(filePath));
        resolvedProjectId = created.summary.projectId;
      }
      const extraction = await tabularIngestUseCase.executeFromPath(filePath, 'standard');
      return projectRepository.addPdfFileToProject(resolvedProjectId, filePath, extraction);
    },
  );

  // Reprocessa o arquivo original guardado no cache aplicando outro perfil heurístico
  ipcMain.handle(
    'extract:reprocess-cached',
    async (_event, entryId: string, profile: HeuristicProfile) => {
      const updated = await reprocessCachedUseCase.execute(entryId, profile);
      activeWorkspaceState.setActiveDocument(updated);
      return updated;
    },
  );

  // Abre diálogo nativo de salvamento e grava o arquivo .xlsx válido no destino escolhido
  ipcMain.handle(
    'extract:export-xlsx',
    async (_event, table: IExtractedTable, options: IExportOptions) => {
      const safeDefaultName = table.name
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');

      const saveResult = await dialog.showSaveDialog({
        title: 'Salvar planilha extraída (.xlsx)',
        defaultPath: `${safeDefaultName || 'tabela-extraida'}.xlsx`,
        filters: [{ name: 'Planilha Excel (.xlsx)', extensions: ['xlsx'] }],
      });

      if (saveResult.canceled || !saveResult.filePath) {
        return null;
      }

      return xlsxExportUseCase.exportSingleTableToFile(table, options, saveResult.filePath);
    },
  );

  // Exporta todas as tabelas de um arquivo PDF em abas separadas dentro de um único .xlsx
  ipcMain.handle(
    'extract:export-all-xlsx',
    async (
      _event,
      fileName: string,
      tables: IExtractedTable[],
      options: Pick<IExportOptions, 'includeHeader' | 'rowScope'>,
    ) => {
      const safeDefaultName = fileName
        .replace(/\.pdf$/i, '')
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');

      const saveResult = await dialog.showSaveDialog({
        title: 'Salvar todas as tabelas em .xlsx',
        defaultPath: `${safeDefaultName || 'todas-tabelas'}.xlsx`,
        filters: [{ name: 'Planilha Excel (.xlsx)', extensions: ['xlsx'] }],
      });

      if (saveResult.canceled || !saveResult.filePath) {
        return null;
      }

      return xlsxExportUseCase.exportAllTablesToFile(tables, saveResult.filePath, options);
    },
  );

  // Descobre agentes customizados (agy agents) ou modelos disponíveis (agy models) instalados na máquina
  ipcMain.handle('extract:discover-agents', async () => {
    return agentRunner.discoverInstalledAgents();
  });

  // Executa comando do usuário via CLI `agy --dangerously-skip-permissions` com loop JSON estruturado de ferramentas
  ipcMain.handle(
    'extract:run-agent-command',
    async (
      event,
      agent: IAgentDescriptor,
      prompt: string,
      activeTable: IExtractedTable,
      options?: {
        projectId?: string;
        cloudDataApproved?: boolean;
        continuation?: IAgentToolContinuation;
      },
    ) => {
      if (activeWorkspaceState.getActiveDocument()) {
        activeWorkspaceState.setActiveTableId(activeTable.id);
      }
      return runAgentToolLoopUseCase.execute({
        agent,
        prompt,
        activeTable,
        projectId: options?.projectId,
        cloudDataApproved: options?.cloudDataApproved,
        continuation: options?.continuation,
        getUpdatedTable: () => activeWorkspaceState.getActiveTable(),
        onStep: (step) => {
          if (!event.sender.isDestroyed()) {
            event.sender.send('extract:agent-step-event', step);
          }
        },
        onLogEntry: (entry) => chatStorageAdapter.appendDecisionLog(entry),
      });
    },
  );

  // Lista permissões cruas ativas nos escopos máquina, projeto e uma vez
  ipcMain.handle('extract:list-permissions', async (_event, projectId?: string) => {
    return permissionPolicy.getSnapshot(projectId);
  });

  // Concede uma ou mais chaves cruas de permissão no escopo escolhido (once/project/machine)
  ipcMain.handle(
    'extract:grant-permissions',
    async (_event, permissionKeys: string[], scope: PermissionGrantScope, projectId?: string) => {
      return permissionPolicy.grantPermissions(permissionKeys, scope, projectId);
    },
  );

  // Revoga uma chave crua previamente concedida
  ipcMain.handle(
    'extract:revoke-permission',
    async (_event, permissionKey: string, scope: PermissionGrantScope, projectId?: string) => {
      return permissionPolicy.revokePermission(permissionKey, scope, projectId);
    },
  );

  // Expõe os metadados vivos de todas as ferramentas registradas para o Índice de Ajuda
  ipcMain.handle('extract:list-tools-catalog', async () => {
    return toolRegistry.listDescriptors();
  });

  // Carrega o agente/modelo padrão salvo em ~/.extract/preferences.json
  ipcMain.handle('extract:load-agent-preferences', async () => {
    return chatStorageAdapter.loadAgentPreferences();
  });

  // Salva o último agente/modelo escolhido em ~/.extract/preferences.json
  ipcMain.handle('extract:save-agent-preferences', async (_event, preferences: IAgentPreferences) => {
    await chatStorageAdapter.saveAgentPreferences(preferences);
  });

  // Carrega as múltiplas conversas salvas de um projeto em ~/.extract/conversations/
  ipcMain.handle('extract:load-project-conversations', async (_event, projectId: string) => {
    return chatStorageAdapter.loadProjectConversations(projectId);
  });

  // Persiste as múltiplas conversas de um projeto em ~/.extract/conversations/
  ipcMain.handle(
    'extract:save-project-conversations',
    async (_event, projectId: string, snapshot: IChatConversationStoreSnapshot) => {
      await chatStorageAdapter.saveProjectConversations(projectId, snapshot);
    },
  );

  // Grava eventos locais ou feedback do usuário no log JSONL de decisões para ML
  ipcMain.handle('extract:append-decision-log', async (_event, entry) => {
    await chatStorageAdapter.appendDecisionLog(entry);
  });

  // Retorna o status atual do serviço de atualização automática
  ipcMain.handle('rowbot:get-auto-update-status', async () => {
    return autoUpdateService.getStatus();
  });

  // Dispara verificação manual de atualizações quando em build empacotado
  ipcMain.handle('rowbot:check-for-updates', async () => {
    return autoUpdateService.checkForUpdates();
  });

  // Reinicia e aplica a atualização baixada pelo electron-updater
  ipcMain.handle('rowbot:install-auto-update', async () => {
    return autoUpdateService.installDownloadedUpdate();
  });
}

/**
 * Cria a janela desktop principal do Extract com titleBarStyle hidden (sem menu File/Edit/View) e ícone próprio.
 */
async function createMainWindow(): Promise<void> {
  // Remove completamente o menu nativo padrão (File, Edit, View, Window) e inicia em tema escuro nativo
  Menu.setApplicationMenu(null);
  nativeTheme.themeSource = 'dark';

  const initialChrome = resolveTitleBarChromeColors('dark');
  const initialIcon = nativeImage.createFromPath(resolveWindowIconPath('cobalt', 'dark'));

  // Configura BrowserWindow com barra de título integrada estilo VS Code e controles nativos de janela
  const mainWindow = new BrowserWindow({
    width: 1380,
    height: 880,
    minWidth: 960,
    minHeight: 640,
    title: 'Rowbot',
    icon: initialIcon.isEmpty() ? undefined : initialIcon,
    backgroundColor: initialChrome.color,
    autoHideMenuBar: true,
    titleBarStyle: 'hidden',
    titleBarOverlay: {
      color: initialChrome.color,
      symbolColor: initialChrome.symbolColor,
      height: 40,
    },
    webPreferences: {
      preload: path.join(currentDir, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  mainWindowRef = mainWindow;
  mainWindow.on('closed', () => {
    mainWindowRef = null;
  });

  // Carrega servidor Vite em modo desenvolvimento ou o HTML compilado em dist/
  const devServerUrl = process.env.EXTRACT_DEV_URL;
  if (devServerUrl) {
    await mainWindow.loadURL(devServerUrl);
  } else {
    await mainWindow.loadFile(path.resolve(currentDir, '..', 'dist', 'index.html'));
  }
}

/**
 * Inicializa o ciclo de vida da aplicação Electron registrando handlers IPC e abrindo a janela principal.
 */
async function bootstrapElectronApp(): Promise<void> {
  await app.whenReady();
  registerExtractIpcHandlers();
  await createMainWindow();
  // Inicia verificação silenciosa de atualizações em segundo plano no aplicativo empacotado
  void autoUpdateService.checkForUpdates().catch(() => undefined);

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      void createMainWindow();
    }
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
      app.quit();
    }
  });
}

void bootstrapElectronApp();
