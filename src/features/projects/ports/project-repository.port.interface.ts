import type { IExtractPdfTablesOutput } from '../../pdf-extraction/application/extract-pdf-tables.use-case';
import type {
  IExtractProject,
  IExtractProjectSummary,
  IProjectPdfFileRecord,
} from '../domain/extract-project.interface';

/**
 * Define a porta de persistência para projetos multi-PDF em ~/.extract/projects/.
 */
export interface IProjectRepositoryPort {
  getRootDirectory(): string;
  listProjects(): Promise<IExtractProjectSummary[]>;
  createProject(name: string): Promise<IExtractProject>;
  loadProject(projectId: string): Promise<IExtractProject>;
  addPdfFileToProject(
    projectId: string,
    sourcePdfPath: string,
    extraction: IExtractPdfTablesOutput,
  ): Promise<{ project: IExtractProject; addedFile: IProjectPdfFileRecord }>;
  saveFileWorkingState(projectId: string, fileRecord: IProjectPdfFileRecord): Promise<IExtractProject>;
  renameProject(projectId: string, newName: string): Promise<IExtractProjectSummary>;
  renameProjectFile(projectId: string, fileId: string, newFileName: string): Promise<IExtractProject>;
  removeProjectFile(projectId: string, fileId: string): Promise<IExtractProject>;
  deleteProject(projectId: string): Promise<void>;
  grantProjectPermission(projectId: string, permissionKey: string): Promise<string[]>;
  revokeProjectPermission(projectId: string, permissionKey: string): Promise<string[]>;
  getProjectPermissions(projectId: string): Promise<string[]>;
}
