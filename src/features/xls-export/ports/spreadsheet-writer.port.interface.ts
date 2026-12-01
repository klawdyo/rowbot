import type { ISpreadsheetWorksheetPayload } from '../domain/export-options.interface';

/**
 * Define a porta de saída para geração de arquivos .xlsx isolando a biblioteca de planilhas do domínio.
 */
export interface ISpreadsheetWriterPort {
  writeWorkbooksToBuffer(sheets: ISpreadsheetWorksheetPayload[]): Promise<Uint8Array>;
  writeWorkbooksToFile(
    sheets: ISpreadsheetWorksheetPayload[],
    outputFilePath: string,
  ): Promise<{ filePath: string; totalRows: number }>;
}
