import type { IExtractPdfTablesOutput } from '../../pdf-extraction/application/extract-pdf-tables.use-case';
import type { HeuristicProfile } from '../../pdf-extraction/domain/pdf-token.interface';
import type { ICachedDocument } from '../domain/cache-entry.interface';
import type { ICacheRepositoryPort } from '../ports/cache-repository.port.interface';

/**
 * Define o contrato mínimo do extrator de PDF necessário para reprocessamento a partir do cache.
 */
export interface IPdfPathExtractorPort {
  executeFromPath(pdfPath: string, profile: HeuristicProfile): Promise<IExtractPdfTablesOutput>;
}

/**
 * Caso de uso para reprocessar um PDF preservado em ~/.extract/cache/<id>/original.pdf sob outro perfil.
 */
export class ReprocessCachedPdfUseCase {
  /**
   * Recebe o repositório de cache e o caso de uso de extração de PDF.
   */
  public constructor(
    private readonly cacheRepository: ICacheRepositoryPort,
    private readonly pdfExtractor: IPdfPathExtractorPort,
  ) {}

  /**
   * Reexecuta a extração usando o original.pdf salvo no cache e atualiza a entrada existente sem duplicá-la.
   */
  public async execute(entryId: string, profile: HeuristicProfile): Promise<ICachedDocument> {
    // Carrega o documento atual para preservar ID, nome original e caminho do PDF no cache
    const existing = await this.cacheRepository.loadDocument(entryId);
    const cachedPdfPath = this.cacheRepository.getCachedPdfPath(entryId);

    // Reexecuta a extração com o perfil heurístico solicitado
    const extraction = await this.pdfExtractor.executeFromPath(cachedPdfPath, profile);

    // Atualiza tabelas, diagnósticos e contadores na própria entrada sem criar duplicata "original-..."
    const totalRows = extraction.tables.reduce((sum, tbl) => sum + tbl.rows.length, 0);
    const totalIssues = extraction.tables.reduce((sum, tbl) => sum + tbl.issues.length, 0);
    const updated: ICachedDocument = {
      ...existing,
      summary: {
        ...existing.summary,
        tableCount: extraction.tables.length,
        totalRows,
        totalIssues,
      },
      diagnostics: extraction.diagnostics,
      tables: extraction.tables,
      mergeCandidates: extraction.mergeCandidates,
    };

    await this.cacheRepository.saveWorkingState(updated);
    return updated;
  }
}
