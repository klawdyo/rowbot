import ExcelJS from 'exceljs';
import type { IExtractPdfTablesOutput } from '../../pdf-extraction/application/extract-pdf-tables.use-case';
import type { IExtractedTable } from '../../pdf-extraction/domain/extracted-table.interface';
import type { HeuristicProfile } from '../../pdf-extraction/domain/pdf-token.interface';
import {
  buildCleanExtractedTable,
  detectCompatibleTableGroups,
} from '../domain/tabular-grid-builder.service';
import type { ITabularFileReaderPort } from '../ports/tabular-file-reader.port.interface';

/**
 * Converte o valor bruto de uma célula do ExcelJS para texto preservando zeros à esquerda e resultados de fórmula.
 */
function extractExcelCellText(cell: ExcelJS.Cell): string {
  // Trata células mescladas secundárias como vazias para não duplicar títulos decorativos por coluna
  if (cell.isMerged && cell.master && cell.master.address !== cell.address) {
    return '';
  }

  const value = cell.value;
  if (value === null || value === undefined) {
    return '';
  }
  if (typeof value === 'string') {
    return value;
  }
  if (typeof value === 'number' || typeof value === 'boolean') {
    return String(value);
  }
  if (value instanceof Date) {
    return value.toISOString().slice(0, 10);
  }
  if (typeof value === 'object') {
    if ('result' in value && value.result !== undefined && value.result !== null) {
      return String(value.result);
    }
    if ('richText' in value && Array.isArray(value.richText)) {
      return value.richText.map((part) => part.text).join('');
    }
    if ('text' in value && typeof value.text === 'string') {
      return value.text;
    }
  }
  return String(cell.text ?? '');
}

/**
 * Adaptador tabular para planilhas Excel (.xlsx/.xls) que converte cada aba em uma IExtractedTable limpa.
 */
export class ExcelTabularReaderAdapter implements ITabularFileReaderPort {
  /**
   * Indica suporte para extensões .xlsx e .xls.
   */
  public canHandle(extension: string): boolean {
    const ext = extension.toLowerCase();
    return ext === '.xlsx' || ext === '.xls';
  }

  /**
   * Lê todas as abas da planilha Excel, remove títulos/ruídos e audita os dados via validation-br.
   */
  public async readTables(
    filePath: string,
    profile: HeuristicProfile = 'standard',
  ): Promise<IExtractPdfTablesOutput> {
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.readFile(filePath);

    const tables: IExtractedTable[] = [];
    let discardedNoiseTotal = 0;

    // Converte cada aba não vazia do arquivo Excel em uma tabela independente
    workbook.worksheets.forEach((worksheet, sheetIdx) => {
      const matrix: string[][] = [];
      const rowCount = worksheet.rowCount;
      const colCount = worksheet.columnCount;

      for (let r = 1; r <= rowCount; r++) {
        const row = worksheet.getRow(r);
        const cells: string[] = [];
        for (let c = 1; c <= colCount; c++) {
          cells.push(extractExcelCellText(row.getCell(c)));
        }
        matrix.push(cells);
      }

      const { table, discardedNoiseRows } = buildCleanExtractedTable(
        `sheet-${sheetIdx + 1}`,
        worksheet.name || `Planilha ${sheetIdx + 1}`,
        matrix,
        sheetIdx + 1,
      );
      discardedNoiseTotal += discardedNoiseRows;

      if (table.columns.length > 0 && table.rows.length > 0) {
        tables.push(table);
      }
    });

    return {
      tables,
      diagnostics: {
        totalPages: workbook.worksheets.length,
        repeatedHeadersRemoved: 0,
        discardedTextBlocks: discardedNoiseTotal,
        heuristicProfile: profile,
      },
      mergeCandidates: detectCompatibleTableGroups(tables),
    };
  }
}
