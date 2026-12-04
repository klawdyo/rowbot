// Tipos de dado que a demonstração sabe conferir
export type Kind = 'cpf' | 'email' | 'phone';

// Porta única de validação: a página depende só deste contrato
export interface IValidator {
  // Indica se o texto é válido para o tipo informado
  isValid(kind: Kind, value: string): boolean;
}
