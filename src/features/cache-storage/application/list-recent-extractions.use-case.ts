import type { ICacheEntrySummary } from '../domain/cache-entry.interface';
import type { ICacheRepositoryPort } from '../ports/cache-repository.port.interface';

/**
 * Caso de uso para listar as extrações recentes armazenadas em ~/.extract/index.json.
 */
export class ListRecentExtractionsUseCase {
  /**
   * Recebe o repositório hexagonal de cache local.
   */
  public constructor(private readonly cacheRepository: ICacheRepositoryPort) {}

  /**
   * Retorna o resumo das extrações ordenadas da mais recente para a mais antiga.
   */
  public async execute(): Promise<ICacheEntrySummary[]> {
    // Consulta o índice local persistido na pasta do usuário
    return this.cacheRepository.listRecentEntries();
  }
}
