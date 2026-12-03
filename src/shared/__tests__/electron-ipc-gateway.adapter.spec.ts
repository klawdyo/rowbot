import { describe, expect, it, vi } from 'vitest';
import { reactive } from 'vue';
import type { IExtractBridge } from '../../electron/preload/extract-bridge.interface';
import type { ICachedDocument } from '../../features/cache-storage/domain/cache-entry.interface';
import { ElectronIpcGatewayAdapter } from '../adapters/electron-ipc-gateway.adapter';

describe('ElectronIpcGatewayAdapter', () => {
  it('delegates PDF ingestion, recent listing, reprocessing and XLSX export to window.extractApi', async () => {
    // Cria um dublê tipado da ponte IPC exposta pelo preload do Electron
    const mockDocument: ICachedDocument = {
      summary: {
        id: 'cache-1',
        fileName: 'dados.pdf',
        sourcePath: 'C:\\temp\\dados.pdf',
        cacheDirectoryPath: 'C:\\Users\\demo\\.extract\\cache\\cache-1',
        analyzedAt: '01/12/2026 10:30',
        tableCount: 1,
        totalRows: 2,
        totalIssues: 0,
      },
      diagnostics: {
        totalPages: 1,
        repeatedHeadersRemoved: 0,
        discardedTextBlocks: 1,
        heuristicProfile: 'standard',
      },
      tables: [
        {
          id: 'tbl-1',
          name: 'Tabela 1',
          pageRange: { start: 1, end: 1 },
          columns: [{ id: 'col-1', header: 'Nome', semanticType: 'generic', confidence: 0 }],
          rows: [{ id: 'r1', sourcePage: 1, cells: { 'col-1': 'Ana' } }],
          issues: [],
        },
      ],
      mergeCandidates: [],
    };

    const bridge: IExtractBridge = {
      getPathForFile: vi.fn(() => 'C:\\temp\\dados.pdf'),
      pickPdfFile: vi.fn(async () => 'C:\\temp\\dados.pdf'),
      pickFiles: vi.fn(async () => ['C:\\temp\\dados.pdf']),
      syncWindowChrome: vi.fn(async () => undefined),
      listRecentEntries: vi.fn(async () => [mockDocument.summary]),
      loadCachedDocument: vi.fn(async () => mockDocument),
      deleteCachedEntry: vi.fn(async () => undefined),
      openOriginalPdf: vi.fn(async () => undefined),
      saveWorkingState: vi.fn(async () => undefined),
      ingestPdfPath: vi.fn(async () => mockDocument),
      ingestFilesAsProject: vi.fn(async () => ({
        summary: {
          projectId: 'proj-1',
          name: 'dados',
          projectDirectoryPath: 'C:\\Users\\demo\\.extract\\projects\\proj-1',
          createdAt: '2026-12-01T10:30:00Z',
          updatedAt: '2026-12-01T10:30:00Z',
          fileCount: 1,
          tableCount: 0,
          totalRows: 0,
          totalIssues: 0,
        },
        approvedPermissionKeys: [],
        files: [],
      })),
      listProjects: vi.fn(async () => []),
      createProject: vi.fn(async () => ({
        summary: {
          projectId: 'proj-1',
          name: 'Projeto',
          projectDirectoryPath: 'C:\\Users\\demo\\.extract\\projects\\proj-1',
          createdAt: '2026-12-01T10:30:00Z',
          updatedAt: '2026-12-01T10:30:00Z',
          fileCount: 0,
          tableCount: 0,
          totalRows: 0,
          totalIssues: 0,
        },
        approvedPermissionKeys: [],
        files: [],
      })),
      loadProject: vi.fn(async () => ({
        summary: {
          projectId: 'proj-1',
          name: 'Projeto',
          projectDirectoryPath: 'C:\\Users\\demo\\.extract\\projects\\proj-1',
          createdAt: '2026-12-01T10:30:00Z',
          updatedAt: '2026-12-01T10:30:00Z',
          fileCount: 0,
          tableCount: 0,
          totalRows: 0,
          totalIssues: 0,
        },
        approvedPermissionKeys: [],
        files: [],
      })),
      renameProject: vi.fn(async (_id: string, newName: string) => ({
        projectId: 'proj-1',
        name: newName,
        projectDirectoryPath: 'C:\\Users\\demo\\.extract\\projects\\proj-1',
        createdAt: '2026-12-01T10:30:00Z',
        updatedAt: '2026-12-01T10:30:00Z',
        fileCount: 0,
        tableCount: 0,
        totalRows: 0,
        totalIssues: 0,
      })),
      renameProjectFile: vi.fn(async () => ({
        summary: {
          projectId: 'proj-1',
          name: 'Projeto',
          projectDirectoryPath: 'C:\\Users\\demo\\.extract\\projects\\proj-1',
          createdAt: '2026-12-01T10:30:00Z',
          updatedAt: '2026-12-01T10:30:00Z',
          fileCount: 0,
          tableCount: 0,
          totalRows: 0,
          totalIssues: 0,
        },
        approvedPermissionKeys: [],
        files: [],
      })),
      removeProjectFile: vi.fn(async () => ({
        summary: {
          projectId: 'proj-1',
          name: 'Projeto',
          projectDirectoryPath: 'C:\\Users\\demo\\.extract\\projects\\proj-1',
          createdAt: '2026-12-01T10:30:00Z',
          updatedAt: '2026-12-01T10:30:00Z',
          fileCount: 0,
          tableCount: 0,
          totalRows: 0,
          totalIssues: 0,
        },
        approvedPermissionKeys: [],
        files: [],
      })),
      deleteProject: vi.fn(async () => undefined),
      openProjectFile: vi.fn(async () => undefined),
      addPdfFileToProject: vi.fn(async () => ({
        project: {
          summary: {
            projectId: 'proj-1',
            name: 'Projeto',
            projectDirectoryPath: 'C:\\Users\\demo\\.extract\\projects\\proj-1',
            createdAt: '2026-12-01T10:30:00Z',
            updatedAt: '2026-12-01T10:30:00Z',
            fileCount: 1,
            tableCount: 1,
            totalRows: 1,
            totalIssues: 0,
          },
          approvedPermissionKeys: [],
          files: [],
        },
        addedFile: {
          summary: {
            fileId: 'file-1',
            fileName: 'extra.pdf',
            sourcePath: 'C:\\temp\\extra.pdf',
            cachedPdfPath: 'C:\\Users\\demo\\.extract\\projects\\proj-1\\files\\file-1\\original.pdf',
            addedAt: '2026-12-01T10:30:00Z',
            tableCount: 1,
            totalRows: 1,
            totalIssues: 0,
          },
          diagnostics: mockDocument.diagnostics,
          tables: mockDocument.tables,
          mergeCandidates: [],
        },
      })),
      reprocessCachedDocument: vi.fn(async () => mockDocument),
      exportTableToXlsx: vi.fn(async () => ({
        filePath: 'C:\\temp\\dados.xlsx',
        exportedRows: 1,
      })),
      exportAllTablesToXlsx: vi.fn(async () => ({
        filePath: 'C:\\temp\\dados-todas.xlsx',
        exportedRows: 1,
        sheetCount: 1,
      })),
      discoverInstalledAgents: vi.fn(async () => []),
      runAgentTableCommand: vi.fn(async () => ({ reply: 'ok' })),
      listPermissions: vi.fn(async () => ({ machineKeys: [], projectKeys: [], onceKeys: [] })),
      grantPermissions: vi.fn(async () => ({ machineKeys: ['shell:ls'], projectKeys: [], onceKeys: [] })),
      revokePermission: vi.fn(async () => ({ machineKeys: [], projectKeys: [], onceKeys: [] })),
      listToolsCatalog: vi.fn(async () => []),
      loadAgentPreferences: vi.fn(async () => ({ defaultAgent: null })),
      saveAgentPreferences: vi.fn(async () => {}),
      loadProjectConversations: vi.fn(async () => ({ activeConversationId: null, conversations: [] })),
      saveProjectConversations: vi.fn(async () => {}),
    };

    const adapter = new ElectronIpcGatewayAdapter(bridge);

    // Valida delegação da ingestão real de PDF e da exportação .xlsx
    const loaded = await adapter.ingestPdfFile('dados.pdf', 'C:\\temp\\dados.pdf');
    expect(loaded.summary.id).toBe('cache-1');
    expect(bridge.ingestPdfPath).toHaveBeenCalledWith('C:\\temp\\dados.pdf');

    const reactiveTable = reactive(mockDocument.tables[0]);
    const reactiveOptions = reactive({
      format: 'xlsx' as const,
      includeHeader: true,
      rowScope: 'all' as const,
      columns: [
        { columnId: 'col-1', header: 'Nome', semanticType: 'generic' as const, included: true },
      ],
    });

    const exported = await adapter.exportSpreadsheet(reactiveTable, reactiveOptions);
    expect(exported.filePath).toBe('C:\\temp\\dados.xlsx');
    expect(exported.exportedRows).toBe(1);

    // Garante que nenhum Proxy reativo do Vue chegue ao ipcRenderer.invoke (evita erro "An object could not be cloned")
    const [passedTable, passedOptions] = (bridge.exportTableToXlsx as ReturnType<typeof vi.fn>).mock.calls[0];
    expect(() => structuredClone(passedTable)).not.toThrow();
    expect(() => structuredClone(passedOptions)).not.toThrow();
  });
});
