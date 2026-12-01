import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import ExcelJS from 'exceljs';
import { PDFDocument, StandardFonts } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import { convertPdfFileToXlsx } from '../extract-pdf-to-xlsx';

describe('convertPdfFileToXlsx (End-to-End Real PDF → Cache → XLSX)', () => {
  it('converts a real multi-page PDF on disk into a valid .xlsx workbook and caches the PDF', async () => {
    // Cria diretório temporário isolado para o PDF de entrada, cache e arquivo .xlsx de saída
    const tempDir = await mkdtemp(path.join(os.tmpdir(), 'extract-e2e-cli-'));
    try {
      const pdfDoc = await PDFDocument.create();
      const font = await pdfDoc.embedFont(StandardFonts.Helvetica);

      // Desenha uma tabela real distribuída em 2 páginas com texto solto acima
      const p1 = pdfDoc.addPage([595, 842]);
      p1.drawText('Lista Oficial de Inscritos — Texto fora da tabela.', { x: 40, y: 780, size: 10, font });
      p1.drawText('Nome', { x: 40, y: 720, size: 9.5, font });
      p1.drawText('CPF', { x: 190, y: 720, size: 9.5, font });
      p1.drawText('Email', { x: 310, y: 720, size: 9.5, font });
      p1.drawText('Telefone', { x: 470, y: 720, size: 9.5, font });

      p1.drawText('Ana Costa', { x: 40, y: 698, size: 9.5, font });
      p1.drawText('529.982.247-25', { x: 190, y: 698, size: 9.5, font });
      p1.drawText('ana@ifrn.edu.br', { x: 310, y: 698, size: 9.5, font });
      p1.drawText('(84) 99811-2233', { x: 470, y: 698, size: 9.5, font });

      const p2 = pdfDoc.addPage([595, 842]);
      p2.drawText('Nome', { x: 40, y: 720, size: 9.5, font });
      p2.drawText('CPF', { x: 190, y: 720, size: 9.5, font });
      p2.drawText('Email', { x: 310, y: 720, size: 9.5, font });
      p2.drawText('Telefone', { x: 470, y: 720, size: 9.5, font });

      p2.drawText('Pedro Lima', { x: 40, y: 698, size: 9.5, font });
      p2.drawText('111.444.777-35', { x: 190, y: 698, size: 9.5, font });
      p2.drawText('pedro@ifrn.edu.br', { x: 310, y: 698, size: 9.5, font });
      p2.drawText('(84) 98822-3344', { x: 470, y: 698, size: 9.5, font });

      const inputPdfPath = path.join(tempDir, 'inscritos.pdf');
      const outputXlsxPath = path.join(tempDir, 'inscritos.xlsx');
      await writeFile(inputPdfPath, await pdfDoc.save());

      // Executa o pipeline real ponta a ponta
      const result = await convertPdfFileToXlsx({
        inputPdfPath,
        outputXlsxPath,
        customCacheRootDir: path.join(tempDir, '.extract'),
      });

      expect(result.sheetCount).toBe(1);
      expect(result.exportedRows).toBe(2);
      expect(result.totalIssues).toBe(0);

      // Relê o arquivo .xlsx gerado para confirmar validade e conteúdo exato das 2 páginas unidas
      const workbook = new ExcelJS.Workbook();
      await workbook.xlsx.readFile(result.outputXlsxPath);
      const sheet = workbook.worksheets[0];
      expect(sheet.rowCount).toBe(3); // 1 cabeçalho + 2 linhas costuradas
      expect(sheet.getRow(2).getCell(1).value).toBe('Ana Costa');
      expect(sheet.getRow(3).getCell(1).value).toBe('Pedro Lima');
    } finally {
      await rm(tempDir, { recursive: true, force: true });
    }
  });
});
