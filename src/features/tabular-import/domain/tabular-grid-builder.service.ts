import { isCPF, isEmail, isPhone } from 'validation-br';
import { ValidateTableColumnsUseCase } from '../../data-validation/application/validate-table-columns.use-case';
import type {
  IExtractedTable,
  IMergeCandidateGroup,
  ITableColumn,
  ITableRow,
} from '../../pdf-extraction/domain/extracted-table.interface';

const validationUseCase = new ValidateTableColumnsUseCase();

/**
 * Determina se uma linha inicial contém dados reais (CPF, E-mail ou Telefone) em vez de cabeçalhos textuais.
 */
function looksLikeDataRow(cells: string[]): boolean {
  // Se alguma célula já é um CPF, E-mail ou Telefone válido, a linha é de dados (tabela sem cabeçalho)
  return cells.some((raw) => {
    const val = raw.trim();
    if (!val) return false;
    return isEmail(val) || isCPF(val) || isPhone(val);
  });
}

/**
 * Constrói uma IExtractedTable limpa (apenas dados em rows, cabeçalhos em columns) a partir de uma matriz 2D.
 * Descarta linhas decorativas de título, subtítulo, rodapé e linhas em branco antes ou depois do bloco tabular.
 */
export function buildCleanExtractedTable(
  tableId: string,
  tableName: string,
  rawMatrix: string[][],
  sourcePage = 1,
): { table: IExtractedTable; discardedNoiseRows: number } {
  // Remove células vazias à direita e descarta linhas 100% vazias
  const trimmedRows = rawMatrix
    .map((row) => row.map((cell) => cell.trim()))
    .filter((row) => row.some((cell) => cell.length > 0));

  if (trimmedRows.length === 0) {
    return {
      table: {
        id: tableId,
        name: tableName,
        pageRange: { start: sourcePage, end: sourcePage },
        columns: [],
        rows: [],
        issues: [],
      },
      discardedNoiseRows: rawMatrix.length,
    };
  }

  // Calcula a largura dominante (quantidade de colunas preenchidas) para isolar o bloco tabular real
  const nonEmptyCounts = trimmedRows.map((row) => row.filter((c) => c.length > 0).length);
  const countFrequency = new Map<number, number>();
  for (const count of nonEmptyCounts) {
    if (count >= 2) {
      countFrequency.set(count, (countFrequency.get(count) ?? 0) + 1);
    }
  }

  let dominantCount = Math.max(...nonEmptyCounts, 1);
  let bestFreq = -1;
  for (const [count, freq] of countFrequency.entries()) {
    if (freq > bestFreq || (freq === bestFreq && count > dominantCount)) {
      bestFreq = freq;
      dominantCount = count;
    }
  }

  // Filtra linhas que pertencem ao corpo tabular (mínimo de 2 células ou >= 50% da largura dominante)
  const minThreshold = dominantCount >= 2 ? Math.max(2, Math.ceil(dominantCount * 0.5)) : 1;
  const denseRows = trimmedRows.filter(
    (row) => row.filter((c) => c.length > 0).length >= minThreshold,
  );
  const discardedNoiseRows = rawMatrix.length - denseRows.length;

  if (denseRows.length === 0) {
    return {
      table: {
        id: tableId,
        name: tableName,
        pageRange: { start: sourcePage, end: sourcePage },
        columns: [],
        rows: [],
        issues: [],
      },
      discardedNoiseRows,
    };
  }

  // Normaliza todas as linhas densas para a largura máxima do bloco
  const columnCount = Math.max(...denseRows.map((r) => r.length), dominantCount);
  const firstRow = denseRows[0];
  const hasExplicitHeader = denseRows.length > 1 && !looksLikeDataRow(firstRow);

  const headerLabels = hasExplicitHeader
    ? Array.from({ length: columnCount }, (_, idx) => firstRow[idx]?.trim() || `Coluna ${idx + 1}`)
    : Array.from({ length: columnCount }, (_, idx) => `Coluna ${idx + 1}`);

  const dataSlice = hasExplicitHeader ? denseRows.slice(1) : denseRows;

  // Cria as definições de coluna sem duplicar o cabeçalho dentro de rows
  const columns: ITableColumn[] = headerLabels.map((header, idx) => ({
    id: `${tableId}-col-${idx + 1}`,
    header,
    semanticType: 'generic',
    confidence: 0,
  }));

  // Converte apenas as linhas de dados para ITableRow
  const rows: ITableRow[] = dataSlice.map((rawCells, rowIdx) => {
    const cells: Record<string, string> = {};
    columns.forEach((col, colIdx) => {
      cells[col.id] = rawCells[colIdx] ?? '';
    });
    return {
      id: `${tableId}-row-${rowIdx + 1}`,
      sourcePage,
      cells,
    };
  });

  // Classifica colunas e audita células via ValidateTableColumnsUseCase (validation-br)
  const auditedTable = validationUseCase.classifyAndAuditTable({
    id: tableId,
    name: tableName,
    pageRange: { start: sourcePage, end: sourcePage },
    columns,
    rows,
    issues: [],
  });

  return {
    table: auditedTable,
    discardedNoiseRows,
  };
}

/**
 * Agrupa tabelas com mesma quantidade e assinatura normalizada de cabeçalhos como candidatas à unificação.
 */
export function detectCompatibleTableGroups(tables: IExtractedTable[]): IMergeCandidateGroup[] {
  const groupsBySignature = new Map<string, IExtractedTable[]>();

  for (const table of tables) {
    if (table.columns.length === 0) continue;
    const signature = table.columns
      .map((col) =>
        col.header
          .trim()
          .toLowerCase()
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, ''),
      )
      .join('|');
    const bucket = groupsBySignature.get(signature) ?? [];
    bucket.push(table);
    groupsBySignature.set(signature, bucket);
  }

  const candidates: IMergeCandidateGroup[] = [];
  let groupIndex = 1;
  for (const groupTables of groupsBySignature.values()) {
    if (groupTables.length < 2) continue;
    candidates.push({
      groupId: `merge-group-${groupIndex++}`,
      tableIds: groupTables.map((t) => t.id),
      sharedHeaders: groupTables[0].columns.map((c) => c.header),
      resolved: false,
      merged: false,
    });
  }

  return candidates;
}
