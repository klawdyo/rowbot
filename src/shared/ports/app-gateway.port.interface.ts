import type {
  IAgentDecisionLogEntry,
  IAgentDescriptor,
  IAgentPreferences,
  IAgentTableCommandResponse,
  IAgentToolContinuation,
  IChatConversationStoreSnapshot,
  IChatExecutionStep,
} from '../../features/agent-chat/domain/agent-chat.interface';
import type { IToolDescriptorForUi } from '../../features/agent-tools/domain/tool-definition.interface';
import type {
  ICacheEntrySummary,
  ICachedDocument,
} from '../../features/cache-storage/domain/cache-entry.interface';
import type { IExtractedTable } from '../../features/pdf-extraction/domain/extracted-table.interface';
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
 * Define a porta de saída consumida pelas stores Pinia do renderer para isolar o Electron IPC.
 */
export interface IAppGatewayPort {
  listRecentEntries(): Promise<ICacheEntrySummary[]>;
  listProjects(): Promise<IExtractProjectSummary[]>;
  loadProject(projectId: string): Promise<IExtractProject>;
  renameProject(projectId: string, newName: string): Promise<IExtractProjectSummary>;
  renameProjectFile(projectId: string, fileId: string, newFileName: string): Promise<IExtractProject>;
  removeProjectFile(projectId: string, fileId: string): Promise<IExtractProject>;
  deleteProject(projectId: string): Promise<void>;
  openProjectFile(projectId: string, fileId: string): Promise<void>;
  loadCachedDocument(entryId: string): Promise<ICachedDocument>;
  deleteCachedEntry(entryId: string): Promise<void>;
  openOriginalPdf(entryId: string): Promise<void>;
  saveWorkingState(document: ICachedDocument): Promise<void>;
  ingestPdfFile(fileName: string, sourcePath: string): Promise<ICachedDocument>;
  ingestFilesAsProject(files: Array<{ fileName: string; sourcePath: string }>): Promise<IExtractProject>;
  addPdfToProject(
    projectId: string,
    projectName: string,
    fileName: string,
    sourcePath: string,
  ): Promise<{ projectId: string; addedFile: IProjectPdfFileRecord }>;
  reprocessCachedDocument(
    entryId: string,
    profile: 'standard' | 'dense-columns' | 'loose-alignment',
  ): Promise<ICachedDocument>;
  exportSpreadsheet(
    table: IExtractedTable,
    options: IExportOptions,
  ): Promise<{ filePath: string; exportedRows: number }>;
  exportAllTablesSpreadsheet(
    fileName: string,
    tables: IExtractedTable[],
    options: Pick<IExportOptions, 'includeHeader' | 'rowScope'>,
  ): Promise<{ filePath: string; exportedRows: number; sheetCount: number }>;
  discoverInstalledAgents(): Promise<IAgentDescriptor[]>;
  runAgentTableCommand(
    agent: IAgentDescriptor,
    prompt: string,
    activeTable: IExtractedTable,
    options?: {
      projectId?: string;
      cloudDataApproved?: boolean;
      continuation?: IAgentToolContinuation;
    },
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
  loadAgentPreferences(): Promise<IAgentPreferences>;
  saveAgentPreferences(preferences: IAgentPreferences): Promise<void>;
  loadProjectConversations(projectId: string): Promise<IChatConversationStoreSnapshot>;
  saveProjectConversations(
    projectId: string,
    snapshot: IChatConversationStoreSnapshot,
  ): Promise<void>;
  appendDecisionLog?(entry: IAgentDecisionLogEntry): Promise<void>;
  onAgentStepEvent?(listener: (step: IChatExecutionStep) => void): () => void;
}
