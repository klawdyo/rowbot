import type { IValidator, Kind } from './validator.interface.js';

// Calcula um dígito verificador do CPF a partir dos primeiros "size" dígitos
function digit(numbers: string, size: number): number {
  // Soma cada dígito multiplicado por um peso decrescente
  let sum = 0;
  for (let i = 0; i < size; i += 1) sum += Number(numbers[i]) * (size + 1 - i);
  // Restos que dariam 10 viram 0
  return ((sum * 10) % 11) % 10;
}

// Confere tamanho, repetição e os dois dígitos verificadores do CPF
function isCpf(value: string): boolean {
  // Recusa caracteres que não pertencem a um CPF
  if (!/^[\d.\-\s]+$/.test(value)) return false;
  // Trabalha só com os números
  const numbers = value.replace(/\D/g, '');
  // Exige 11 dígitos que não sejam todos iguais
  if (numbers.length !== 11 || /^(\d)\1{10}$/.test(numbers)) return false;
  // Compara os dois verificadores calculados com os informados
  return digit(numbers, 9) === Number(numbers[9]) && digit(numbers, 10) === Number(numbers[10]);
}

// Confere o formato básico de um e-mail
function isEmail(value: string): boolean {
  // Um único arroba, sem espaços e com ponto no domínio
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

// Confere um telefone brasileiro com DDD
function isPhone(value: string): boolean {
  // Recusa letras e símbolos estranhos
  if (!/^[\d()\-\s+]+$/.test(value)) return false;
  // Trabalha só com os números
  const numbers = value.replace(/\D/g, '');
  // Fixo tem 10 dígitos; celular tem 11 e começa com 9 depois do DDD
  return numbers.length === 10 || (numbers.length === 11 && numbers[2] === '9');
}

// Implementação real da porta de validação
export class Validator implements IValidator {
  // Encaminha o texto para a regra do tipo informado
  isValid(kind: Kind, value: string): boolean {
    // Escolhe a regra correspondente
    const rules = { cpf: isCpf, email: isEmail, phone: isPhone };
    return rules[kind](value);
  }
}
