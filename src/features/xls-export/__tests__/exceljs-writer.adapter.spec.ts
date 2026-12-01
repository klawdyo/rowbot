import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import ExcelJS from 'exceljs';
import { describe, expect, it } from 'vitest';
import type { IExtractedTable } from '../../pdf-extraction/domain/extracted-table.interface';
import { ExcelJsWriterAdapter } from '../adapters/exceljs-writer.adapter';
import { ExportTableSpreadsheetUseCase } from '../application/export-table-spreadsheet.use-case';

/**
 * Cria uma tabela de exemplo com CPF iniciado por zero e uma linha inconsistente para testar a exportação .xlsx.
 */
function buildSampleTable(): IExtractedTable {
  // Retorna tabela tipada com colunas de Nome, CPF (com zero à esquerda) e E-mail
  return {
    id: 'tbl-1',
    name: 'Tabela 1 · Cadastro / 2026',
    pageRange: { start: 1, end: 1 },
    columns: [
      { id: 'c1', header: 'Nome', semanticType: 'generic', confidence: 0 },
      { id: 'c2', header: 'CPF', semanticType: 'cpf', confidence: 1 },
      { id: 'c3', header: 'E-mail', semanticType: 'email', confidence: 1 },
    ],
    rows: [
      {
        id: 'r1',
        sourcePage: 1,
        cells: {
          c1: 'Ana Silva',
          c2: '01234567890',
          c3: 'ana@ifrn.edu.br',
        },
      },
      {
        id: 'r2',
        sourcePage: 1,
        cells: {
          c1: 'Carlos Souza',
          c2: '12345678900',
          c3: 'carlos@@erro',
        },
      },
    ],
    issues: [
      {
        rowId: 'r2',
        columnId: 'c3',
        columnType: 'email',
        code: 'INVALID_EMAIL',
        message: 'E-mail inválido',
        rawValue: 'carlos@@erro',
      },
    ],
  };
}

describe('ExportTableSpreadsheetUseCase + ExcelJsWriterAdapter (.xlsx)', () => {
  it('exports valid .xlsx respecting column selection, custom order, header toggle, valid-only filter and leading zeros', async () => {
    // Cria diretório temporário isolado para testar gravação e releitura real do arquivo .xlsx
    const tempDir = await mkdtemp(path.join(os.tmpdir(), 'extract-xlsx-test-'));
    try {
      const table = buildSampleTable();
      const useCase = new ExportTableSpreadsheetUseCase(new ExcelJsWriterAdapter());
      const outPath = path.join(tempDir, 'reordered-no-header.xlsx');

      // Exporta sem cabeçalho, invertendo a ordem (CPF antes de Nome), omitindo E-mail e filtrando apenas linhas válidas
      const result = await useCase.exportSingleTableToFile(
        table,
        {
          format: 'xlsx',
          includeHeader: false,
          rowScope: 'valid-only',
          columns: [
            { columnId: 'c2', header: 'CPF', semanticType: 'cpf', included: true },
            { columnId: 'c1', header: 'Nome', semanticType: 'generic', included: true },
            { columnId: 'c3', header: 'E-mail', semanticType: 'email', included: false },
          ],
        },
        outPath,
      );

      expect(result.exportedRows).toBe(1);

      // Relê o arquivo .xlsx gerado com ExcelJS para validar integridade binária e dados exatos
      const workbook = new ExcelJS.Workbook();
      await workbook.xlsx.readFile(result.filePath);
      const sheet = workbook.worksheets[0];

      expect(sheet.rowCount).toBe(1);
      expect(sheet.getRow(1).getCell(1).value).toBe('01234567890');
      expect(sheet.getRow(1).getCell(2).value).toBe('Ana Silva');
    } finally {
      await rm(tempDir, { recursive: true, force: true });
    }
  });

  it('exports multiple extracted tables into separate worksheets inside one .xlsx file', async () => {
    // Valida geração de múltiplas abas quando um PDF contém mais de uma tabela
    const tempDir = await mkdtemp(path.join(os.tmpdir(), 'extract-xlsx-multi-'));
    try {
      const tableA = buildSampleTable();
      const tableB: IExtractedTable = {
        ...buildSampleTable(),
        id: 'tbl-2',
        name: 'Tabela 2 · Resumo',
      };
      const useCase = new ExportTableSpreadsheetUseCase(new ExcelJsWriterAdapter());
      const outPath = path.join(tempDir, 'multi-tables.xlsx');

      const result = await useCase.exportAllTablesToFile([tableA, tableB], outPath);
      expect(result.sheetCount).toBe(2);

      const workbook = new ExcelJS.Workbook();
      await workbook.xlsx.readFile(result.filePath);
      expect(workbook.worksheets).toHaveLength(2);
      expect(workbook.worksheets[0].getRow(1).getCell(1).value).toBe('Nome');
      expect(workbook.worksheets[1].getRow(1).getCell(1).value).toBe('Nome');
    } finally {
      await rm(tempDir, { recursive: true, force: true });
    }
  });

  it('projects column displayFormat (e.g. redact) into the exported .xlsx without mutating internal cell values', async () => {
    const tempDir = await mkdtemp(path.join(os.tmpdir(), 'extract-xlsx-display-'));
    try {
      const table = buildSampleTable();
      // Define CPF válido no valor interno e ativa modo ofuscado (redact) apenas na projeção da coluna
      table.rows[0].cells.c2 = '52998224725';
      table.columns[1].displayFormat = 'redact';

      const useCase = new ExportTableSpreadsheetUseCase(new ExcelJsWriterAdapter());
      const outPath = path.join(tempDir, 'redacted.xlsx');
      await useCase.exportAllTablesToFile([table], outPath);

      const workbook = new ExcelJS.Workbook();
      await workbook.xlsx.readFile(outPath);
      expect(workbook.worksheets[0].getRow(2).getCell(2).value).toBe('***.982.247-**');
      // Valor interno continua intacto e imutável
      expect(table.rows[0].cells.c2).toBe('52998224725');
    } finally {
      await rm(tempDir, { recursive: true, force: true });
    }
  });
});
