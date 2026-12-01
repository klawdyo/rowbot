import type {
  IExtractedTable,
  IExtractionDiagnostics,
  IMergeCandidateGroup,
} from '../../pdf-extraction/domain/extracted-table.interface';

/**
 * Resume um arquivo PDF armazenado dentro de um projeto multi-arquivo.
 */
export interface IProjectPdfFileSummary {
  fileId: string;
  fileName: string;
  sourcePath: string;
  cachedPdfPath: string;
  addedAt: string;
  tableCount: number;
  totalRows: number;
  totalIssues: number;
}

/**
 * Representa o estado completo de um arquivo PDF dentro de um projeto com suas tabelas e diagnósticos.
 */
export interface IProjectPdfFileRecord {
  summary: IProjectPdfFileSummary;
  diagnostics: IExtractionDiagnostics;
  tables: IExtractedTable[];
  mergeCandidates: IMergeCandidateGroup[];
}

/**
 * Resume um projeto persistido em ~/.extract/projects-index.json para a tela Welcome e ferramentas do modelo.
 */
export interface IExtractProjectSummary {
  projectId: string;
  name: string;
  projectDirectoryPath: string;
  createdAt: string;
  updatedAt: string;
  fileCount: number;
  tableCount: number;
  totalRows: number;
  totalIssues: number;
}

/**
 * Representa um projeto completo do Extract contendo um ou múltiplos arquivos PDF e permissões de projeto.
 */
export interface IExtractProject {
  summary: IExtractProjectSummary;
  approvedPermissionKeys: string[];
  files: IProjectPdfFileRecord[];
}
