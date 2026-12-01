import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import ExcelJS from 'exceljs';
import type { ISpreadsheetWorksheetPayload } from '../domain/export-options.interface';
import type { ISpreadsheetWriterPort } from '../ports/spreadsheet-writer.port.interface';

/**
 * Sanitiza um nome de aba do Excel removendo caracteres proibidos e respeitando o limite de 31 caracteres.
 */
function sanitizeWorksheetName(rawName: string, usedNames: Set<string>, index: number): string {
  // Remove caracteres inválidos no padrão OpenXML (\ / ? * [ ] :) e espaços excedentes
  const cleaned = rawName
    .replace(/[\\/?*[\]:]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const baseName = (cleaned || `Tabela ${index + 1}`).slice(0, 28);

  // Garante unicidade entre todas as abas do mesmo workbook
  let candidate = baseName;
  let suffix = 2;
  while (usedNames.has(candidate.toLowerCase())) {
    candidate = `${baseName.slice(0, 25)} ${suffix}`;
    suffix += 1;
  }

  usedNames.add(candidate.toLowerCase());
  return candidate;
}

/**
 * Calcula largura visual adequada para cada coluna do Excel entre 12 e 48 caracteres.
 */
function calculateColumnWidth(
  colIndex: number,
  sheet: ISpreadsheetWorksheetPayload,
): number {
  // Considera o comprimento do cabeçalho (se incluído) e de todas as células da coluna
  const headerLen = sheet.includeHeader ? (sheet.headers[colIndex]?.length ?? 0) : 0;
  let maxLen = headerLen;

  for (const row of sheet.rows) {
    const len = row[colIndex]?.length ?? 0;
    if (len > maxLen) {
      maxLen = len;
    }
  }

  return Math.max(12, Math.min(48, maxLen + 3));
}

/**
 * Constrói um Workbook do ExcelJS populado com todas as abas preservando zeros à esquerda em texto.
 */
function buildExcelWorkbook(sheets: ISpreadsheetWorksheetPayload[]): ExcelJS.Workbook {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Extract';
  workbook.created = new Date();

  const usedSheetNames = new Set<string>();

  for (let sheetIdx = 0; sheetIdx < sheets.length; sheetIdx += 1) {
    const sheetPayload = sheets[sheetIdx];
    const safeName = sanitizeWorksheetName(sheetPayload.sheetName, usedSheetNames, sheetIdx);
    const worksheet = workbook.addWorksheet(safeName);

    // Configura larguras e formato textual explícito (@) para colunas de CPF/Telefone ou zeros à esquerda
    const textColSet = new Set(sheetPayload.textColumnIndexes);
    const columnCount = Math.max(
      sheetPayload.headers.length,
      sheetPayload.rows[0]?.length ?? 0,
    );

    worksheet.columns = Array.from({ length: columnCount }, (_unused, colIdx) => ({
      width: calculateColumnWidth(colIdx, sheetPayload),
      style: textColSet.has(colIdx) ? { numFmt: '@' } : undefined,
    }));

    // Adiciona a linha de cabeçalho quando o usuário optar por exportar com cabeçalho
    if (sheetPayload.includeHeader && sheetPayload.headers.length > 0) {
      const headerRow = worksheet.addRow(sheetPayload.headers);
      headerRow.font = { bold: true };
    }

    // Grava cada linha de dados garantindo que strings com zero à esquerda não virem números
    for (const rowValues of sheetPayload.rows) {
      const excelRow = worksheet.addRow(rowValues);
      rowValues.forEach((cellText, colIdx) => {
        if (textColSet.has(colIdx) || /^0\d+$/.test(cellText.trim())) {
          const cell = excelRow.getCell(colIdx + 1);
          cell.numFmt = '@';
          cell.value = cellText;
        }
      });
    }
  }

  return workbook;
}

/**
 * Adaptador de infraestrutura baseado em ExcelJS para gerar arquivos .xlsx válidos.
 */
export class ExcelJsWriterAdapter implements ISpreadsheetWriterPort {
  /**
   * Serializa uma ou mais abas em um buffer binário .xlsx pronto para gravação ou teste.
   */
  public async writeWorkbooksToBuffer(
    sheets: ISpreadsheetWorksheetPayload[],
  ): Promise<Uint8Array> {
    // Constrói o workbook em memória e exporta como ArrayBuffer convertido para Uint8Array
    const workbook = buildExcelWorkbook(sheets);
    const arrayBuffer = await workbook.xlsx.writeBuffer();
    return new Uint8Array(arrayBuffer);
  }

  /**
   * Grava um arquivo .xlsx válido no caminho de destino criando diretórios pai quando necessário.
   */
  public async writeWorkbooksToFile(
    sheets: ISpreadsheetWorksheetPayload[],
    outputFilePath: string,
  ): Promise<{ filePath: string; totalRows: number }> {
    // Garante extensão .xlsx no arquivo final
    const normalizedPath = outputFilePath.toLowerCase().endsWith('.xlsx')
      ? outputFilePath
      : `${outputFilePath}.xlsx`;

    // Cria diretórios pai caso ainda não existam e grava o buffer binário .xlsx
    await mkdir(path.dirname(normalizedPath), { recursive: true });
    const buffer = await this.writeWorkbooksToBuffer(sheets);
    await writeFile(normalizedPath, buffer);

    const totalRows = sheets.reduce((sum, item) => sum + item.rows.length, 0);
    return {
      filePath: normalizedPath,
      totalRows,
    };
  }
}
