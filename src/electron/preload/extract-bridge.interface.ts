import type {
  IAgentDescriptor,
  IAgentTableCommandResponse,
  IAgentToolContinuation,
} from '../../features/agent-chat/domain/agent-chat.interface';
import type { IToolDescriptorForUi } from '../../features/agent-tools/domain/tool-definition.interface';
import type {
  BrandAccentPalette,
  ThemeMode,
} from '../../features/theme-and-branding/domain/brand-theme.interface';
import type {
  ICacheEntrySummary,
  ICachedDocument,
} from '../../features/cache-storage/domain/cache-entry.interface';
import type { IExtractedTable } from '../../features/pdf-extraction/domain/extracted-table.interface';
import type { HeuristicProfile } from '../../features/pdf-extraction/domain/pdf-token.interface';
import type {
  IPermissionSnapshot,
  PermissionGrantScope,
} from '../../features/permissions/domain/permission-rule.interface';
import type {
  IExtractProject,
  IExtractProjectSummary,
  IProjectPdfFileRecord,
} from '../../features/projects/domain/extract-project.interface';
import type { IExportOptions } from '../../features/xls-export/domain/export-options.interface';

/**
 * Define o contrato tipado exposto ao renderer em window.extractApi via Electron contextBridge.
 */
export interface IExtractBridge {
  getPathForFile(file: File): string;
  pickPdfFile(): Promise<string | null>;
  syncWindowChrome(theme: ThemeMode, palette: BrandAccentPalette): Promise<void>;
  listRecentEntries(): Promise<ICacheEntrySummary[]>;
  loadCachedDocument(entryId: string): Promise<ICachedDocument>;
  deleteCachedEntry(entryId: string): Promise<void>;
  openOriginalPdf(entryId: string): Promise<void>;
  saveWorkingState(document: ICachedDocument): Promise<void>;
  ingestPdfPath(filePath: string): Promise<ICachedDocument>;
  listProjects(): Promise<IExtractProjectSummary[]>;
  createProject(name: string): Promise<IExtractProject>;
  loadProject(projectId: string): Promise<IExtractProject>;
  addPdfFileToProject(
    projectId: string,
    projectName: string,
    filePath: string,
  ): Promise<{ project: IExtractProject; addedFile: IProjectPdfFileRecord }>;
  reprocessCachedDocument(
    entryId: string,
    profile: HeuristicProfile,
  ): Promise<ICachedDocument>;
  exportTableToXlsx(
    table: IExtractedTable,
    options: IExportOptions,
  ): Promise<{ filePath: string; exportedRows: number } | null>;
  exportAllTablesToXlsx(
    fileName: string,
    tables: IExtractedTable[],
    options: Pick<IExportOptions, 'includeHeader' | 'rowScope'>,
  ): Promise<{ filePath: string; exportedRows: number; sheetCount: number } | null>;
  discoverInstalledAgents(): Promise<IAgentDescriptor[]>;
  runAgentTableCommand(
    agent: IAgentDescriptor,
    prompt: string,
    activeTable: IExtractedTable,
    options?: { projectId?: string; continuation?: IAgentToolContinuation },
  ): Promise<IAgentTableCommandResponse>;
  listPermissions(projectId?: string): Promise<IPermissionSnapshot>;
  grantPermissions(
    permissionKeys: string[],
    scope: PermissionGrantScope,
    projectId?: string,
  ): Promise<IPermissionSnapshot>;
  revokePermission(
    permissionKey: string,
    scope: PermissionGrantScope,
    projectId?: string,
  ): Promise<IPermissionSnapshot>;
  listToolsCatalog(): Promise<IToolDescriptorForUi[]>;
}

declare global {
  interface Window {
    extractApi?: IExtractBridge;
  }
}
