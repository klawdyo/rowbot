import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ICachedDocument } from '../../cache-storage/domain/cache-entry.interface';
import type { IExtractedTable } from '../../pdf-extraction/domain/extracted-table.interface';
import { HomeDirectoryProjectAdapter } from '../../projects/adapters/home-directory-project.adapter';
import { ExcelJsWriterAdapter } from '../../xls-export/adapters/exceljs-writer.adapter';
import { ExportTableSpreadsheetUseCase } from '../../xls-export/application/export-table-spreadsheet.use-case';
import { ExecuteAgentToolUseCase } from '../application/execute-agent-tool.use-case';
import { ToolRegistryService } from '../application/tool-registry.service';
import { registerTableAndCacheTools } from '../tools/table-and-cache.tools';

describe('Table, Local DB & Cache Deterministic Tools (T14)', () => {
  const tempDirs: string[] = [];

  afterEach(async () => {
    for (const dir of tempDirs.splice(0)) {
      await rm(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 });
    }
  });

  it('formats columns non-destructively, sorts PT-BR rows, reorders columns, searches cells and exports .xlsx', async () => {
    const tempDir = await mkdtemp(path.join(os.tmpdir(), 'extract-t14-'));
    tempDirs.push(tempDir);

    // Prepara tabela realista com 3 linhas em ordem não alfabética
    const activeTable: IExtractedTable = {
      id: 'tbl-1',
      name: 'Servidores',
      pageRange: { start: 1, end: 2 },
      columns: [
        { id: 'col-name', header: 'Nome Completo', semanticType: 'name', confidence: 1 },
        { id: 'col-cpf', header: 'CPF', semanticType: 'cpf', confidence: 1 },
        { id: 'col-email', header: 'E-mail', semanticType: 'email', confidence: 1 },
      ],
      rows: [
        {
          id: 'r1',
          sourcePage: 1,
          cells: {
            'col-name': 'CARLOS DA SILVA',
            'col-cpf': '52998224725',
            'col-email': 'CARLOS@IFRN.EDU.BR',
          },
        },
        {
          id: 'r2',
          sourcePage: 1,
          cells: {
            'col-name': 'ANA DE SOUZA',
            'col-cpf': '11144477735',
            'col-email': 'ana@ifrn.edu.br',
          },
        },
      ],
      issues: [],
    };

    const doc: ICachedDocument = {
      summary: {
        id: 'doc-1',
        fileName: 'servidores.pdf',
        sourcePath: 'servidores.pdf',
        cacheDirectoryPath: tempDir,
        analyzedAt: 'agora',
        tableCount: 1,
        totalRows: 2,
        totalIssues: 0,
      },
      diagnostics: {
        totalPages: 2,
        repeatedHeadersRemoved: 1,
        discardedTextBlocks: 3,
        heuristicProfile: 'standard',
      },
      tables: [activeTable],
      mergeCandidates: [],
    };

    const projectRepo = new HomeDirectoryProjectAdapter(tempDir);
    const exportUseCase = new ExportTableSpreadsheetUseCase(new ExcelJsWriterAdapter());
    const saveSpy = vi.fn(async () => undefined);

    const registry = new ToolRegistryService();
    registerTableAndCacheTools(registry, {
      getActiveTable: () => activeTable,
      getActiveDocument: () => doc,
      saveActiveTable: saveSpy,
      exportTableToXlsx: (tbl, opts, outPath) => exportUseCase.exportSingleTableToFile(tbl, opts, outPath),
      listProjects: () => projectRepo.listProjects(),
      createProject: (name) => projectRepo.createProject(name),
      listRecentCacheEntries: async () => [doc.summary],
      reprocessCachedEntry: async () => doc,
    });

    const executor = new ExecuteAgentToolUseCase(registry);

    // 1. Formata CPF com máscara sem mutar o valor interno
    const fmtRes = await executor.execute('table.format_column', {
      columnSelector: 'CPF',
      mode: 'mask',
    });
    expect(fmtRes.ok).toBe(true);
    expect(activeTable.columns[1].displayFormat).toBe('mask');
    expect(activeTable.rows[0].cells['col-cpf']).toBe('52998224725');

    // 2. Ordena por Nome Completo (Ana deve vir antes de Carlos)
    const sortRes = await executor.execute('table.sort_rows', {
      columnSelector: 'Nome Completo',
      direction: 'asc',
    });
    expect(sortRes.ok).toBe(true);
    expect(activeTable.rows[0].id).toBe('r2');

    // 3. Reordena colocando CPF primeiro
    const reorderRes = await executor.execute('table.reorder_columns', {
      orderedColumnIds: ['CPF', 'Nome Completo'],
    });
    expect(reorderRes.ok).toBe(true);
    expect(activeTable.columns.map((c) => c.id)).toEqual(['col-cpf', 'col-name', 'col-email']);

    // 4. Busca células com regex
    const searchRes = await executor.execute<Array<{ rowId: string }>>('table.search_cells', {
      query: 'ifrn\\.edu\\.br$',
      useRegex: true,
    });
    expect(searchRes.ok).toBe(true);
    expect(searchRes.data).toHaveLength(2);

    // 5. Exporta .xlsx real para disco
    const outXlsx = path.join(tempDir, 'resultado-t14.xlsx');
    const expRes = await executor.execute<{ exportedRows: number }>('table.export_xlsx', {
      outputPath: outXlsx,
      includeHeader: true,
    });
    expect(expRes.ok).toBe(true);
    expect(expRes.data?.exportedRows).toBe(2);

    // 6. Cria e lista projeto via ferramentas project.create / project.list
    const createProjRes = await executor.execute('project.create', { name: 'Lote Editais' });
    expect(createProjRes.ok).toBe(true);
    const listProjRes = await executor.execute<unknown[]>('project.list', {});
    expect(listProjRes.ok).toBe(true);
    expect(listProjRes.data).toHaveLength(1);
  });

  it('cobre set_column_type, filter_rows, rename_column, update_cells, merge_compatible_tables, project.open e cache.*', async () => {
    const tempDir = await mkdtemp(path.join(os.tmpdir(), 'extract-t14-all-'));
    tempDirs.push(tempDir);

    const tableOne: IExtractedTable = {
      id: 'tbl-1',
      name: 'Lote 1',
      pageRange: { start: 1, end: 1 },
      columns: [
        { id: 'col-doc', header: 'Documento', semanticType: 'generic', confidence: 0 },
        { id: 'col-mail', header: 'Contato', semanticType: 'email', confidence: 1 },
      ],
      rows: [
        { id: 'r1', sourcePage: 1, cells: { 'col-doc': '52998224725', 'col-mail': 'ana@ifrn.edu.br' } },
        { id: 'r2', sourcePage: 1, cells: { 'col-doc': '12345678900', 'col-mail': 'invalido' } },
      ],
      issues: [],
    };
    const tableTwo: IExtractedTable = {
      id: 'tbl-2',
      name: 'Lote 2',
      pageRange: { start: 2, end: 2 },
      columns: [...tableOne.columns],
      rows: [
        { id: 'r3', sourcePage: 2, cells: { 'col-doc': '11144477735', 'col-mail': 'bia@ifrn.edu.br' } },
      ],
      issues: [],
    };

    const doc: ICachedDocument = {
      summary: {
        id: 'doc-2',
        fileName: 'lote.pdf',
        sourcePath: 'lote.pdf',
        cacheDirectoryPath: tempDir,
        analyzedAt: 'agora',
        tableCount: 2,
        totalRows: 3,
        totalIssues: 0,
      },
      diagnostics: {
        totalPages: 2,
        repeatedHeadersRemoved: 2,
        discardedTextBlocks: 5,
        heuristicProfile: 'standard',
      },
      tables: [tableOne, tableTwo],
      mergeCandidates: [],
    };

    const projectRepo = new HomeDirectoryProjectAdapter(tempDir);
    const createdProject = await projectRepo.createProject('Projeto Teste');
    const saveSpy = vi.fn(async () => undefined);
    const replaceSpy = vi.fn(async (tables: IExtractedTable[]) => {
      doc.tables = tables;
    });
    const reprocessSpy = vi.fn(async (_entryId: string, profile: 'standard' | 'dense-columns' | 'loose-alignment') => ({
      ...doc,
      diagnostics: { ...doc.diagnostics, heuristicProfile: profile },
    }));

    const registry = new ToolRegistryService();
    registerTableAndCacheTools(registry, {
      getActiveTable: () => doc.tables[0] ?? null,
      getActiveDocument: () => doc,
      saveActiveTable: saveSpy,
      replaceActiveTables: replaceSpy,
      exportTableToXlsx: async () => ({ filePath: 'out.xlsx', exportedRows: 0 }),
      listProjects: () => projectRepo.listProjects(),
      createProject: (name) => projectRepo.createProject(name),
      openProject: (projectId) => projectRepo.loadProject(projectId),
      listRecentCacheEntries: async () => [doc.summary],
      reprocessCachedEntry: reprocessSpy,
    });

    const executor = new ExecuteAgentToolUseCase(registry);

    // 1. Reclassifica coluna Documento -> cpf e revalida via validation-br
    const setTypeRes = await executor.execute<{ issuesCount: number }>('table.set_column_type', {
      columnSelector: 'Documento',
      semanticType: 'cpf',
    });
    expect(setTypeRes.ok).toBe(true);
    expect(tableOne.columns[0].semanticType).toBe('cpf');
    expect(setTypeRes.data?.issuesCount).toBe(2); // r2 tem CPF e e-mail inválidos

    // 2. Filtra linhas com inconsistências e linhas válidas
    const issuesFilter = await executor.execute<{ matchedCount: number; rowIds: string[] }>('table.filter_rows', {
      mode: 'issues',
    });
    expect(issuesFilter.ok).toBe(true);
    expect(issuesFilter.data?.matchedCount).toBe(1);
    expect(issuesFilter.data?.rowIds).toEqual(['r2']);

    const validFilter = await executor.execute<{ matchedCount: number }>('table.filter_rows', {
      mode: 'valid',
      query: 'ana',
    });
    expect(validFilter.ok).toBe(true);
    expect(validFilter.data?.matchedCount).toBe(1);

    // 3. Renomeia coluna
    const renameRes = await executor.execute('table.rename_column', {
      columnSelector: 'Contato',
      newHeader: 'E-mail',
    });
    expect(renameRes.ok).toBe(true);
    expect(tableOne.columns[1].header).toBe('E-mail');

    // 4. Atualiza células inválidas da linha r2 e verifica queda nas inconsistências
    const updateRes = await executor.execute<{ appliedCount: number; remainingIssues: number }>('table.update_cells', {
      updates: [
        { rowId: 'r2', columnId: 'col-doc', nextValue: '11144477735' },
        { rowId: 'r2', columnId: 'col-mail', nextValue: 'carlos@ifrn.edu.br' },
      ],
    });
    expect(updateRes.ok).toBe(true);
    expect(updateRes.data?.appliedCount).toBe(2);
    expect(updateRes.data?.remainingIssues).toBe(0);

    // 5. Unifica tabelas compatíveis
    const mergeRes = await executor.execute<{ totalRows: number }>('table.merge_compatible_tables', {
      tableIds: ['tbl-1', 'tbl-2'],
    });
    expect(mergeRes.ok).toBe(true);
    expect(mergeRes.data?.totalRows).toBe(3);
    expect(replaceSpy).toHaveBeenCalledTimes(1);

    // 6. Abre projeto existente e trata projeto inexistente
    const openOk = await executor.execute('project.open', {
      projectId: createdProject.summary.projectId,
    });
    expect(openOk.ok).toBe(true);

    const openMissing = await executor.execute('project.open', {
      projectId: 'inexistente',
    });
    expect(openMissing.ok).toBe(false);

    // 7. Cache: list_recent, inspect_diagnostics e reprocess_file
    const recentRes = await executor.execute<unknown[]>('cache.list_recent', {});
    expect(recentRes.ok).toBe(true);
    expect(recentRes.data).toHaveLength(1);

    const diagRes = await executor.execute<{ totalPages: number }>('cache.inspect_diagnostics', {});
    expect(diagRes.ok).toBe(true);
    expect(diagRes.data?.totalPages).toBe(2);

    const reprocRes = await executor.execute('cache.reprocess_file', {
      entryId: 'doc-2',
      profile: 'dense-columns',
    });
    expect(reprocRes.ok).toBe(true);
    expect(reprocessSpy).toHaveBeenCalledWith('doc-2', 'dense-columns');

    // 8. Criação determinística de coluna, regra computada (Value Object) e leitura paginada sob demanda
    const addColRes = await executor.execute<{ columnId: string; header: string }>('table.add_column', {
      header: 'Status',
      position: 'after',
      referenceColumnId: 'E-mail',
      defaultValue: 'pendente',
    });
    expect(addColRes.ok).toBe(true);
    expect(addColRes.data?.header).toBe('Status');

    const computeRes = await executor.execute<{ appliedCount: number; failedRows: unknown[] }>(
      'table.apply_computed_transform',
      {
        targetColumnId: addColRes.data!.columnId,
        expression: 'row["E-mail"].includes("ifrn") ? "institucional" : "externo"',
      },
    );
    expect(computeRes.ok).toBe(true);
    expect(computeRes.data?.appliedCount).toBe(3);

    const rowsRes = await executor.execute<{ totalRows: number; rows: unknown[] }>('table.get_rows', {
      offset: 1,
      limit: 2,
    });
    expect(rowsRes.ok).toBe(true);
    expect(rowsRes.data?.totalRows).toBe(3);
    expect(rowsRes.data?.rows).toHaveLength(2);

    // 9. Remoção determinística de coluna por nome ou ID via ferramenta table.remove_column
    const removeColRes = await executor.execute<{ removedColumnId: string; header: string; remainingColumns: number }>(
      'table.remove_column',
      {
        columnSelector: 'Status',
      },
    );
    expect(removeColRes.ok).toBe(true);
    expect(removeColRes.data?.header).toBe('Status');
    expect(doc.tables[0].columns.some((c) => c.header === 'Status')).toBe(false);

    // Tentativa de remover coluna inexistente retorna erro amigável
    const removeMissingRes = await executor.execute('table.remove_column', {
      columnSelector: 'Coluna Fantasma',
    });
    expect(removeMissingRes.ok).toBe(false);
    expect(removeMissingRes.status).toBe('error');
  });

  it('retorna erro amigável quando não há tabela ativa nas ferramentas locais', async () => {
    const registry = new ToolRegistryService();
    registerTableAndCacheTools(registry, {
      getActiveTable: () => null,
      getActiveDocument: () => null,
      saveActiveTable: async () => undefined,
      exportTableToXlsx: async () => ({ filePath: '', exportedRows: 0 }),
      listProjects: async () => [],
      createProject: async () => {
        throw new Error('unused');
      },
      listRecentCacheEntries: async () => [],
      reprocessCachedEntry: async () => {
        throw new Error('unused');
      },
    });
    const executor = new ExecuteAgentToolUseCase(registry);

    const res = await executor.execute('table.format_column', {
      columnSelector: 'CPF',
      mode: 'mask',
    });
    expect(res.ok).toBe(false);
    expect(res.status).toBe('error');
  });
});
