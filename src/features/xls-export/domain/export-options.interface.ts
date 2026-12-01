import type { SemanticColumnType } from '../../data-validation/domain/cell-validation-issue.interface';

/**
 * Define os formatos de planilha suportados na exportação.
 */
export type SpreadsheetExportFormat = 'xls' | 'xlsx';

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
 * Agrupa todas as opções configuráveis para exportação em .xls ou .xlsx.
 */
export interface IExportOptions {
  format: SpreadsheetExportFormat;
  includeHeader: boolean;
  rowScope: ExportRowScope;
  columns: IExportColumnConfig[];
}
