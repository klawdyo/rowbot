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
  computedDisplayExpression?: string;
  computedDisplayDescription?: string;
}

/**
 * Representa uma linha de dados extraída com referência à página de origem no PDF.
 */
export interface ITableRow {
  id: string;
  sourcePage: number;
  cells: Record<string, string>;
  computedDisplayCells?: Record<string, string>;
}

/**
 * Define o intervalo de páginas de onde uma tabela foi reconstruída.
 */
export interface IPageRange {
  start: number;
  end: number;
}

/**
 * Representa a preferência salva de inclusão e ordem de uma coluna na exportação .xlsx.
 */
export interface ITableExportColumnPreference {
  columnId: string;
  included: boolean;
}

/**
 * Armazena as preferências de exportação de uma tabela para restauração entre sessões.
 */
export interface ITableExportPreferences {
  includeHeader: boolean;
  rowScope: 'all' | 'valid-only' | 'filtered';
  columns: ITableExportColumnPreference[];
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
  exportPreferences?: ITableExportPreferences;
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
