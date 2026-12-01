import type { IPdfDocumentPayload } from '../domain/pdf-token.interface';

/**
 * Define a porta de saída para leitura geométrica de documentos PDF isolando bibliotecas externas.
 */
export interface IPdfReaderPort {
  readDocumentFromPath(filePath: string): Promise<IPdfDocumentPayload>;
  readDocumentFromBuffer(pdfBytes: Uint8Array): Promise<IPdfDocumentPayload>;
}
