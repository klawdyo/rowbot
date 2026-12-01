import { PDFDocument, StandardFonts } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import { PdfjsReaderAdapter } from '../adapters/pdfjs-reader.adapter';
import { ExtractPdfTablesUseCase } from '../application/extract-pdf-tables.use-case';

/**
 * Gera em memória um arquivo PDF binário multi-página real contendo ruído textual, continuação de tabela e erros BR.
 */
async function createRealMultipageTestPdf(): Promise<Uint8Array> {
  // Inicializa documento PDF real via pdf-lib com fonte embutida padrão
  const pdfDoc = await PDFDocument.create();
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);

  // Página 1: cabeçalho institucional, parágrafo solto fora da tabela e primeira parte da tabela
  const page1 = pdfDoc.addPage([595, 842]);
  page1.drawText('RELATÓRIO INSTITUCIONAL DE SERVIDORES — 2026', { x: 40, y: 810, size: 10, font });
  page1.drawText(
    'Este parágrafo introdutório explica o objetivo do levantamento e não faz parte da tabela estruturada abaixo.',
    { x: 40, y: 745, size: 10, font },
  );

  // Cabeçalho da tabela na página 1
  const drawRow = (
    page: ReturnType<PDFDocument['addPage']>,
    y: number,
    cols: [string, string, string, string],
  ) => {
    page.drawText(cols[0], { x: 40, y, size: 9.5, font });
    page.drawText(cols[1], { x: 185, y, size: 9.5, font });
    page.drawText(cols[2], { x: 295, y, size: 9.5, font });
    page.drawText(cols[3], { x: 465, y, size: 9.5, font });
  };

  drawRow(page1, 690, ['Nome', 'CPF', 'E-mail', 'Telefone']);
  drawRow(page1, 668, ['Ana Beatriz', '529.982.247-25', 'ana@ifrn.edu.br', '(84) 99812-4410']);
  drawRow(page1, 646, ['Bruno Medeiros', '111.444.777-35', 'bruno@ifrn.edu.br', '(84) 98765-3301']);
  drawRow(page1, 624, ['Camila Duarte', '123.456.789-00', 'camila@ifrn.edu.br', '(84) 99104-7788']);
  page1.drawText('Página 1 de 2', { x: 260, y: 24, size: 9, font });

  // Página 2: cabeçalho institucional repetido + continuação da tabela com cabeçalho repetido + tabela separada compatível
  const page2 = pdfDoc.addPage([595, 842]);
  page2.drawText('RELATÓRIO INSTITUCIONAL DE SERVIDORES — 2026', { x: 40, y: 810, size: 10, font });
  drawRow(page2, 740, ['Nome', 'CPF', 'E-mail', 'Telefone']);
  drawRow(page2, 718, ['Diego Ferreira', '714.287.938-60', 'diego@@invalido', '(84) 99600-1122']);
  drawRow(page2, 696, ['Elaine Moura', '390.533.447-05', 'elaine@ifrn.edu.br', '(84) 9821']);

  // Parágrafo intermediário separando uma segunda tabela compatível na mesma página 2
  page2.drawText(
    'Abaixo segue uma tabela complementar independente contendo a mesma estrutura de colunas para conferência.',
    { x: 40, y: 610, size: 10, font },
  );

  drawRow(page2, 560, ['Nome', 'CPF', 'E-mail', 'Telefone']);
  drawRow(page2, 538, ['Gabriela Pinheiro', '529.982.247-25', 'gabriela@ifrn.edu.br', '(84) 99920-8100']);
  drawRow(page2, 516, ['Heitor Lopes', '111.444.777-35', 'heitor@ifrn.edu.br', '(84) 98834-1902']);
  page2.drawText('Página 2 de 2', { x: 260, y: 24, size: 9, font });

  // Serializa o documento PDF real para bytes binários
  return pdfDoc.save();
}

describe('ExtractPdfTablesUseCase + PdfjsReaderAdapter (Real Multi-Page PDF)', () => {
  it('stitches multi-page tables, drops headers/paragraphs, detects Email/CPF/Phone, flags errors and finds compatible merge candidates', async () => {
    // Gera um PDF binário real de 2 páginas e executa o caso de uso com o adaptador pdfjs-dist real
    const pdfBytes = await createRealMultipageTestPdf();
    const useCase = new ExtractPdfTablesUseCase(new PdfjsReaderAdapter());
    const result = await useCase.executeFromBuffer(pdfBytes, 'standard');

    // Confirma leitura das 2 páginas, remoção do cabeçalho repetido e descarte dos parágrafos externos
    expect(result.diagnostics.totalPages).toBe(2);
    expect(result.diagnostics.repeatedHeadersRemoved).toBe(1);
    expect(result.diagnostics.discardedTextBlocks).toBeGreaterThanOrEqual(2);

    // Deve identificar 2 tabelas distintas: a primeira costurada (p.1–2, 5 linhas) e a segunda complementar (p.2, 2 linhas)
    expect(result.tables).toHaveLength(2);
    const primaryTable = result.tables[0];
    expect(primaryTable.pageRange).toEqual({ start: 1, end: 2 });
    expect(primaryTable.rows).toHaveLength(5);

    // Verifica identificação automática das colunas semânticas via validation-br + Nome PT-BR
    expect(primaryTable.columns.map((col) => col.semanticType)).toEqual([
      'name',
      'cpf',
      'email',
      'phone',
    ]);

    // Verifica que as 3 células inválidas (CPF 123.456.789-00, email diego@@invalido, telefone (84) 9821) foram detectadas
    expect(primaryTable.issues).toHaveLength(3);
    expect(primaryTable.issues.map((issue) => issue.code).sort()).toEqual([
      'INVALID_CPF',
      'INVALID_EMAIL',
      'INVALID_PHONE',
    ]);

    // Confirma que o motor detectou as 2 tabelas compatíveis (mesmas colunas na mesma ordem)
    expect(result.mergeCandidates).toHaveLength(1);
    expect(result.mergeCandidates[0].tableIds).toEqual(['tbl-1', 'tbl-2']);
  });
});
