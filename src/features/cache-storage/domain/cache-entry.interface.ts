import type {
  IExtractedTable,
  IExtractionDiagnostics,
  IMergeCandidateGroup,
} from '../../pdf-extraction/domain/extracted-table.interface';
import type { IProjectPdfFileSummary } from '../../projects/domain/extract-project.interface';

/**
 * Resume uma entrada persistida no cache local (~/.extract/) para exibição em recentes e sidebar.
 */
export interface ICacheEntrySummary {
  id: string;
  fileName: string;
  sourcePath: string;
  cacheDirectoryPath: string;
  analyzedAt: string;
  tableCount: number;
  totalRows: number;
  totalIssues: number;
}

/**
 * Vincula um arquivo PDF pertencente ao projeto ativo às tabelas extraídas dele.
 */
export interface IAttachedProjectFile {
  summary: IProjectPdfFileSummary;
  diagnostics: IExtractionDiagnostics;
  tableIds: string[];
}

/**
 * Representa um documento/projeto completo carregado do cache local com um ou múltiplos arquivos PDF.
 */
export interface ICachedDocument {
  summary: ICacheEntrySummary;
  diagnostics: IExtractionDiagnostics;
  tables: IExtractedTable[];
  mergeCandidates: IMergeCandidateGroup[];
  projectId?: string;
  attachedFiles?: IAttachedProjectFile[];
}
