import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { app, BrowserWindow, dialog, ipcMain } from 'electron';
import { HomeDirectoryCacheAdapter } from '../../features/cache-storage/adapters/home-directory-cache.adapter';
import { PdfjsReaderAdapter } from '../../features/pdf-extraction/adapters/pdfjs-reader.adapter';
import { ExtractPdfTablesUseCase } from '../../features/pdf-extraction/application/extract-pdf-tables.use-case';
import type { IExtractedTable } from '../../features/pdf-extraction/domain/extracted-table.interface';
import type { HeuristicProfile } from '../../features/pdf-extraction/domain/pdf-token.interface';
import { ExcelJsWriterAdapter } from '../../features/xls-export/adapters/exceljs-writer.adapter';
import { ExportTableSpreadsheetUseCase } from '../../features/xls-export/application/export-table-spreadsheet.use-case';
import type { IExportOptions } from '../../features/xls-export/domain/export-options.interface';

const currentFilePath = fileURLToPath(import.meta.url);
const currentDir = path.dirname(currentFilePath);

/**
 * Registra todos os handlers IPC do Electron conectando o renderer aos casos de uso hexagonais reais.
 */
function registerExtractIpcHandlers(): void {
  // Instancia os adaptadores reais (pdfjs-dist, cache em ~/.extract e ExcelJS) no Composition Root
  const pdfExtractUseCase = new ExtractPdfTablesUseCase(new PdfjsReaderAdapter());
  const cacheRepository = new HomeDirectoryCacheAdapter();
  const xlsxExportUseCase = new ExportTableSpreadsheetUseCase(new ExcelJsWriterAdapter());

  // Abre diálogo nativo do sistema operacional para seleção de arquivo PDF
  ipcMain.handle('extract:pick-pdf', async () => {
    const selection = await dialog.showOpenDialog({
      title: 'Selecionar arquivo PDF com tabelas',
      properties: ['openFile'],
      filters: [{ name: 'Documentos PDF', extensions: ['pdf'] }],
    });
    if (selection.canceled || selection.filePaths.length === 0) {
      return null;
    }
    return selection.filePaths[0];
  });

  // Lista histórico de documentos salvos em ~/.extract/index.json
  ipcMain.handle('extract:list-recent', async () => {
    return cacheRepository.listRecentEntries();
  });

  // Carrega um documento completo salvo anteriormente em ~/.extract/cache/<entryId>
  ipcMain.handle('extract:load-cached', async (_event, entryId: string) => {
    return cacheRepository.loadDocument(entryId);
  });

  // Persiste alterações diretas na tabela em ~/.extract/cache/<entryId>/working-state.json
  ipcMain.handle('extract:save-working-state', async (_event, document) => {
    await cacheRepository.saveWorkingState(document);
  });

  // Extrai tabelas reais de um PDF, audita com validation-br e copia o PDF original para ~/.extract/
  ipcMain.handle('extract:ingest-pdf', async (_event, filePath: string) => {
    const extraction = await pdfExtractUseCase.executeFromPath(filePath, 'standard');
    return cacheRepository.saveExtractionFromPdfPath(filePath, extraction);
  });

  // Reprocessa o original.pdf guardado no cache aplicando outro perfil heurístico
  ipcMain.handle(
    'extract:reprocess-cached',
    async (_event, entryId: string, profile: HeuristicProfile) => {
      const cachedPdfPath = cacheRepository.getCachedPdfPath(entryId);
      const extraction = await pdfExtractUseCase.executeFromPath(cachedPdfPath, profile);
      return cacheRepository.saveExtractionFromPdfPath(cachedPdfPath, extraction);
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
}

/**
 * Cria a janela desktop principal do Extract carregando o bundle Vue ou o servidor Vite local.
 */
async function createMainWindow(): Promise<void> {
  // Configura a BrowserWindow com isolamento estrito de contexto e preload tipado
  const mainWindow = new BrowserWindow({
    width: 1380,
    height: 880,
    minWidth: 960,
    minHeight: 640,
    title: 'Extract — Extração e Auditoria de Tabelas em PDF',
    backgroundColor: '#141619',
    webPreferences: {
      preload: path.join(currentDir, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
    },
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
  // Aguarda inicialização do runtime Electron
  await app.whenReady();
  registerExtractIpcHandlers();
  await createMainWindow();

  // Recria a janela quando reativada no macOS sem janelas abertas
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      void createMainWindow();
    }
  });

  // Encerra o aplicativo quando todas as janelas forem fechadas em Windows/Linux
  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
      app.quit();
    }
  });
}

// Dispara o bootstrap principal da aplicação desktop Electron
void bootstrapElectronApp();
