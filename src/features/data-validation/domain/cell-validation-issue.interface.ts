/**
 * Define os tipos semânticos detectáveis automaticamente em colunas de tabelas extraídas.
 */
export type SemanticColumnType = 'name' | 'email' | 'cpf' | 'phone' | 'generic';

/**
 * Define os códigos padronizados de inconsistência encontrados em células auditadas.
 */
export type ValidationIssueCode =
  | 'INVALID_EMAIL'
  | 'INVALID_CPF'
  | 'INVALID_PHONE'
  | 'EMPTY_TYPED_VALUE';

/**
 * Descreve uma inconsistência de validação vinculada a uma célula específica da tabela.
 */
export interface ICellValidationIssue {
  rowId: string;
  columnId: string;
  columnType: 'email' | 'cpf' | 'phone';
  code: ValidationIssueCode;
  message: string;
  rawValue: string;
}
