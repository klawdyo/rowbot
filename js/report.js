// Conta quantas linhas têm ao menos um campo inválido
export function countBad(rows, validator) {
    // Filtra as linhas em que algum campo é reprovado
    return rows.filter((row) => row.some((f) => !validator.isValid(f.kind, f.value))).length;
}
