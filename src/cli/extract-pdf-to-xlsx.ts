import path from 'node:path';
import { auditTableColumns } from '../features/data-validation/domain/validation-br.service';
import { HomeDirectoryCacheAdapter } from '../features/cache-storage/adapters/home-directory-cache.adapter';
import { PdfjsReaderAdapter } from '../features/pdf-extraction/adapters/pdfjs-reader.adapter';
import { ExtractPdfTablesUseCase } from '../features/pdf-extraction/application/extract-pdf-tables.use-case';
import type { IExtractedTable } from '../features/pdf-extraction/domain/extracted-table.interface';
import type { HeuristicProfile } from '../features/pdf-extraction/domain/pdf-token.interface';
import { ExcelJsWriterAdapter } from '../features/xls-export/adapters/exceljs-writer.adapter';
import { ExportTableSpreadsheetUseCase } from '../features/xls-export/application/export-table-spreadsheet.use-case';

/**
 * Descreve as opções aceitas pelo pipeline direto de conversão PDF para XLSX.
 */
export interface IConvertPdfToXlsxOptions {
  inputPdfPath: string;
  outputXlsxPath?: string;
  includeHeader?: boolean;
  validOnly?: boolean;
  mergeCompatibleTables?: boolean;
  profile?: HeuristicProfile;
  customCacheRootDir?: string;
}

/**
 * Descreve o resultado consolidado da conversão completa de um PDF em arquivo .xlsx.
 */
export interface IConvertPdfToXlsxResult {
  outputXlsxPath: string;
  cacheDirectoryPath: string;
  sheetCount: number;
  exportedRows: number;
  tables: IExtractedTable[];
  totalIssues: number;
}

/**
 * Unifica automaticamente tabelas que compartilham exatamente as mesmas colunas na mesma ordem quando solicitado.
 */
function mergeCompatibleTableGroups(
  tables: IExtractedTable[],
  mergeGroups: Array<{ tableIds: string[] }>,
): IExtractedTable[] {
  // Retorna as tabelas originais quando não houver grupos compatíveis
  if (mergeGroups.length === 0) {
    return tables;
  }

  const consumedIds = new Set<string>();
  const mergedResult: IExtractedTable[] = [];

  for (const group of mergeGroups) {
    const groupTables = tables.filter((tbl) => group.tableIds.includes(tbl.id));
    if (groupTables.length < 2) {
      continue;
    }

    // Combina linhas e intervalo de páginas preservando as colunas da primeira tabela do grupo
    const primary = groupTables[0];
    const combinedRows = groupTables.flatMap((tbl) => tbl.rows);
    const startPage = Math.min(...groupTables.map((tbl) => tbl.pageRange.start));
    const endPage = Math.max(...groupTables.map((tbl) => tbl.pageRange.end));

    groupTables.forEach((tbl) => consumedIds.add(tbl.id));
    mergedResult.push({
      id: `${primary.id}-merged`,
      name: `${primary.name} (Unificada)`,
      pageRange: { start: startPage, end: endPage },
      columns: primary.columns,
      rows: combinedRows,
      issues: auditTableColumns(primary.columns, combinedRows),
    });
  }

  // Preserva demais tabelas que não faziam parte de nenhum grupo de unificação
  for (const table of tables) {
    if (!consumedIds.has(table.id)) {
      mergedResult.push(table);
    }
  }

  return mergedResult;
}

/**
 * Executa o fluxo completo ponta a ponta: lê PDF real, extrai tabelas, audita com validation-br, salva em ~/.extract e grava .xlsx.
 */
export async function convertPdfFileToXlsx(
  options: IConvertPdfToXlsxOptions,
): Promise<IConvertPdfToXlsxResult> {
  // Resolve caminho absoluto do PDF de entrada e define saída padrão ao lado do PDF quando omitida
  const resolvedInputPath = path.resolve(options.inputPdfPath);
  const defaultOutputPath = resolvedInputPath.replace(/\.pdf$/i, '') + '.xlsx';
  const resolvedOutputPath = path.resolve(options.outputXlsxPath ?? defaultOutputPath);

  // Instancia casos de uso hexagonais com os adaptadores reais (pdfjs-dist, ~/.extract e ExcelJS)
  const extractUseCase = new ExtractPdfTablesUseCase(new PdfjsReaderAdapter());
  const cacheRepository = new HomeDirectoryCacheAdapter(options.customCacheRootDir);
  const exportUseCase = new ExportTableSpreadsheetUseCase(new ExcelJsWriterAdapter());

  // Executa extração tabular multi-página com heurísticas e auditoria validation-br
  const extraction = await extractUseCase.executeFromPath(
    resolvedInputPath,
    options.profile ?? 'standard',
  );

  // Salva cópia do PDF original e dados extraídos no cache ~/.extract/
  const cachedDoc = await cacheRepository.saveExtractionFromPdfPath(resolvedInputPath, extraction);

  // Opcionalmente unifica tabelas compatíveis antes de gerar as abas .xlsx
  const finalTables = options.mergeCompatibleTables
    ? mergeCompatibleTableGroups(extraction.tables, extraction.mergeCandidates)
    : extraction.tables;

  if (finalTables.length === 0) {
    throw new Error(
      `Nenhuma tabela estruturada foi encontrada em "${resolvedInputPath}". Tente reprocessar com --profile loose-alignment ou --profile dense-columns.`,
    );
  }

  // Gera o arquivo .xlsx contendo cada tabela em sua aba com preservação de zeros à esquerda
  const exportResult = await exportUseCase.exportAllTablesToFile(finalTables, resolvedOutputPath, {
    includeHeader: options.includeHeader ?? true,
    rowScope: options.validOnly ? 'valid-only' : 'all',
  });

  const totalIssues = finalTables.reduce((sum, tbl) => sum + tbl.issues.length, 0);

  return {
    outputXlsxPath: exportResult.filePath,
    cacheDirectoryPath: cachedDoc.summary.cacheDirectoryPath,
    sheetCount: exportResult.sheetCount,
    exportedRows: exportResult.exportedRows,
    tables: finalTables,
    totalIssues,
  };
}

/**
 * Interpreta argumentos de linha de comando e executa a conversão direta de PDF para .xlsx.
 */
async function runCli(): Promise<void> {
  // Coleta argumentos posicionais e flags simples
  const args = process.argv.slice(2);
  const positional = args.filter((arg) => !arg.startsWith('--'));
  const inputPdfPath = positional[0];
  const outputXlsxPath = positional[1];

  if (!inputPdfPath || args.includes('--help')) {
    console.log(
      'Uso: npm run extract -- <caminho-do-arquivo.pdf> [saida.xlsx] [--no-header] [--valid-only] [--merge] [--profile standard|dense-columns|loose-alignment]',
    );
    process.exit(inputPdfPath ? 0 : 1);
  }

  // Extrai flags opcionais da linha de comando
  const includeHeader = !args.includes('--no-header');
  const validOnly = args.includes('--valid-only');
  const mergeCompatibleTables = args.includes('--merge');
  const profileFlagIndex = args.indexOf('--profile');
  const rawProfile = profileFlagIndex !== -1 ? args[profileFlagIndex + 1] : 'standard';
  const profile: HeuristicProfile =
    rawProfile === 'dense-columns' || rawProfile === 'loose-alignment' ? rawProfile : 'standard';

  // Executa a conversão completa e imprime diagnóstico claro no terminal
  const result = await convertPdfFileToXlsx({
    inputPdfPath,
    outputXlsxPath,
    includeHeader,
    validOnly,
    mergeCompatibleTables,
    profile,
  });

  console.log(`\n[Extract] Planilha .xlsx gerada com sucesso: ${result.outputXlsxPath}`);
  console.log(`[Extract] Cache salvo em: ${result.cacheDirectoryPath}`);
  console.log(
    `[Extract] Abas geradas: ${result.sheetCount} | Linhas exportadas: ${result.exportedRows} | Inconsistências detectadas: ${result.totalIssues}`,
  );

  for (const table of result.tables) {
    const typedCols = table.columns
      .filter((col) => col.semanticType !== 'generic')
      .map((col) => `${col.header} (${col.semanticType.toUpperCase()})`);
    console.log(
      `  • ${table.name} (p.${table.pageRange.start}-${table.pageRange.end}): ${table.rows.length} linha(s) | Colunas BR: ${typedCols.join(', ') || 'nenhuma'} | Erros: ${table.issues.length}`,
    );
  }
}

// Executa a CLI apenas quando o script for invocado diretamente pelo Node/tsx
const isDirectExecution =
  process.argv[1] !== undefined &&
  path.resolve(process.argv[1]).endsWith(path.join('src', 'cli', 'extract-pdf-to-xlsx.ts'));

if (isDirectExecution) {
  runCli().catch((error: unknown) => {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`[Extract] Falha na extração: ${message}`);
    process.exit(1);
  });
}
