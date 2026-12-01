import { readFile } from 'node:fs/promises';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import type {
  IPdfDocumentPayload,
  IPdfPageData,
  IPdfTextToken,
} from '../domain/pdf-token.interface';
import type { IPdfReaderPort } from '../ports/pdf-reader.port.interface';

/**
 * Adaptador de infraestrutura baseado em pdfjs-dist para extração geométrica de tokens de PDF no Node/Electron.
 */
export class PdfjsReaderAdapter implements IPdfReaderPort {
  /**
   * Lê os bytes de um arquivo PDF no sistema de arquivos e delega a decodificação geométrica.
   */
  public async readDocumentFromPath(filePath: string): Promise<IPdfDocumentPayload> {
    // Lê o arquivo PDF como Buffer e converte para Uint8Array exigido pelo pdfjs-dist
    const rawBuffer = await readFile(filePath);
    const pdfBytes = new Uint8Array(rawBuffer.buffer, rawBuffer.byteOffset, rawBuffer.byteLength);
    return this.readDocumentFromBuffer(pdfBytes);
  }

  /**
   * Decodifica um documento PDF em memória extraindo cada fragmento textual com coordenadas top-down (X/Y).
   */
  public async readDocumentFromBuffer(pdfBytes: Uint8Array): Promise<IPdfDocumentPayload> {
    // Abre o documento com pdfjs-dist em modo compatível com Node/Electron sem worker web obrigatório
    const loadingTask = getDocument({
      data: pdfBytes,
      useSystemFonts: true,
      isEvalSupported: false,
      verbosity: 0,
    });

    const pdfDocument = await loadingTask.promise;
    const pages: IPdfPageData[] = [];

    try {
      // Percorre sequencialmente todas as páginas do PDF coletando dimensões e tokens de texto
      for (let pageNumber = 1; pageNumber <= pdfDocument.numPages; pageNumber += 1) {
        const page = await pdfDocument.getPage(pageNumber);
        const viewport = page.getViewport({ scale: 1 });
        const textContent = await page.getTextContent();
        const tokens: IPdfTextToken[] = [];

        for (const item of textContent.items) {
          // Ignora marcadores estruturais que não possuem propriedade textual str
          if (!('str' in item) || typeof item.str !== 'string') {
            continue;
          }

          const rawText = item.str;
          if (!rawText.trim()) {
            continue;
          }

          // Extrai matriz afim [a, b, c, d, tx, ty] para calcular posição top-down e tamanho de fonte
          const transform = item.transform;
          const fontSize = Math.hypot(transform[0], transform[1]) || Math.abs(transform[3]) || 10;
          const x = transform[4];
          // Inverte eixo Y do PDF (origem inferior esquerda) para coordenadas de tela (origem superior esquerda)
          const y = viewport.height - transform[5];
          const height = item.height > 0 ? item.height : fontSize;
          const width = item.width > 0 ? item.width : rawText.length * fontSize * 0.5;

          tokens.push({
            pageNumber,
            text: rawText,
            x,
            y,
            width,
            height,
            fontSize,
            pageWidth: viewport.width,
            pageHeight: viewport.height,
          });
        }

        pages.push({
          pageNumber,
          width: viewport.width,
          height: viewport.height,
          tokens,
        });
      }
    } finally {
      // Libera os recursos internos da tarefa de leitura do pdfjs-dist
      if (typeof loadingTask.destroy === 'function') {
        await loadingTask.destroy();
      }
    }

    return {
      totalPages: pages.length,
      pages,
    };
  }
}
