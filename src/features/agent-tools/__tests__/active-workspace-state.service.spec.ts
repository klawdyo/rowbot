import { describe, expect, it, vi } from 'vitest';
import type { ICachedDocument } from '../../cache-storage/domain/cache-entry.interface';
import type { IExtractedTable } from '../../pdf-extraction/domain/extracted-table.interface';
import { ActiveWorkspaceStateService } from '../application/active-workspace-state.service';

function createSampleDocument(): ICachedDocument {
  const tableA: IExtractedTable = {
    id: 'tbl-a',
    name: 'Tabela A',
    pageRange: { start: 1, end: 1 },
    columns: [{ id: 'c1', header: 'Nome', semanticType: 'name', confidence: 1 }],
    rows: [{ id: 'r1', sourcePage: 1, cells: { c1: 'Ana' } }],
    issues: [],
  };
  const tableB: IExtractedTable = {
    id: 'tbl-b',
    name: 'Tabela B',
    pageRange: { start: 2, end: 2 },
    columns: [{ id: 'c1', header: 'CPF', semanticType: 'cpf', confidence: 1 }],
    rows: [{ id: 'r2', sourcePage: 2, cells: { c1: '111' } }],
    issues: [
      {
        rowId: 'r2',
        columnId: 'c1',
        columnType: 'cpf',
        code: 'INVALID_CPF',
        message: 'CPF inválido',
        rawValue: '111',
      },
    ],
  };

  return {
    summary: {
      id: 'doc-1',
      fileName: 'exemplo.pdf',
      sourcePath: '/tmp/exemplo.pdf',
      cacheDirectoryPath: '/tmp/cache/doc-1',
      analyzedAt: '2026-12-01T12:00:00.000Z',
      tableCount: 2,
      totalRows: 2,
      totalIssues: 1,
    },
    diagnostics: {
      totalPages: 2,
      repeatedHeadersRemoved: 0,
      discardedTextBlocks: 0,
      heuristicProfile: 'standard',
    },
    tables: [tableA, tableB],
    mergeCandidates: [],
  };
}

describe('ActiveWorkspaceStateService (T14)', () => {
  it('retorna null quando não há documento ativo carregado', () => {
    const persistSpy = vi.fn(async () => undefined);
    const service = new ActiveWorkspaceStateService(persistSpy);

    expect(service.getActiveDocument()).toBeNull();
    expect(service.getActiveTable()).toBeNull();
  });

  it('seleciona a primeira tabela ao definir documento e permite trocar a tabela ativa', async () => {
    const persistSpy = vi.fn(async () => undefined);
    const service = new ActiveWorkspaceStateService(persistSpy);
    const doc = createSampleDocument();

    service.setActiveDocument(doc);
    expect(service.getActiveTable()?.id).toBe('tbl-a');

    service.setActiveTableId('tbl-b');
    expect(service.getActiveTable()?.id).toBe('tbl-b');

    const updatedTableB: IExtractedTable = {
      ...doc.tables[1],
      issues: [],
      rows: [{ id: 'r2', sourcePage: 2, cells: { c1: '52998224725' } }],
    };
    await service.saveActiveTable(updatedTableB);

    expect(persistSpy).toHaveBeenCalledTimes(1);
    expect(service.getActiveDocument()?.summary.totalIssues).toBe(0);
    expect(service.getActiveTable()?.rows[0].cells.c1).toBe('52998224725');
  });

  it('substitui tabelas ativas após unificação e persiste contadores atualizados', async () => {
    const persistSpy = vi.fn(async () => undefined);
    const service = new ActiveWorkspaceStateService(persistSpy);
    const doc = createSampleDocument();
    service.setActiveDocument(doc);

    const merged: IExtractedTable = {
      id: 'tbl-merged',
      name: 'Unificada',
      pageRange: { start: 1, end: 2 },
      columns: doc.tables[0].columns,
      rows: [...doc.tables[0].rows, ...doc.tables[1].rows],
      issues: [],
    };

    await service.replaceActiveTables([merged]);

    expect(persistSpy).toHaveBeenCalledTimes(1);
    expect(service.getActiveDocument()?.summary.tableCount).toBe(1);
    expect(service.getActiveDocument()?.summary.totalRows).toBe(2);
    expect(service.getActiveTable()?.id).toBe('tbl-merged');
  });
});
