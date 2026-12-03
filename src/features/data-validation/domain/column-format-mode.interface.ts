import type { SemanticColumnType } from './cell-validation-issue.interface';

/**
 * Define os modos determinísticos de exibição/formatação suportados localmente via Value-Objects.
 */
export type ColumnFormatMode =
  | 'original'
  | 'mask'
  | 'mask-country'
  | 'raw'
  | 'redact'
  | 'normalize'
  | 'title-case-ptbr'
  | 'numeric-ptbr'
  | 'numeric-ptbr-2'
  | 'numeric-percent-br'
  | 'numeric-integer'
  | 'numeric-iso'
  | 'date-numeric-br'
  | 'date-full-br'
  | 'date-iso'
  | 'datetime-br'
  | 'datetime-full-br'
  | 'date-only-br'
  | 'time-only'
  | 'datetime-iso';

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
 * Resume o resultado da alteração do modo de exibição determinístico de uma coluna (sem mutar valores internos).
 */
export interface IColumnFormatExecutionResult {
  columnId: string;
  columnHeader: string;
  mode: ColumnFormatMode;
  formattedRows: number;
  skippedInvalidRows: number;
}
