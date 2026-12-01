import type {
  ICellValidationIssue,
  SemanticColumnType,
} from '../../data-validation/domain/cell-validation-issue.interface';
import type { ColumnFormatMode } from '../../data-validation/domain/column-format-mode.interface';

/**
 * Representa uma coluna detectada em uma tabela extraída de PDF.
 */
export interface ITableColumn {
  id: string;
  header: string;
  semanticType: SemanticColumnType;
  confidence: number;
  displayFormat?: ColumnFormatMode;
}

/**
 * Representa uma linha de dados extraída com referência à página de origem no PDF.
 */
export interface ITableRow {
  id: string;
  sourcePage: number;
  cells: Record<string, string>;
}

/**
 * Define o intervalo de páginas de onde uma tabela foi reconstruída.
 */
export interface IPageRange {
  start: number;
  end: number;
}

/**
 * Representa uma tabela completa extraída, já costurada por heurísticas multi-página.
 */
export interface IExtractedTable {
  id: string;
  name: string;
  pageRange: IPageRange;
  columns: ITableColumn[];
  rows: ITableRow[];
  issues: ICellValidationIssue[];
}

/**
 * Descreve um grupo de tabelas com mesma assinatura de colunas candidatas à unificação.
 */
export interface IMergeCandidateGroup {
  groupId: string;
  tableIds: string[];
  sharedHeaders: string[];
  resolved: boolean;
  merged: boolean;
}

/**
 * Consolida os diagnósticos das heurísticas aplicadas na leitura do PDF.
 */
export interface IExtractionDiagnostics {
  totalPages: number;
  repeatedHeadersRemoved: number;
  discardedTextBlocks: number;
  heuristicProfile: 'standard' | 'dense-columns' | 'loose-alignment';
}
