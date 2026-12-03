/**
 * Modos de formatação suportados pelo Value Object NumericBr.
 */
export type NumericFormatMode =
  | 'numeric-ptbr'
  | 'numeric-ptbr-2'
  | 'numeric-percent-br'
  | 'numeric-integer'
  | 'numeric-iso';

/**
 * Value Object imutável para números no padrão brasileiro (vírgula decimal) e internacional (ponto decimal),
 * mantendo o valor numérico puro no centro e expondo projeções formatadas sem mutar o dado interno.
 */
export class NumericBr {
  public readonly numericValue: number;
  public readonly value: string;
  private readonly rawCanonical: string;

  /**
   * Constrói e valida um NumericBr a partir de string PT-BR/ISO ou número JS, lançando erro se inválido.
   */
  constructor(rawInput: string | number) {
    if (typeof rawInput === 'number') {
      if (!Number.isFinite(rawInput)) {
        throw new Error(`Valor numérico inválido: ${String(rawInput)}`);
      }
      this.numericValue = rawInput;
      this.rawCanonical = String(rawInput);
      this.value = this.rawCanonical;
      return;
    }

    const cleaned = rawInput.trim().replace(/%$/, '').trim();
    if (!cleaned || !/^-?[\d.,]+$/.test(cleaned)) {
      throw new Error(`Valor numérico inválido: "${rawInput}"`);
    }

    // Normaliza separador de milhar e vírgula decimal brasileira para ponto canônico
    let canonical = cleaned;
    if (cleaned.includes(',') && cleaned.includes('.')) {
      canonical = cleaned.replace(/\./g, '').replace(',', '.');
    } else if (cleaned.includes(',')) {
      canonical = cleaned.replace(',', '.');
    }

    const parsed = Number(canonical);
    if (!Number.isFinite(parsed)) {
      throw new Error(`Valor numérico inválido: "${rawInput}"`);
    }

    this.numericValue = parsed;
    this.rawCanonical = canonical;
    this.value = canonical;
  }

  /**
   * Verifica de forma estática se um texto representa um número válido no padrão PT-BR ou internacional.
   */
  public static isValid(rawInput: string | number): boolean {
    try {
      new NumericBr(rawInput);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Projeta o número para exibição no formato solicitado preservando o valor interno imutável.
   */
  public format(mode: NumericFormatMode = 'numeric-ptbr'): string {
    switch (mode) {
      case 'numeric-iso':
        return this.rawCanonical;
      case 'numeric-integer':
        return String(Math.round(this.numericValue));
      case 'numeric-ptbr-2':
        return this.numericValue.toFixed(2).replace('.', ',');
      case 'numeric-percent-br':
        return `${this.rawCanonical.replace('.', ',')}%`;
      case 'numeric-ptbr':
      default:
        return this.rawCanonical.replace('.', ',');
    }
  }

  /**
   * Retorna o número JS puro armazenado no centro do Value Object.
   */
  public toNumber(): number {
    return this.numericValue;
  }

  /**
   * Retorna o valor numérico primitivo para compatibilidade com operadores JS.
   */
  public valueOf(): number {
    return this.numericValue;
  }

  /**
   * Retorna a representação canônica interna com ponto decimal (compatível com .value).
   */
  public toString(): string {
    return this.value;
  }
}
