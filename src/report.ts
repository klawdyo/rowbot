import type { IValidator, Kind } from './validator.interface.js';

// Uma célula conferível: tipo e conteúdo atual
export interface IField {
  kind: Kind;
  value: string;
}

// Conta quantas linhas têm ao menos um campo inválido
export function countBad(rows: IField[][], validator: IValidator): number {
  // Filtra as linhas em que algum campo é reprovado
  return rows.filter((row) => row.some((f) => !validator.isValid(f.kind, f.value))).length;
}
