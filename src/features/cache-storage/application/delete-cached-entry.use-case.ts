import type { ICacheRepositoryPort } from '../ports/cache-repository.port.interface';

/**
 * Caso de uso para remover com segurança uma entrada do cache local (~/.extract/cache/<id>).
 */
export class DeleteCachedEntryUseCase {
  /**
   * Recebe o repositório hexagonal de cache local.
   */
  public constructor(private readonly cacheRepository: ICacheRepositoryPort) {}

  /**
   * Exclui os arquivos da entrada e remove seu registro de ~/.extract/index.json.
   */
  public async execute(entryId: string): Promise<void> {
    // Delega remoção segura do diretório e atualização atômica do índice
    await this.cacheRepository.deleteEntry(entryId);
  }
}
