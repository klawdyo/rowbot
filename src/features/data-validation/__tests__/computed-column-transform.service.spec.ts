import { describe, expect, it } from 'vitest';
import type { IExtractedTable } from '../../pdf-extraction/domain/extracted-table.interface';
import {
  applyComputedColumnTransform,
  parseBrazilianNumber,
} from '../domain/computed-column-transform.service';

describe('computed-column-transform.service (Value Object)', () => {
  it('applies model-generated expression to computedDisplayCells while preserving original row.cells and flagging failed rows', () => {
    const table: IExtractedTable = {
      id: 'tbl-1',
      name: 'Frequências',
      pageRange: { start: 1, end: 1 },
      columns: [
        { id: 'col-1', header: 'Nome', semanticType: 'generic', confidence: 1 },
        { id: 'col-2', header: 'Freq. (%)', semanticType: 'generic', confidence: 1 },
        { id: 'col-3', header: 'Status', semanticType: 'generic', confidence: 1 },
      ],
      rows: [
        { id: 'r1', sourcePage: 1, cells: { 'col-1': 'Ana', 'col-2': '96,46', 'col-3': '96,46' } },
        { id: 'r2', sourcePage: 1, cells: { 'col-1': 'Bob', 'col-2': '74,10', 'col-3': '74,10' } },
        { id: 'r3', sourcePage: 1, cells: { 'col-1': 'Cid', 'col-2': 'invalido', 'col-3': 'invalido' } },
      ],
      issues: [],
    };

    const result = applyComputedColumnTransform(
      table,
      'col-3',
      'num(row["col-2"]) >= 75 ? "aprovado" : (Number.isNaN(num(row["col-2"])) ? (() => { throw new Error("Frequência não numérica"); })() : "reprovado")',
      'Classificar aprovação com corte em 75%',
    );

    expect(result.appliedCount).toBe(2);
    expect(result.failedRows).toHaveLength(1);
    expect(result.failedRows[0].rowId).toBe('r3');
    expect(result.failedRows[0].rawValue).toBe('invalido');

    // Valor original no centro do Value Object permanece intacto
    expect(table.rows[0].cells['col-3']).toBe('96,46');
    expect(table.rows[0].computedDisplayCells?.['col-3']).toBe('aprovado');
    expect(table.rows[1].cells['col-3']).toBe('74,10');
    expect(table.rows[1].computedDisplayCells?.['col-3']).toBe('reprovado');

    // Falha gera inconsistência na célula correspondente
    expect(table.issues.some((i) => i.rowId === 'r3' && i.columnId === 'col-3')).toBe(true);
  });

  it('rejects dangerous expressions, missing columns and handles Brazilian number formats', () => {
    expect(parseBrazilianNumber('1.234,56')).toBe(1234.56);
    expect(parseBrazilianNumber('-12,5%')).toBe(-12.5);
    expect(parseBrazilianNumber('')).toBeNaN();

    const table: IExtractedTable = {
      id: 'tbl-1',
      name: 'Teste',
      pageRange: { start: 1, end: 1 },
      columns: [{ id: 'c1', header: 'Valor', semanticType: 'numeric', confidence: 1 }],
      rows: [{ id: 'r1', sourcePage: 1, cells: { c1: '10.5' } }],
      issues: [],
    };

    expect(() => applyComputedColumnTransform(table, 'inexistente', '1')).toThrow();
    expect(() => applyComputedColumnTransform(table, 'c1', 'process.exit(1)')).toThrow();
    expect(() => applyComputedColumnTransform(table, 'c1', 'fetch("http://x")')).toThrow();
  });
});
