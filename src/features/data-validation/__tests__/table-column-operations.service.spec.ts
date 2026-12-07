import { describe, expect, it } from 'vitest';
import type { IExtractedTable } from '../../pdf-extraction/domain/extracted-table.interface';
import { addColumnToTable, removeColumnFromTable } from '../domain/table-column-operations.service';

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

describe('table-column-operations.service (removeColumnFromTable)', () => {
  it('removes a column by ID or header, cleans row cells, computed display cells, exportPreferences and re-audits issues', () => {
    const table: IExtractedTable = {
      id: 'tbl-2',
      name: 'Servidores',
      pageRange: { start: 1, end: 1 },
      columns: [
        { id: 'col-1', header: 'Nome', semanticType: 'name', confidence: 1 },
        { id: 'col-2', header: 'CPF', semanticType: 'cpf', confidence: 1 },
        { id: 'col-3', header: 'Observação', semanticType: 'generic', confidence: 0 },
      ],
      rows: [
        {
          id: 'r1',
          sourcePage: 1,
          cells: { 'col-1': 'Ana', 'col-2': '111.111.111-11', 'col-3': 'ok' },
          computedDisplayCells: { 'col-2': 'CPF-INVALIDO', 'col-3': 'OK' },
        },
      ],
      issues: [
        {
          rowId: 'r1',
          columnId: 'col-2',
          columnType: 'cpf',
          code: 'INVALID_CPF',
          message: 'CPF inválido',
          rawValue: '111.111.111-11',
        },
      ],
      exportPreferences: {
        includeHeader: true,
        rowScope: 'all',
        columns: [
          { columnId: 'col-1', included: true },
          { columnId: 'col-2', included: true },
          { columnId: 'col-3', included: false },
        ],
      },
    };

    // Remoção pelo cabeçalho (insensível a maiúsculas)
    const removedByHeader = removeColumnFromTable(table, 'cpf');
    expect(removedByHeader.id).toBe('col-2');
    expect(table.columns.map((c) => c.id)).toEqual(['col-1', 'col-3']);
    expect('col-2' in table.rows[0].cells).toBe(false);
    expect('col-2' in (table.rows[0].computedDisplayCells ?? {})).toBe(false);
    expect(table.issues).toHaveLength(0);
    expect(table.exportPreferences?.columns.map((c) => c.columnId)).toEqual(['col-1', 'col-3']);

    // Remoção por ID
    const removedById = removeColumnFromTable(table, 'col-3');
    expect(removedById.header).toBe('Observação');
    expect(table.columns.map((c) => c.id)).toEqual(['col-1']);

    // Não permite remover a última coluna restante da tabela
    expect(() => removeColumnFromTable(table, 'col-1')).toThrow(/última coluna/i);
  });

  it('throws a clear error when the target column does not exist', () => {
    const table: IExtractedTable = {
      id: 'tbl-3',
      name: 'Teste',
      pageRange: { start: 1, end: 1 },
      columns: [
        { id: 'col-1', header: 'Nome', semanticType: 'name', confidence: 1 },
        { id: 'col-2', header: 'Cargo', semanticType: 'generic', confidence: 0 },
      ],
      rows: [],
      issues: [],
    };

    expect(() => removeColumnFromTable(table, 'inexistente')).toThrow(/não encontrada/i);
  });
});
