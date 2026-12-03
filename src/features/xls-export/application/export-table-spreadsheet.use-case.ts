import { formatCellForDisplay } from '../../data-validation/domain/deterministic-column-formatter.service';
import type { IExtractedTable } from '../../pdf-extraction/domain/extracted-table.interface';
import type {
  IExportOptions,
  ISpreadsheetWorksheetPayload,
} from '../domain/export-options.interface';
import type { ISpreadsheetWriterPort } from '../ports/spreadsheet-writer.port.interface';

/**
 * Converte uma tabela extraída e suas opções de exportação em um payload estruturado de worksheet .xlsx.
 */
export function buildWorksheetPayload(
  table: IExtractedTable,
  options: IExportOptions,
): ISpreadsheetWorksheetPayload {
  // Filtra apenas as colunas marcadas preservando a ordem personalizada escolhida pelo usuário
  const includedColumns = options.columns.filter((col) => col.included);
  if (includedColumns.length === 0) {
    throw new Error('Selecione ao menos uma coluna para exportar a planilha .xlsx.');
  }

  // Indexa colunas originais da tabela para aplicar o modo de exibição (mask/raw/redact) sem mutar dados internos
  const tableColumnMap = new Map(table.columns.map((col) => [col.id, col]));

  // Seleciona as linhas respeitando o escopo configurado (todas ou apenas sem inconsistências)
  const issueRowIds = new Set(table.issues.map((issue) => issue.rowId));
  const selectedRows =
    options.rowScope === 'valid-only'
      ? table.rows.filter((row) => !issueRowIds.has(row.id))
      : table.rows;

  // Identifica índices de colunas de CPF ou Telefone para preservação estrita como texto (@)
  const textColumnIndexes = includedColumns
    .map((col, idx) => (col.semanticType === 'cpf' || col.semanticType === 'phone' ? idx : -1))
    .filter((idx) => idx !== -1);

  // Projeta cada linha na ordem exata de colunas aplicando a formatação de exibição ativa da coluna
  const matrixRows = selectedRows.map((row) =>
    includedColumns.map((col) => {
      const sourceColumn = tableColumnMap.get(col.columnId);
      if (row.computedDisplayCells?.[col.columnId] !== undefined) {
        return row.computedDisplayCells[col.columnId];
      }
      const rawValue = row.cells[col.columnId] ?? '';
      return formatCellForDisplay(
        sourceColumn?.semanticType ?? col.semanticType,
        sourceColumn?.displayFormat,
        rawValue,
      );
    }),
  );

  return {
    sheetName: table.name,
    headers: includedColumns.map((col) => col.header),
    includeHeader: options.includeHeader,
    textColumnIndexes,
    rows: matrixRows,
  };
}

/**
 * Monta opções padrão de exportação .xlsx incluindo todas as colunas na ordem original com cabeçalho.
 */
export function createDefaultXlsxOptions(
  table: IExtractedTable,
  overrides?: Partial<Pick<IExportOptions, 'includeHeader' | 'rowScope'>>,
): IExportOptions {
  // Mapeia todas as colunas da tabela como incluídas na ordem original
  return {
    format: 'xlsx',
    includeHeader: overrides?.includeHeader ?? true,
    rowScope: overrides?.rowScope ?? 'all',
    columns: table.columns.map((col) => ({
      columnId: col.id,
      header: col.header,
      semanticType: col.semanticType,
      included: true,
    })),
  };
}

/**
 * Caso de uso hexagonal responsável por exportar uma ou várias tabelas extraídas para .xlsx via ISpreadsheetWriterPort.
 */
export class ExportTableSpreadsheetUseCase {
  private readonly writer: ISpreadsheetWriterPort;

  /**
   * Injeta a porta de escrita de planilhas .xlsx.
   */
  constructor(writer: ISpreadsheetWriterPort) {
    // Mantém dependência apenas na interface de porta
    this.writer = writer;
  }

  /**
   * Exporta uma tabela única para arquivo .xlsx aplicando seleção, ordem de colunas e cabeçalho opcional.
   */
  public async exportSingleTableToFile(
    table: IExtractedTable,
    options: IExportOptions,
    outputFilePath: string,
  ): Promise<{ filePath: string; exportedRows: number }> {
    // Monta o payload da aba e delega escrita em disco ao adaptador
    const sheetPayload = buildWorksheetPayload(table, options);
    const result = await this.writer.writeWorkbooksToFile([sheetPayload], outputFilePath);
    return {
      filePath: result.filePath,
      exportedRows: result.totalRows,
    };
  }

  /**
   * Exporta múltiplas tabelas extraídas de um PDF em abas separadas dentro de um único arquivo .xlsx.
   */
  public async exportAllTablesToFile(
    tables: IExtractedTable[],
    outputFilePath: string,
    overrides?: Partial<Pick<IExportOptions, 'includeHeader' | 'rowScope'>>,
  ): Promise<{ filePath: string; exportedRows: number; sheetCount: number }> {
    // Rejeita exportação quando o PDF não gerou nenhuma tabela
    if (tables.length === 0) {
      throw new Error('Nenhuma tabela disponível para exportação em .xlsx.');
    }

    // Constrói uma aba .xlsx para cada tabela extraída preservando tipos textuais
    const payloads = tables.map((table) =>
      buildWorksheetPayload(table, createDefaultXlsxOptions(table, overrides)),
    );
    const result = await this.writer.writeWorkbooksToFile(payloads, outputFilePath);
    return {
      filePath: result.filePath,
      exportedRows: result.totalRows,
      sheetCount: payloads.length,
    };
  }
}
