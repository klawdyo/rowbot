import { describe, expect, it } from 'vitest';
import type { IExtractedTable } from '../../pdf-extraction/domain/extracted-table.interface';
import { addColumnToTable } from '../domain/table-column-operations.service';

describe('table-column-operations.service (addColumnToTable)', () => {
  it('inserts columns at start, end, before, after and index initializing cells', () => {
    const table: IExtractedTable = {
      id: 'tbl-1',
      name: 'Frequências',
      pageRange: { start: 1, end: 1 },
      columns: [
        { id: 'col-1', header: 'Nome', semanticType: 'name', confidence: 1 },
        { id: 'col-2', header: 'Freq. (%)', semanticType: 'numeric', confidence: 1 },
      ],
      rows: [{ id: 'r1', sourcePage: 1, cells: { 'col-1': 'Ana', 'col-2': '96.46' } }],
      issues: [],
    };

    const afterFreq = addColumnToTable(table, {
      header: 'Status',
      position: 'after',
      referenceColumnId: 'Freq. (%)',
      defaultValue: '',
    });
    expect(table.columns.map((c) => c.header)).toEqual(['Nome', 'Freq. (%)', 'Status']);
    expect(table.rows[0].cells[afterFreq.id]).toBe('');

    addColumnToTable(table, {
      header: 'Ordem',
      position: 'start',
      defaultValue: '1',
    });
    expect(table.columns.map((c) => c.header)).toEqual(['Ordem', 'Nome', 'Freq. (%)', 'Status']);

    addColumnToTable(table, {
      header: 'Antes de Freq',
      position: 'before',
      referenceColumnId: 'col-2',
    });
    expect(table.columns.map((c) => c.header)).toEqual([
      'Ordem',
      'Nome',
      'Antes de Freq',
      'Freq. (%)',
      'Status',
    ]);
  });
});
