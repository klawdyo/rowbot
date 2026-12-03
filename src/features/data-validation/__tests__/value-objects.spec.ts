import { describe, expect, it } from 'vitest';
import { DateBr, DateTimeBr } from '../domain/date-br.value-object';
import { formatCellDeterministically, formatCellForDisplay } from '../domain/deterministic-column-formatter.service';
import { NumericBr } from '../domain/numeric-br.value-object';
import { classifyColumnSemanticType, validateCellValue } from '../domain/validation-br.service';

describe('Value Objects (NumericBr, DateBr, DateTimeBr)', () => {
  it('NumericBr parses PT-BR/ISO numbers, keeps canonical dot value and formats cleanly', () => {
    const num = new NumericBr('1.234,56');
    expect(num.toNumber()).toBe(1234.56);
    expect(num.value).toBe('1234.56');
    expect(num.format('numeric-ptbr')).toBe('1234,56');
    expect(num.format('numeric-percent-br')).toBe('1234,56%');
    expect(num.format('numeric-integer')).toBe('1235');
    expect(num.format('numeric-iso')).toBe('1234.56');

    expect(() => new NumericBr('abc')).toThrow();
    expect(formatCellForDisplay('numeric', 'original', '96.46')).toBe('96,46');
  });

  it('DateBr parses PT-BR dates (via klawdyo/date-br) and English/ISO dates, rejecting invalid calendar dates', () => {
    const brSlash = new DateBr('03/12/2026');
    expect(brSlash.value).toBe('2026-12-03');
    expect(brSlash.format('date-numeric-br')).toBe('03/12/2026');
    expect(brSlash.format('date-full-br')).toBe('3 de dezembro de 2026');
    expect(brSlash.format('date-iso')).toBe('2026-12-03');

    const brExtenso = new DateBr('03 de dezembro de 2026');
    expect(brExtenso.value).toBe('2026-12-03');

    const enDate = new DateBr('Dec 3, 2026');
    expect(enDate.value).toBe('2026-12-03');

    const isoDate = new DateBr('2026-12-03');
    expect(isoDate.value).toBe('2026-12-03');

    // Rejeita datas inválidas de calendário (ex.: 31 de fevereiro)
    expect(() => new DateBr('31/02/2026')).toThrow();
    expect(DateBr.isValid('31/02/2026')).toBe(false);
    expect(validateCellValue('r1', 'c1', 'date', '31/02/2026')?.code).toBe('INVALID_DATE');
  });

  it('DateTimeBr parses PT-BR and English/ISO timestamps and projects all display modes', () => {
    const dtBr = new DateTimeBr('03/12/2026 às 14:30');
    expect(dtBr.hasExplicitTime).toBe(true);
    expect(dtBr.value).toBe('2026-12-03T14:30:00');
    expect(dtBr.format('datetime-br')).toBe('03/12/2026 14:30');
    expect(dtBr.format('datetime-full-br')).toBe('3 de dezembro de 2026, 14:30');
    expect(dtBr.format('date-only-br')).toBe('03/12/2026');
    expect(dtBr.format('time-only')).toBe('14:30');

    const dtIso = new DateTimeBr('2026-12-03T09:15:00');
    expect(dtIso.format('datetime-br')).toBe('03/12/2026 09:15');

    expect(formatCellDeterministically('datetime', 'date-only-br', '2026-12-03T14:30:00').formatted).toBe(
      '03/12/2026',
    );
  });

  it('classifies date and datetime columns automatically without confusing with generic text', () => {
    expect(
      classifyColumnSemanticType('Data de Nascimento', ['03/12/2026', '15/08/1995']).semanticType,
    ).toBe('date');

    expect(
      classifyColumnSemanticType('Criado em', ['03/12/2026 14:30', '04/12/2026 09:15']).semanticType,
    ).toBe('datetime');
  });
});
