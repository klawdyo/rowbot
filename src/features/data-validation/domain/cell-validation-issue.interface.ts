/**
 * Define os tipos semânticos detectáveis automaticamente em colunas de tabelas extraídas.
 */
export type SemanticColumnType =
  | 'name'
  | 'email'
  | 'cpf'
  | 'phone'
  | 'numeric'
  | 'date'
  | 'datetime'
  | 'generic';

/**
 * Define os códigos padronizados de inconsistência encontrados em células auditadas.
 */
export type ValidationIssueCode =
  | 'INVALID_EMAIL'
  | 'INVALID_CPF'
  | 'INVALID_PHONE'
  | 'INVALID_NUMBER'
  | 'INVALID_DATE'
  | 'INVALID_DATETIME'
  | 'EMPTY_TYPED_VALUE'
  | 'COMPUTED_RULE_ERROR';

/**
 * Descreve uma inconsistência de validação vinculada a uma célula específica da tabela.
 */
export interface ICellValidationIssue {
  rowId: string;
  columnId: string;
  columnType: 'email' | 'cpf' | 'phone' | 'numeric' | 'date' | 'datetime' | 'generic' | 'name';
  code: ValidationIssueCode;
  message: string;
  rawValue: string;
}
