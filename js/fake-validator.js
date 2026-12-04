// Implementação falsa para testes: reprova apenas os valores informados
export class FakeValidator {
    invalid;
    // Recebe a lista de textos que devem ser reprovados
    constructor(invalid = []) {
        this.invalid = invalid;
    }
    // Responde sem aplicar nenhuma regra de verdade
    isValid(_kind, value) {
        // Válido é tudo o que não está na lista
        return !this.invalid.includes(value);
    }
}
