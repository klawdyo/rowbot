import type {
  ICacheEntrySummary,
  ICachedDocument,
} from '../../cache-storage/domain/cache-entry.interface';
import type { IExtractedTable } from '../../pdf-extraction/domain/extracted-table.interface';
import type { HeuristicProfile } from '../../pdf-extraction/domain/pdf-token.interface';
import type {
  IExtractProject,
  IExtractProjectSummary,
} from '../../projects/domain/extract-project.interface';
import type { IExportOptions } from '../../xls-export/domain/export-options.interface';

/**
 * Define as dependências hexagonais injetadas para registrar as ferramentas locais de tabela, cache e projeto.
 */
export interface ITableAndCacheToolsDeps {
  getActiveTable: () => IExtractedTable | null;
  getActiveDocument: () => ICachedDocument | null;
  saveActiveTable: (table: IExtractedTable) => Promise<void>;
  replaceActiveTables?: (tables: IExtractedTable[]) => Promise<void>;
  exportTableToXlsx: (
    table: IExtractedTable,
    options: IExportOptions,
    outputPath: string,
  ) => Promise<{ filePath: string; exportedRows: number }>;
  listProjects: () => Promise<IExtractProjectSummary[]>;
  createProject: (name: string) => Promise<IExtractProject>;
  openProject?: (projectId: string) => Promise<IExtractProject | null>;
  listRecentCacheEntries: () => Promise<ICacheEntrySummary[]>;
  reprocessCachedEntry: (entryId: string, profile: HeuristicProfile) => Promise<ICachedDocument>;
}
