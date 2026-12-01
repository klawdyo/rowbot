import path from 'node:path';
import type { IExtractPdfTablesOutput } from '../../pdf-extraction/application/extract-pdf-tables.use-case';
import type { HeuristicProfile } from '../../pdf-extraction/domain/pdf-token.interface';
import type { ITabularFileReaderPort } from '../ports/tabular-file-reader.port.interface';

/**
 * Caso de uso unificado de ingestão tabular que seleciona o adaptador adequado pela extensão do arquivo.
 */
export class IngestTabularFileUseCase {
  /**
   * Recebe os adaptadores registrados para PDF, Excel e CSV.
   */
  public constructor(private readonly readers: ITabularFileReaderPort[]) {}

  /**
   * Lê tabelas de um arquivo no disco roteando automaticamente para o adaptador da extensão (.pdf, .xlsx, .xls, .csv).
   */
  public async executeFromPath(
    filePath: string,
    profile: HeuristicProfile = 'standard',
  ): Promise<IExtractPdfTablesOutput> {
    const ext = path.extname(filePath).toLowerCase();
    const reader = this.readers.find((candidate) => candidate.canHandle(ext));

    // Rejeita extensões desconhecidas com mensagem clara ao usuário
    if (!reader) {
      throw new Error(
        `Formato de arquivo não suportado ("${ext || 'sem extensão'}"). Use .pdf, .xlsx, .xls ou .csv.`,
      );
    }

    return reader.readTables(filePath, profile);
  }
}
