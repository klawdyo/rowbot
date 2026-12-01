import type { IExtractPdfTablesOutput } from '../../pdf-extraction/application/extract-pdf-tables.use-case';
import type { HeuristicProfile } from '../../pdf-extraction/domain/pdf-token.interface';

/**
 * Define a porta única de entrada para leitura tabular a partir de diferentes formatos (PDF, Excel, CSV).
 */
export interface ITabularFileReaderPort {
  canHandle(extension: string): boolean;
  readTables(filePath: string, profile?: HeuristicProfile): Promise<IExtractPdfTablesOutput>;
}
