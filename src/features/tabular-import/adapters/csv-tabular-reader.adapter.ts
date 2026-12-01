import { readFile } from 'node:fs/promises';
import path from 'node:path';
import type { IExtractPdfTablesOutput } from '../../pdf-extraction/application/extract-pdf-tables.use-case';
import type { HeuristicProfile } from '../../pdf-extraction/domain/pdf-token.interface';
import { buildCleanExtractedTable } from '../domain/tabular-grid-builder.service';
import type { ITabularFileReaderPort } from '../ports/tabular-file-reader.port.interface';

/**
 * Decodifica o buffer do CSV respeitando UTF-8 (com ou sem BOM) e usando Latin-1 como fallback.
 */
function decodeCsvBuffer(buffer: Buffer): string {
  // Remove BOM UTF-8 se presente no início do arquivo
  const utf8Text = buffer.toString('utf-8').replace(/^\uFEFF/, '');
  // Se houver caractere de substituição U+FFFD, reinterpreta em Latin-1 (ISO-8859-1)
  if (utf8Text.includes('\uFFFD')) {
    return buffer.toString('latin1');
  }
  return utf8Text;
}

/**
 * Detecta automaticamente o delimitador predominante entre vírgula, ponto e vírgula ou tabulação.
 */
function detectCsvDelimiter(text: string): string {
  const sampleLines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0)
    .slice(0, 10);

  const candidates = [';', ',', '\t'];
  let bestDelimiter = ',';
  let bestScore = -1;

  for (const delim of candidates) {
    // Soma ocorrências fora de aspas nas primeiras linhas da amostra
    let totalCount = 0;
    let consistentLines = 0;
    let firstCount: number | null = null;

    for (const line of sampleLines) {
      let inQuotes = false;
      let count = 0;
      for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (ch === '"') {
          inQuotes = !inQuotes;
        } else if (!inQuotes && ch === delim) {
          count += 1;
        }
      }
      totalCount += count;
      if (count > 0) {
        if (firstCount === null) {
          firstCount = count;
          consistentLines += 1;
        } else if (count === firstCount) {
          consistentLines += 1;
        }
      }
    }

    const score = consistentLines * 10 + totalCount;
    if (totalCount > 0 && score > bestScore) {
      bestScore = score;
      bestDelimiter = delim;
    }
  }

  return bestDelimiter;
}

/**
 * Faz o parse RFC-4180 de texto CSV respeitando campos entre aspas e aspas escapadas ("").
 */
function parseCsvMatrix(text: string, delimiter: string): string[][] {
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentField = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        currentField += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        currentField += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      currentRow.push(currentField);
      currentField = '';
    } else if (ch === '\r' && next === '\n') {
      currentRow.push(currentField);
      rows.push(currentRow);
      currentRow = [];
      currentField = '';
      i += 1;
    } else if (ch === '\n' || ch === '\r') {
      currentRow.push(currentField);
      rows.push(currentRow);
      currentRow = [];
      currentField = '';
    } else {
      currentField += ch;
    }
  }

  // Adiciona último campo/linha caso o arquivo não termine com quebra de linha
  if (currentField.length > 0 || currentRow.length > 0) {
    currentRow.push(currentField);
    rows.push(currentRow);
  }

  return rows;
}

/**
 * Adaptador tabular para arquivos .csv/.tsv com autodetecção de delimitador, encoding e limpeza de cabeçalhos.
 */
export class CsvTabularReaderAdapter implements ITabularFileReaderPort {
  /**
   * Indica suporte para arquivos .csv e .tsv.
   */
  public canHandle(extension: string): boolean {
    const ext = extension.toLowerCase();
    return ext === '.csv' || ext === '.tsv';
  }

  /**
   * Lê o arquivo CSV, remove linhas iniciais de título/metadados e audita os dados via validation-br.
   */
  public async readTables(
    filePath: string,
    profile: HeuristicProfile = 'standard',
  ): Promise<IExtractPdfTablesOutput> {
    const buffer = await readFile(filePath);
    const decoded = decodeCsvBuffer(buffer);
    const delimiter =
      path.extname(filePath).toLowerCase() === '\t' ? '\t' : detectCsvDelimiter(decoded);
    const matrix = parseCsvMatrix(decoded, delimiter);
    const tableName = path.basename(filePath, path.extname(filePath)) || 'Tabela CSV';

    const { table, discardedNoiseRows } = buildCleanExtractedTable('csv-1', tableName, matrix, 1);

    return {
      tables: table.columns.length > 0 ? [table] : [],
      diagnostics: {
        totalPages: 1,
        repeatedHeadersRemoved: 0,
        discardedTextBlocks: discardedNoiseRows,
        heuristicProfile: profile,
      },
      mergeCandidates: [],
    };
  }
}
