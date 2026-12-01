import type { IExtractPdfTablesOutput } from '../../pdf-extraction/application/extract-pdf-tables.use-case';
import type { ICachedDocument } from '../domain/cache-entry.interface';
import type { ICacheRepositoryPort } from '../ports/cache-repository.port.interface';

/**
 * Caso de uso para persistir a extração de um PDF e sua cópia imutável no cache local (~/.extract/).
 */
export class SaveExtractionCacheUseCase {
  /**
   * Recebe o repositório hexagonal de cache local.
   */
  public constructor(private readonly cacheRepository: ICacheRepositoryPort) {}

  /**
   * Salva o PDF original e os dados extraídos na entrada correspondente do cache.
   */
  public async execute(
    sourcePdfPath: string,
    extraction: IExtractPdfTablesOutput,
  ): Promise<ICachedDocument> {
    // Delega gravação atômica e cópia do PDF ao adaptador de cache
    return this.cacheRepository.saveExtractionFromPdfPath(sourcePdfPath, extraction);
  }
}
