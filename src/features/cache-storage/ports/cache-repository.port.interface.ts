import type {
  ICacheEntrySummary,
  ICachedDocument,
} from '../domain/cache-entry.interface';
import type { IExtractPdfTablesOutput } from '../../pdf-extraction/application/extract-pdf-tables.use-case';

/**
 * Define a porta de saída para persistência de PDFs originais e extrações no cache local ~/.extract/.
 */
export interface ICacheRepositoryPort {
  getRootDirectory(): string;
  listRecentEntries(): Promise<ICacheEntrySummary[]>;
  saveExtractionFromPdfPath(
    sourcePdfPath: string,
    extraction: IExtractPdfTablesOutput,
  ): Promise<ICachedDocument>;
  saveWorkingState(document: ICachedDocument): Promise<void>;
  loadDocument(entryId: string): Promise<ICachedDocument>;
  deleteEntry(entryId: string): Promise<void>;
  getCachedPdfPath(entryId: string): string;
}
