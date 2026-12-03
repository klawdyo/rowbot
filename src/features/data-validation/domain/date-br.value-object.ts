import { DateBR } from 'date-br';

/**
 * Modos de formatação suportados pelos Value Objects DateBr e DateTimeBr.
 */
export type DateFormatMode =
  | 'date-numeric-br'
  | 'date-full-br'
  | 'date-iso'
  | 'datetime-br'
  | 'datetime-full-br'
  | 'date-only-br'
  | 'time-only'
  | 'datetime-iso';

const PTBR_MONTH_NAMES = [
  'janeiro',
  'fevereiro',
  'março',
  'abril',
  'maio',
  'junho',
  'julho',
  'agosto',
  'setembro',
  'outubro',
  'novembro',
  'dezembro',
];

/**
 * Constrói e valida uma instância Date real garantindo que dia/mês não transbordaram (ex.: 31/02).
 */
function buildValidatedDate(
  year: number,
  month: number,
  day: number,
  hour = 0,
  minute = 0,
  second = 0,
): Date | null {
  if (
    !Number.isInteger(year) ||
    !Number.isInteger(month) ||
    !Number.isInteger(day) ||
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > 31 ||
    hour < 0 ||
    hour > 23 ||
    minute < 0 ||
    minute > 59 ||
    second < 0 ||
    second > 59
  ) {
    return null;
  }

  const candidate = new Date(year, month - 1, day, hour, minute, second, 0);
  if (
    Number.isNaN(candidate.getTime()) ||
    candidate.getFullYear() !== year ||
    candidate.getMonth() !== month - 1 ||
    candidate.getDate() !== day
  ) {
    return null;
  }

  return candidate;
}

/**
 * Faz o parse unificado usando klawdyo/date-br para formatos PT-BR e Date nativo para formatos ISO/inglês.
 */
function parseDateUnified(rawInput: string | Date): { date: Date; hasExplicitTime: boolean } {
  if (rawInput instanceof Date) {
    if (Number.isNaN(rawInput.getTime())) {
      throw new Error('Data inválida.');
    }
    const hasExplicitTime =
      rawInput.getHours() !== 0 || rawInput.getMinutes() !== 0 || rawInput.getSeconds() !== 0;
    return { date: new Date(rawInput.getTime()), hasExplicitTime };
  }

  const trimmed = rawInput.trim();
  if (!trimmed) {
    throw new Error('Data vazia.');
  }

  // 1. Tenta ISO estrito YYYY-MM-DD (com ou sem hora) sem sofrer deslocamento de fuso UTC
  const isoMatch = trimmed.match(
    /^(\d{4})-(\d{2})-(\d{2})(?:[T\s](\d{2}):(\d{2})(?::(\d{2}))?(?:\.\d+)?(?:Z|[+-]\d{2}:?\d{2})?)?$/i,
  );
  if (isoMatch) {
    const hasTime = Boolean(isoMatch[4]);
    const valid = buildValidatedDate(
      Number(isoMatch[1]),
      Number(isoMatch[2]),
      Number(isoMatch[3]),
      Number(isoMatch[4] ?? 0),
      Number(isoMatch[5] ?? 0),
      Number(isoMatch[6] ?? 0),
    );
    if (valid) {
      return { date: valid, hasExplicitTime: hasTime };
    }
  }

  // 2. Tenta parser oficial brasileiro klawdyo/date-br (DD/MM/YYYY, "03 de dezembro de 2026", "às 14h30", etc.)
  try {
    const brParser = new DateBR(trimmed);
    const parsedBr = brParser.parse();
    if (parsedBr) {
      const valid = buildValidatedDate(
        Number(parsedBr.year),
        Number(parsedBr.month),
        Number(parsedBr.day),
        Number(parsedBr.hour),
        Number(parsedBr.minute),
        Number(parsedBr.second),
      );
      if (valid) {
        const hasTime = /(?:às|\d{1,2}[:h]\d{2}|\d{1,2}h)/i.test(trimmed);
        return { date: valid, hasExplicitTime: hasTime };
      }
      throw new Error(`Data de calendário inválida: "${trimmed}"`);
    }
  } catch (err) {
    if (err instanceof Error && err.message.startsWith('Data de calendário inválida')) {
      throw err;
    }
    // Segue para fallback nativo em inglês se o mês não for PT-BR
  }

  // 3. Fallback paralelo com Date nativo para formatos em inglês (ex.: "Dec 3, 2026", "December 3, 2026 14:30")
  if (!/^\d+$/.test(trimmed)) {
    const nativeDate = new Date(trimmed);
    if (!Number.isNaN(nativeDate.getTime())) {
      const hasTime = /(?:\d{1,2}:\d{2}|am|pm)/i.test(trimmed);
      return { date: nativeDate, hasExplicitTime: hasTime };
    }
  }

  throw new Error(`Data inválida: "${rawInput}"`);
}

/**
 * Formata uma instância Date em um dos padrões de exibição suportados em PT-BR ou ISO.
 */
function formatDateWithMode(date: Date, mode: DateFormatMode): string {
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const yyyy = String(date.getFullYear());
  const hh = String(date.getHours()).padStart(2, '0');
  const min = String(date.getMinutes()).padStart(2, '0');
  const ss = String(date.getSeconds()).padStart(2, '0');
  const monthName = PTBR_MONTH_NAMES[date.getMonth()];

  switch (mode) {
    case 'date-numeric-br':
    case 'date-only-br':
      return `${dd}/${mm}/${yyyy}`;
    case 'date-full-br':
      return `${date.getDate()} de ${monthName} de ${yyyy}`;
    case 'date-iso':
      return `${yyyy}-${mm}-${dd}`;
    case 'time-only':
      return `${hh}:${min}`;
    case 'datetime-full-br':
      return `${date.getDate()} de ${monthName} de ${yyyy}, ${hh}:${min}`;
    case 'datetime-iso':
      return `${yyyy}-${mm}-${dd}T${hh}:${min}:${ss}`;
    case 'datetime-br':
    default:
      return `${dd}/${mm}/${yyyy} ${hh}:${min}`;
  }
}

/**
 * Value Object imutável para datas (sem componente de hora relevante), mantendo Date no centro
 * e valor interno canônico ISO (YYYY-MM-DD).
 */
export class DateBr {
  public readonly date: Date;
  public readonly value: string;

  /**
   * Constrói e valida uma data a partir de formato brasileiro (via date-br) ou inglês/ISO.
   */
  constructor(rawInput: string | Date) {
    const parsed = parseDateUnified(rawInput);
    this.date = new Date(
      parsed.date.getFullYear(),
      parsed.date.getMonth(),
      parsed.date.getDate(),
      0,
      0,
      0,
      0,
    );
    this.value = formatDateWithMode(this.date, 'date-iso');
  }

  /**
   * Verifica se uma string representa uma data válida em PT-BR ou inglês/ISO.
   */
  public static isValid(rawInput: string | Date): boolean {
    try {
      new DateBr(rawInput);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Projeta a data para exibição no formato desejado preservando o Date interno imutável.
   */
  public format(mode: DateFormatMode = 'date-numeric-br'): string {
    return formatDateWithMode(this.date, mode);
  }

  /**
   * Devolve cópia imutável do objeto Date interno.
   */
  public toDate(): Date {
    return new Date(this.date.getTime());
  }

  /**
   * Retorna a representação canônica ISO (YYYY-MM-DD).
   */
  public toString(): string {
    return this.value;
  }
}

/**
 * Value Object imutável para data e hora (DateTime), mantendo Date no centro
 * e valor interno canônico ISO (YYYY-MM-DDTHH:mm:ss).
 */
export class DateTimeBr {
  public readonly date: Date;
  public readonly value: string;
  public readonly hasExplicitTime: boolean;

  /**
   * Constrói e valida uma data/hora a partir de formato brasileiro (via date-br) ou inglês/ISO.
   */
  constructor(rawInput: string | Date) {
    const parsed = parseDateUnified(rawInput);
    this.date = parsed.date;
    this.hasExplicitTime = parsed.hasExplicitTime;
    this.value = formatDateWithMode(this.date, 'datetime-iso');
  }

  /**
   * Verifica se uma string representa uma data/hora válida em PT-BR ou inglês/ISO.
   */
  public static isValid(rawInput: string | Date): boolean {
    try {
      new DateTimeBr(rawInput);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Projeta a data/hora para exibição (completa, sem hora, só hora ou ISO) preservando o Date interno.
   */
  public format(mode: DateFormatMode = 'datetime-br'): string {
    return formatDateWithMode(this.date, mode);
  }

  /**
   * Devolve cópia imutável do objeto Date interno.
   */
  public toDate(): Date {
    return new Date(this.date.getTime());
  }

  /**
   * Retorna a representação canônica ISO (YYYY-MM-DDTHH:mm:ss).
   */
  public toString(): string {
    return this.value;
  }
}
