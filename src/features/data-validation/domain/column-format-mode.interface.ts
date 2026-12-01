import type { SemanticColumnType } from './cell-validation-issue.interface';

/**
 * Define os modos determinísticos de formatação suportados localmente via Value-Objects.
 */
export type ColumnFormatMode =
  | 'mask'
  | 'mask-country'
  | 'raw'
  | 'redact'
  | 'normalize'
  | 'title-case-ptbr';

/**
 * Descreve uma opção de formatação local exibida no cabeçalho de uma coluna semântica.
 */
export interface IColumnFormatOption {
  mode: ColumnFormatMode;
  label: string;
  example: string;
}

/**
 * Descreve uma intenção determinística identificada no chat que pode rodar 100% localmente sem nuvem.
 */
export interface IDeterministicLocalToolPlan {
  toolName: string;
  targetType: Exclude<SemanticColumnType, 'generic'>;
  mode: ColumnFormatMode;
  description: string;
}

/**
 * Resume o resultado de uma formatação determinística aplicada sobre uma coluna da tabela.
 */
export interface IColumnFormatExecutionResult {
  columnId: string;
  columnHeader: string;
  mode: ColumnFormatMode;
  updatedRows: number;
  skippedInvalidRows: number;
}
