import type {
  HeuristicProfile,
  IColumnBand,
  IRawPageTable,
} from '../pdf-token.interface';

/**
 * Descreve o resultado da costura multi-página de tabelas brutas.
 */
export interface IMultipageStitchResult {
  tables: IRawPageTable[];
  repeatedHeadersRemoved: number;
}

/**
 * Normaliza uma linha de cabeçalho para detectar repetições exatas no topo de páginas subsequentes.
 */
export function normalizeHeaderRow(values: string[]): string[] {
  // Converte para minúsculas, remove acentos e colapsa espaços internos
  return values.map((val) =>
    val
      .trim()
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/\s+/g, ' '),
  );
}

/**
 * Verifica se duas linhas de cabeçalho são textualmente equivalentes na mesma ordem.
 */
function areHeadersEquivalent(headerA: string[], headerB: string[]): boolean {
  // Exige mesma quantidade de colunas e equivalência de todos os rótulos não vazios
  if (headerA.length !== headerB.length || headerA.length === 0) {
    return false;
  }

  const normA = normalizeHeaderRow(headerA);
  const normB = normalizeHeaderRow(headerB);
  const nonEmptyMatches = normA.filter((val, idx) => val.length > 0 && val === normB[idx]).length;
  return nonEmptyMatches >= Math.ceil(normA.length * 0.75);
}

/**
 * Mede a proporção de bandas de coluna da tabela B que se alinham geometricamente às bandas da tabela A.
 */
function calculateBandAlignmentRatio(
  bandsA: IColumnBand[],
  bandsB: IColumnBand[],
  tolerance: number,
): number {
  // Compara apenas quando possuem a mesma quantidade de colunas
  if (bandsA.length === 0 || bandsA.length !== bandsB.length) {
    return 0;
  }

  let alignedCount = 0;
  for (let i = 0; i < bandsA.length; i += 1) {
    const a = bandsA[i];
    const b = bandsB[i];
    const overlaps =
      Math.min(a.xEnd + tolerance, b.xEnd + tolerance) >= Math.max(a.xStart - tolerance, b.xStart - tolerance);
    const leftClose = Math.abs(a.xStart - b.xStart) <= tolerance * 1.6;
    if (overlaps || leftClose) {
      alignedCount += 1;
    }
  }

  return alignedCount / bandsA.length;
}

/**
 * Costura tabelas que continuam em páginas consecutivas removendo cabeçalhos repetidos automaticamente.
 */
export function stitchMultipageTables(
  rawTables: IRawPageTable[],
  profile: HeuristicProfile = 'standard',
): IMultipageStitchResult {
  // Retorna vazio se nenhuma tabela bruta foi segmentada
  if (rawTables.length === 0) {
    return { tables: [], repeatedHeadersRemoved: 0 };
  }

  const tolerance = profile === 'loose-alignment' ? 28 : profile === 'dense-columns' ? 12 : 18;
  const stitched: IRawPageTable[] = [];
  let repeatedHeadersRemoved = 0;

  for (const candidate of rawTables) {
    const previous = stitched[stitched.length - 1];

    // Só costura quando a tabela candidata começa na página imediatamente seguinte à anterior
    if (previous && candidate.pageStart === previous.pageEnd + 1) {
      const sameColumnCount = previous.bands.length === candidate.bands.length;
      const previousHeader = previous.rows[0]?.values ?? [];
      const candidateFirstRow = candidate.rows[0]?.values ?? [];
      const hasRepeatedHeader = areHeadersEquivalent(previousHeader, candidateFirstRow);
      const bandAlignment = calculateBandAlignmentRatio(previous.bands, candidate.bands, tolerance);

      if (sameColumnCount && (hasRepeatedHeader || bandAlignment >= 0.7)) {
        // Remove a linha de cabeçalho repetida na página seguinte antes de anexar os dados
        const rowsToAppend = hasRepeatedHeader ? candidate.rows.slice(1) : candidate.rows;
        if (hasRepeatedHeader) {
          repeatedHeadersRemoved += 1;
        }

        previous.rows.push(...rowsToAppend);
        previous.pageEnd = candidate.pageEnd;
        continue;
      }
    }

    // Caso contrário, registra como uma tabela independente
    stitched.push({
      pageStart: candidate.pageStart,
      pageEnd: candidate.pageEnd,
      bands: candidate.bands.map((band) => ({ ...band })),
      rows: candidate.rows.map((row) => ({
        sourcePage: row.sourcePage,
        values: [...row.values],
      })),
    });
  }

  return {
    tables: stitched,
    repeatedHeadersRemoved,
  };
}
