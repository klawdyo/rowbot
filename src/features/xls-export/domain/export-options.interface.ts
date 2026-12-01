import type { SemanticColumnType } from '../../data-validation/domain/cell-validation-issue.interface';

/**
 * Define o formato de planilha oficial suportado na exportação (.xlsx OpenXML).
 */
export type SpreadsheetExportFormat = 'xlsx';

/**
 * Define o escopo de linhas incluídas na planilha exportada.
 */
export type ExportRowScope = 'all' | 'valid-only' | 'filtered';

/**
 * Configura a inclusão e a ordem de uma coluna durante a exportação.
 */
export interface IExportColumnConfig {
  columnId: string;
  header: string;
  semanticType: SemanticColumnType;
  included: boolean;
}

/**
 * Agrupa todas as opções configuráveis para exportação em .xlsx.
 */
export interface IExportOptions {
  format: SpreadsheetExportFormat;
  includeHeader: boolean;
  rowScope: ExportRowScope;
  columns: IExportColumnConfig[];
}

/**
 * Representa uma aba individual pronta para escrita em arquivo .xlsx.
 */
export interface ISpreadsheetWorksheetPayload {
  sheetName: string;
  headers: string[];
  includeHeader: boolean;
  textColumnIndexes: number[];
  rows: string[][];
}
