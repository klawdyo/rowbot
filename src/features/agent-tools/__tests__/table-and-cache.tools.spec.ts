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
});
