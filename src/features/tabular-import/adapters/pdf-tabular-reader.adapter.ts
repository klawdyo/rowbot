import type {
  ExtractPdfTablesUseCase,
  IExtractPdfTablesOutput,
} from '../../pdf-extraction/application/extract-pdf-tables.use-case';
import type { HeuristicProfile } from '../../pdf-extraction/domain/pdf-token.interface';
import type { ITabularFileReaderPort } from '../ports/tabular-file-reader.port.interface';

/**
 * Adaptador tabular para arquivos PDF que delega a leitura ao motor de heurísticas multi-página existente.
 */
export class PdfTabularReaderAdapter implements ITabularFileReaderPort {
  /**
   * Recebe o caso de uso de extração de tabelas em PDF.
   */
  public constructor(private readonly pdfExtractUseCase: ExtractPdfTablesUseCase) {}

  /**
   * Indica suporte exclusivo para arquivos com extensão .pdf.
   */
  public canHandle(extension: string): boolean {
    return extension.toLowerCase() === '.pdf';
  }

  /**
   * Executa a extração multi-página do PDF mantendo integralmente as heurísticas e auditoria originais.
   */
  public async readTables(
    filePath: string,
    profile: HeuristicProfile = 'standard',
  ): Promise<IExtractPdfTablesOutput> {
    // Reutiliza o caso de uso existente de PDF sem duplicar lógica
    return this.pdfExtractUseCase.executeFromPath(filePath, profile);
  }
}
