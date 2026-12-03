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
    pickFiles(): Promise<string[]> {
      return ipcRenderer.invoke('extract:pick-files');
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
    ingestFilesAsProject(filePaths: string[]) {
      return ipcRenderer.invoke('extract:ingest-files-as-project', filePaths);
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
    renameProject(projectId: string, newName: string) {
      return ipcRenderer.invoke('extract:rename-project', projectId, newName);
    },
    renameProjectFile(projectId: string, fileId: string, newFileName: string) {
      return ipcRenderer.invoke('extract:rename-project-file', projectId, fileId, newFileName);
    },
    removeProjectFile(projectId: string, fileId: string) {
      return ipcRenderer.invoke('extract:remove-project-file', projectId, fileId);
    },
    deleteProject(projectId: string) {
      return ipcRenderer.invoke('extract:delete-project', projectId);
    },
    openProjectFile(projectId: string, fileId: string) {
      return ipcRenderer.invoke('extract:open-project-file', projectId, fileId);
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
    loadAgentPreferences() {
      return ipcRenderer.invoke('extract:load-agent-preferences');
    },
    saveAgentPreferences(preferences) {
      return ipcRenderer.invoke('extract:save-agent-preferences', preferences);
    },
    loadProjectConversations(projectId) {
      return ipcRenderer.invoke('extract:load-project-conversations', projectId);
    },
    saveProjectConversations(projectId, snapshot) {
      return ipcRenderer.invoke('extract:save-project-conversations', projectId, snapshot);
    },
    appendDecisionLog(entry) {
      return ipcRenderer.invoke('extract:append-decision-log', entry);
    },
    onAgentStepEvent(listener) {
      const handler = (_event: Electron.IpcRendererEvent, step: unknown) => {
        listener(step as never);
      };
      ipcRenderer.on('extract:agent-step-event', handler);
      return () => ipcRenderer.removeListener('extract:agent-step-event', handler);
    },
    getAutoUpdateStatus() {
      return ipcRenderer.invoke('rowbot:get-auto-update-status');
    },
    checkForUpdates() {
      return ipcRenderer.invoke('rowbot:check-for-updates');
    },
    installAutoUpdate() {
      return ipcRenderer.invoke('rowbot:install-auto-update');
    },
    onAutoUpdateStatus(listener) {
      const handler = (_event: Electron.IpcRendererEvent, status: unknown) => {
        listener(status as never);
      };
      ipcRenderer.on('rowbot:auto-update-status', handler);
      return () => ipcRenderer.removeListener('rowbot:auto-update-status', handler);
    },
  };

  // Publica a API isolada no escopo global do renderer
  contextBridge.exposeInMainWorld('extractApi', api);
}

// Registra a ponte assim que o script de preload é carregado pelo Electron
exposeExtractBridge();
