/**
 * Define os perfis de tolerância heurística para leitura de layouts tabulares distintos em PDFs.
 */
export type HeuristicProfile = 'standard' | 'dense-columns' | 'loose-alignment';

/**
 * Representa um fragmento de texto extraído de uma página PDF com coordenadas normalizadas de topo para baixo.
 */
export interface IPdfTextToken {
  pageNumber: number;
  text: string;
  x: number;
  y: number;
  width: number;
  height: number;
  fontSize: number;
  pageWidth: number;
  pageHeight: number;
}

/**
 * Agrupa todos os tokens geométricos e dimensões de uma página individual do PDF.
 */
export interface IPdfPageData {
  pageNumber: number;
  width: number;
  height: number;
  tokens: IPdfTextToken[];
}

/**
 * Representa o conteúdo geométrico completo lido de um arquivo PDF por um adaptador de leitura.
 */
export interface IPdfDocumentPayload {
  totalPages: number;
  pages: IPdfPageData[];
}

/**
 * Representa uma célula visual agrupada horizontalmente dentro de uma linha de página.
 */
export interface IVisualCell {
  xStart: number;
  xEnd: number;
  text: string;
}

/**
 * Representa uma linha visual composta por células ordenadas da esquerda para a direita.
 */
export interface IVisualLine {
  pageNumber: number;
  y: number;
  height: number;
  fontSize: number;
  pageWidth: number;
  cells: IVisualCell[];
}

/**
 * Representa uma faixa horizontal (coluna geométrica) inferida em um bloco tabular.
 */
export interface IColumnBand {
  xStart: number;
  xEnd: number;
}

/**
 * Representa uma tabela bruta ainda não classificada semanticamente, com suas bandas de coluna.
 */
export interface IRawPageTable {
  pageStart: number;
  pageEnd: number;
  bands: IColumnBand[];
  rows: Array<{ sourcePage: number; values: string[] }>;
}
