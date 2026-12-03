import { isCPF, isEmail, isPhone } from 'validation-br';
import { DateBr, DateTimeBr } from '../../data-validation/domain/date-br.value-object';
import { NumericBr } from '../../data-validation/domain/numeric-br.value-object';
import {
  auditTableColumns,
  classifyColumnSemanticType,
} from '../../data-validation/domain/validation-br.service';
import type {
  IExtractedTable,
  IExtractionDiagnostics,
  IMergeCandidateGroup,
  ITableColumn,
  ITableRow,
} from '../domain/extracted-table.interface';
import { clusterPageLines } from '../domain/heuristics/line-clusterer';
import { stitchMultipageTables } from '../domain/heuristics/multipage-stitcher';
import { filterDocumentNoise } from '../domain/heuristics/noise-filter';
import { findCompatibleMergeGroups } from '../domain/heuristics/table-compatibility-matcher';
import { segmentPageTables } from '../domain/heuristics/table-segmenter';
import type {
  HeuristicProfile,
  IPdfDocumentPayload,
  IRawPageTable,
} from '../domain/pdf-token.interface';
import type { IPdfReaderPort } from '../ports/pdf-reader.port.interface';

/**
 * Descreve o resultado completo devolvido pelo caso de uso de extração tabular em PDF.
 */
export interface IExtractPdfTablesOutput {
  tables: IExtractedTable[];
  diagnostics: IExtractionDiagnostics;
  mergeCandidates: IMergeCandidateGroup[];
}

/**
 * Avalia se a primeira linha de uma tabela bruta atua como cabeçalho descritivo ou já é uma linha de dados.
 */
function isLikelyHeaderRow(firstRowValues: string[]): boolean {
  // Se alguma célula da primeira linha já for CPF, e-mail ou telefone válido, trata a linha como dado real
  const hasDataToken = firstRowValues.some((val) => {
    const trimmed = val.trim();
    return trimmed.length > 0 && (isCPF(trimmed) || isEmail(trimmed) || isPhone(trimmed));
  });
  if (hasDataToken) {
    return false;
  }

  // Conta células não vazias compostas predominantemente por rótulos textuais curtos
  const nonEmpty = firstRowValues.map((v) => v.trim()).filter((v) => v.length > 0);
  if (nonEmpty.length === 0) {
    return false;
  }
  const pureNumberCells = nonEmpty.filter((v) => /^[\d.,R$\s/%-]+$/.test(v)).length;
  return pureNumberCells < nonEmpty.length * 0.6;
}

/**
 * Converte uma tabela bruta costurada em uma IExtractedTable com classificação semântica e auditoria validation-br.
 */
function buildClassifiedTable(rawTable: IRawPageTable, tableIndex: number): IExtractedTable {
  // Decide se a primeira linha vira cabeçalho ou se cabeçalhos genéricos devem ser sintetizados
  const firstRow = rawTable.rows[0]?.values ?? [];
  const hasHeader = isLikelyHeaderRow(firstRow) && rawTable.rows.length >= 2;
  const headerLabels = hasHeader
    ? firstRow.map((val, idx) => (val.trim() ? val.trim() : `Coluna ${idx + 1}`))
    : firstRow.map((_val, idx) => `Coluna ${idx + 1}`);
  const dataSourceRows = hasHeader ? rawTable.rows.slice(1) : rawTable.rows;

  // Cria os registros estruturados de linha preservando o número da página de origem
  const rows: ITableRow[] = dataSourceRows.map((entry, rowIdx) => {
    const cells: Record<string, string> = {};
    headerLabels.forEach((_header, colIdx) => {
      cells[`col-${colIdx + 1}`] = (entry.values[colIdx] ?? '').trim();
    });
    return {
      id: `tbl-${tableIndex + 1}-row-${rowIdx + 1}`,
      sourcePage: entry.sourcePage,
      cells,
    };
  });

  // Classifica automaticamente cada coluna como E-mail, CPF, Telefone ou Texto usando validation-br
  const columns: ITableColumn[] = headerLabels.map((header, colIdx) => {
    const colId = `col-${colIdx + 1}`;
    const columnValues = rows.map((row) => row.cells[colId] ?? '');
    const classification = classifyColumnSemanticType(header, columnValues);
    // Normaliza valores de Value Objects (NumericBr, DateBr, DateTimeBr) para representação canônica interna
    if (
      classification.semanticType === 'numeric' ||
      classification.semanticType === 'date' ||
      classification.semanticType === 'datetime'
    ) {
      for (const row of rows) {
        const rawCell = row.cells[colId] ?? '';
        try {
          if (classification.semanticType === 'numeric') {
            row.cells[colId] = new NumericBr(rawCell).value;
          } else if (classification.semanticType === 'date') {
            row.cells[colId] = new DateBr(rawCell).value;
          } else {
            row.cells[colId] = new DateTimeBr(rawCell).value;
          }
        } catch {
          // Mantém valor original quando inválido para sinalização na auditoria
        }
      }
    }
    return {
      id: colId,
      header,
      semanticType: classification.semanticType,
      confidence: classification.confidence,
    };
  });

  // Audita 100% das células das colunas semânticas detectadas para apontar divergências
  const issues = auditTableColumns(columns, rows);

  // Retorna a tabela final pronta para exibição, edição e exportação .xlsx
  return {
    id: `tbl-${tableIndex + 1}`,
    name: `Tabela ${tableIndex + 1}`,
    pageRange: {
      start: rawTable.pageStart,
      end: rawTable.pageEnd,
    },
    columns,
    rows,
    issues,
  };
}

/**
 * Executa o pipeline completo de heurísticas de extração sobre tokens geométricos de um PDF já lido.
 */
export function extractTablesFromPayload(
  payload: IPdfDocumentPayload,
  profile: HeuristicProfile = 'standard',
): IExtractPdfTablesOutput {
  // Etapa 1: Remove cabeçalhos/rodapés repetitivos, numeração de página e ruídos vazios
  const noiseResult = filterDocumentNoise(payload);

  // Etapa 2 e 3: Agrupa linhas visuais por página e segmenta blocos tabulares descartando textos livres
  const pageRawTables: IRawPageTable[] = [];
  let discardedTextBlocks = 0;

  for (const page of noiseResult.pages) {
    const visualLines = clusterPageLines(page, profile);
    const segmented = segmentPageTables(visualLines, profile);
    pageRawTables.push(...segmented.tables);
    discardedTextBlocks += segmented.discardedTextBlocks;
  }

  // Etapa 4: Costura tabelas contínuas entre páginas consecutivas removendo cabeçalhos repetidos
  const stitchedResult = stitchMultipageTables(pageRawTables, profile);

  // Etapa 5: Classifica colunas (Email/CPF/Telefone) e audita inconsistências com validation-br
  const tables = stitchedResult.tables.map((rawTable, idx) => buildClassifiedTable(rawTable, idx));

  // Etapa 6: Detecta múltiplas tabelas com a mesma assinatura de colunas para oferta de unificação
  const mergeCandidates = findCompatibleMergeGroups(tables);

  return {
    tables,
    diagnostics: {
      totalPages: payload.totalPages,
      repeatedHeadersRemoved: stitchedResult.repeatedHeadersRemoved,
      discardedTextBlocks,
      heuristicProfile: profile,
    },
    mergeCandidates,
  };
}

/**
 * Caso de uso hexagonal responsável por ler um PDF via IPdfReaderPort e extrair suas tabelas auditadas.
 */
export class ExtractPdfTablesUseCase {
  private readonly pdfReader: IPdfReaderPort;

  /**
   * Recebe a porta de leitura de PDF por injeção de dependência.
   */
  constructor(pdfReader: IPdfReaderPort) {
    // Armazena a porta abstrata preservando o desacoplamento do domínio
    this.pdfReader = pdfReader;
  }

  /**
   * Lê um arquivo PDF do disco e executa todas as heurísticas de extração e validação.
   */
  public async executeFromPath(
    filePath: string,
    profile: HeuristicProfile = 'standard',
  ): Promise<IExtractPdfTablesOutput> {
    // Carrega os tokens geométricos usando o adaptador injetado
    const payload = await this.pdfReader.readDocumentFromPath(filePath);
    // Executa o pipeline puro de heurísticas e auditoria
    return extractTablesFromPayload(payload, profile);
  }

  /**
   * Lê um PDF em memória (buffer) e executa todas as heurísticas de extração e validação.
   */
  public async executeFromBuffer(
    pdfBytes: Uint8Array,
    profile: HeuristicProfile = 'standard',
  ): Promise<IExtractPdfTablesOutput> {
    // Carrega os tokens geométricos diretamente do buffer binário
    const payload = await this.pdfReader.readDocumentFromBuffer(pdfBytes);
    // Executa o pipeline puro de heurísticas e auditoria
    return extractTablesFromPayload(payload, profile);
  }
}
