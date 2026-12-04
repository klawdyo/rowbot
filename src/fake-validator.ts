import type { IValidator, Kind } from './validator.interface.js';

// Implementação falsa para testes: reprova apenas os valores informados
export class FakeValidator implements IValidator {
  // Recebe a lista de textos que devem ser reprovados
  constructor(private readonly invalid: string[] = []) {}

  // Responde sem aplicar nenhuma regra de verdade
  isValid(_kind: Kind, value: string): boolean {
    // Válido é tudo o que não está na lista
    return !this.invalid.includes(value);
  }
}
