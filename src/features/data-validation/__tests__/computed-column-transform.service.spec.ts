import { describe, expect, it } from 'vitest';
import type { IExtractedTable } from '../../pdf-extraction/domain/extracted-table.interface';
import {
  applyComputedColumnTransform,
  convertComputedColumnToText,
  evaluateFormulaPreviewForRow,
  parseBrazilianNumber,
  recalculateComputedColumn,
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

  it('previews a formula on a single row, recalculates after source edits and converts computed column to fixed text', () => {
    const table: IExtractedTable = {
      id: 'tbl-2',
      name: 'Estagiários',
      pageRange: { start: 1, end: 1 },
      columns: [
        { id: 'col-1', header: 'Nome', semanticType: 'generic', confidence: 0 },
        { id: 'col-2', header: 'Idade', semanticType: 'numeric', confidence: 1 },
        { id: 'col-3', header: 'Faixa Etária', semanticType: 'generic', confidence: 0 },
      ],
      rows: [
        { id: 'r1', sourcePage: 1, cells: { 'col-1': 'Ana', 'col-2': '25', 'col-3': '' } },
        { id: 'r2', sourcePage: 1, cells: { 'col-1': 'João', 'col-2': '19', 'col-3': '' } },
      ],
      issues: [],
    };

    // Preview não deve mutar a tabela
    const previewOk = evaluateFormulaPreviewForRow(
      table,
      'num(row["Idade"]) >= 21 ? "Adulto" : "Jovem"',
      'r1',
    );
    expect(previewOk).toEqual({ ok: true, value: 'Adulto' });
    expect(table.columns[2].computedDisplayExpression).toBeUndefined();

    // Preview com erro de sintaxe devolve ok: false com mensagem
    const previewErr = evaluateFormulaPreviewForRow(table, 'num(row[', 'r1');
    expect(previewErr.ok).toBe(false);

    // Aplica fórmula e depois altera célula de origem -> recálculo manual atualiza o valor computado
    applyComputedColumnTransform(table, 'col-3', 'num(row["Idade"]) >= 21 ? "Adulto" : "Jovem"', 'Classificar faixa');
    expect(table.rows[1].computedDisplayCells?.['col-3']).toBe('Jovem');

    table.rows[1].cells['col-2'] = '30';
    const recalc = recalculateComputedColumn(table, 'col-3');
    expect(recalc.appliedCount).toBe(2);
    expect(table.rows[1].computedDisplayCells?.['col-3']).toBe('Adulto');

    // Converter para texto grava os valores calculados em row.cells e remove a fórmula da coluna
    convertComputedColumnToText(table, 'col-3');
    expect(table.columns[2].computedDisplayExpression).toBeUndefined();
    expect(table.columns[2].computedDisplayDescription).toBeUndefined();
    expect(table.rows[0].cells['col-3']).toBe('Adulto');
    expect(table.rows[1].cells['col-3']).toBe('Adulto');
    expect(table.rows[0].computedDisplayCells?.['col-3']).toBeUndefined();
  });
});
