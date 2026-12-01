import type {
  IExtractedTable,
  IExtractionDiagnostics,
  IMergeCandidateGroup,
} from '../../pdf-extraction/domain/extracted-table.interface';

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
 * Representa um documento completo carregado do cache local com suas tabelas e diagnósticos.
 */
export interface ICachedDocument {
  summary: ICacheEntrySummary;
  diagnostics: IExtractionDiagnostics;
  tables: IExtractedTable[];
  mergeCandidates: IMergeCandidateGroup[];
}
