import { contextBridge, ipcRenderer, webUtils } from 'electron';
import type { IExtractedTable } from '../../features/pdf-extraction/domain/extracted-table.interface';
import type { HeuristicProfile } from '../../features/pdf-extraction/domain/pdf-token.interface';
import type { IExportOptions } from '../../features/xls-export/domain/export-options.interface';
import type { IExtractBridge } from './extract-bridge.interface';

/**
 * Monta e expõe a ponte IPC segura em window.extractApi preservando contextIsolation ativado.
 */
function exposeExtractBridge(): void {
  // Implementa apenas os canais IPC explícitos necessários para extração PDF, cache ~/.extract e exportação .xlsx
  const api: IExtractBridge = {
    getPathForFile(file: File): string {
      // Usa webUtils oficial do Electron para obter o caminho nativo de um arquivo arrastado
      return webUtils.getPathForFile(file);
    },
    pickPdfFile(): Promise<string | null> {
      return ipcRenderer.invoke('extract:pick-pdf');
    },
    syncWindowChrome(theme, palette) {
      return ipcRenderer.invoke('extract:sync-window-chrome', theme, palette);
    },
    listRecentEntries() {
      return ipcRenderer.invoke('extract:list-recent');
    },
    loadCachedDocument(entryId: string) {
      return ipcRenderer.invoke('extract:load-cached', entryId);
    },
    deleteCachedEntry(entryId: string) {
      return ipcRenderer.invoke('extract:delete-cached', entryId);
    },
    openOriginalPdf(entryId: string) {
      return ipcRenderer.invoke('extract:open-original-pdf', entryId);
    },
    saveWorkingState(document) {
      return ipcRenderer.invoke('extract:save-working-state', document);
    },
    ingestPdfPath(filePath: string) {
      return ipcRenderer.invoke('extract:ingest-pdf', filePath);
    },
    listProjects() {
      return ipcRenderer.invoke('extract:list-projects');
    },
    createProject(name: string) {
      return ipcRenderer.invoke('extract:create-project', name);
    },
    loadProject(projectId: string) {
      return ipcRenderer.invoke('extract:load-project', projectId);
    },
    addPdfFileToProject(projectId: string, projectName: string, filePath: string) {
      return ipcRenderer.invoke('extract:add-pdf-to-project', projectId, projectName, filePath);
    },
    reprocessCachedDocument(entryId: string, profile: HeuristicProfile) {
      return ipcRenderer.invoke('extract:reprocess-cached', entryId, profile);
    },
    exportTableToXlsx(table: IExtractedTable, options: IExportOptions) {
      return ipcRenderer.invoke('extract:export-xlsx', table, options);
    },
    exportAllTablesToXlsx(fileName, tables, options) {
      return ipcRenderer.invoke('extract:export-all-xlsx', fileName, tables, options);
    },
    discoverInstalledAgents() {
      return ipcRenderer.invoke('extract:discover-agents');
    },
    runAgentTableCommand(agent, prompt, activeTable, options) {
      return ipcRenderer.invoke('extract:run-agent-command', agent, prompt, activeTable, options);
    },
    listPermissions(projectId) {
      return ipcRenderer.invoke('extract:list-permissions', projectId);
    },
    grantPermissions(permissionKeys, scope, projectId) {
      return ipcRenderer.invoke('extract:grant-permissions', permissionKeys, scope, projectId);
    },
    revokePermission(permissionKey, scope, projectId) {
      return ipcRenderer.invoke('extract:revoke-permission', permissionKey, scope, projectId);
    },
    listToolsCatalog() {
      return ipcRenderer.invoke('extract:list-tools-catalog');
    },
  };

  // Publica a API isolada no escopo global do renderer
  contextBridge.exposeInMainWorld('extractApi', api);
}

// Registra a ponte assim que o script de preload é carregado pelo Electron
exposeExtractBridge();
