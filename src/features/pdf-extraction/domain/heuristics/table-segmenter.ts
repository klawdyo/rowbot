import { isCPF, isEmail, isPhone } from 'validation-br';
import type {
  HeuristicProfile,
  IColumnBand,
  IRawPageTable,
  IVisualCell,
  IVisualLine,
} from '../pdf-token.interface';

/**
 * Descreve o resultado da segmentação tabular em uma página individual.
 */
export interface IPageSegmentationResult {
  tables: IRawPageTable[];
  discardedTextBlocks: number;
}

/**
 * Resolve a tolerância de alinhamento horizontal (X) para associar células às bandas de coluna.
 */
function resolveBandTolerance(profile: HeuristicProfile): number {
  // Ajusta tolerância lateral conforme o perfil heurístico escolhido
  switch (profile) {
    case 'dense-columns':
      return 8;
    case 'loose-alignment':
      return 24;
    default:
      return 14;
  }
}

/**
 * Calcula a sobreposição ou proximidade horizontal entre uma célula e uma banda de coluna existente.
 */
function findBestColumnBandIndex(
  cell: IVisualCell,
  bands: IColumnBand[],
  tolerance: number,
): number {
  let bestIndex = -1;
  let bestScore = -Infinity;

  // Avalia cada banda priorizando sobreposição direta de intervalos X e proximidade da borda esquerda
  for (let i = 0; i < bands.length; i += 1) {
    const band = bands[i];
    const overlap = Math.min(cell.xEnd, band.xEnd + tolerance) - Math.max(cell.xStart, band.xStart - tolerance);
    const leftDistance = Math.abs(cell.xStart - band.xStart);

    if (overlap >= 0 || leftDistance <= tolerance * 1.4) {
      const score = overlap - leftDistance * 0.35;
      if (score > bestScore) {
        bestScore = score;
        bestIndex = i;
      }
    }
  }

  return bestIndex;
}

/**
 * Verifica se uma célula contém um identificador forte que indica início de um novo registro tabular.
 */
function containsStrongRowIdentifier(text: string): boolean {
  // Checa CPF, e-mail ou telefone brasileiro válidos para impedir fusão indevida entre registros distintos
  const trimmed = text.trim();
  return isCPF(trimmed) || isEmail(trimmed) || isPhone(trimmed);
}

/**
 * Constrói as bandas de coluna projetadas a partir das linhas multi-célula de um bloco tabular.
 */
function buildColumnBands(lines: IVisualLine[], tolerance: number): IColumnBand[] {
  // Inicia com as células da linha mais rica em colunas para estabelecer a estrutura base
  const bands: IColumnBand[] = [];
  const multiCellLines = lines.filter((line) => line.cells.length >= 2);
  const orderedLines = [...multiCellLines].sort((a, b) => b.cells.length - a.cells.length);

  for (const line of orderedLines) {
    for (const cell of line.cells) {
      const matchIndex = findBestColumnBandIndex(cell, bands, tolerance);
      if (matchIndex === -1) {
        // Cria uma nova banda de coluna quando a célula não encaixa em nenhuma faixa existente
        bands.push({ xStart: cell.xStart, xEnd: cell.xEnd });
      } else {
        // Expande suavemente a banda existente para acomodar larguras variáveis da mesma coluna
        const existing = bands[matchIndex];
        existing.xStart = Math.min(existing.xStart, cell.xStart);
        existing.xEnd = Math.max(existing.xEnd, cell.xEnd);
      }
    }
  }

  // Ordena todas as bandas da esquerda para a direita
  bands.sort((a, b) => a.xStart - b.xStart);

  // Funde bandas que passaram a se sobrepor após expansões sucessivas
  const mergedBands: IColumnBand[] = [];
  for (const band of bands) {
    const previous = mergedBands[mergedBands.length - 1];
    if (previous && band.xStart <= previous.xEnd + 2) {
      previous.xEnd = Math.max(previous.xEnd, band.xEnd);
    } else {
      mergedBands.push({ ...band });
    }
  }

  return mergedBands;
}

/**
 * Verifica se duas bandas consecutivas correspondem à continuação estrutural da mesma tabela na página.
 */
function sharesTabularStructure(
  line: IVisualLine,
  blockLines: IVisualLine[],
  tolerance: number,
): boolean {
  // Linha com apenas 1 célula só continua o bloco se for curta e estiver alinhada a uma coluna existente
  if (line.cells.length === 1) {
    const soleCell = line.cells[0];
    const cellWidthRatio = (soleCell.xEnd - soleCell.xStart) / Math.max(line.pageWidth, 1);
    if (cellWidthRatio > 0.58) {
      // Parágrafos largos ocupando a largura da página quebram a tabela atual
      return false;
    }

    const lastLine = blockLines[blockLines.length - 1];
    const verticalGap = line.y - lastLine.y;
    const maxWrapGap = Math.max(lastLine.height * 2.2, 24);
    if (verticalGap > maxWrapGap) {
      return false;
    }

    // Confirma se a célula única alinha abaixo de alguma célula da linha anterior
    return lastLine.cells.some(
      (prevCell) =>
        Math.abs(soleCell.xStart - prevCell.xStart) <= tolerance * 1.5 ||
        (soleCell.xStart >= prevCell.xStart - tolerance && soleCell.xStart <= prevCell.xEnd + tolerance),
    );
  }

  // Para linhas multi-célula, verifica se o espaçamento vertical não denuncia separação de outra seção
  const lastLine = blockLines[blockLines.length - 1];
  const verticalGap = line.y - lastLine.y;
  const maxRowGap = Math.max(lastLine.height * 4.2, 46);
  return verticalGap <= maxRowGap;
}

/**
 * Converte um bloco contíguo de linhas visuais em uma tabela estruturada tratando quebras de célula multi-linha.
 */
function materializeRawTable(
  blockLines: IVisualLine[],
  tolerance: number,
): IRawPageTable | null {
  // Infere as bandas X de coluna a partir de todas as linhas multi-célula do bloco
  const bands = buildColumnBands(blockLines, tolerance);
  if (bands.length < 2) {
    return null;
  }

  const rows: Array<{ sourcePage: number; values: string[] }> = [];

  for (let lineIdx = 0; lineIdx < blockLines.length; lineIdx += 1) {
    const line = blockLines[lineIdx];
    const mappedValues = new Array<string>(bands.length).fill('');

    // Posiciona cada célula visual na coluna geométrica correspondente
    for (const cell of line.cells) {
      let colIndex = findBestColumnBandIndex(cell, bands, tolerance);
      if (colIndex === -1) {
        // Associa à banda mais próxima caso caia fora da tolerância estrita
        colIndex = bands.reduce((bestIdx, band, idx) => {
          const currentDist = Math.abs(cell.xStart - band.xStart);
          const bestDist = Math.abs(cell.xStart - bands[bestIdx].xStart);
          return currentDist < bestDist ? idx : bestIdx;
        }, 0);
      }

      mappedValues[colIndex] = mappedValues[colIndex]
        ? `${mappedValues[colIndex]} ${cell.text}`
        : cell.text;
    }

    const filledColumnIndexes = mappedValues
      .map((val, idx) => (val.trim().length > 0 ? idx : -1))
      .filter((idx) => idx !== -1);

    // Detecta linha de continuação textual (quebra interna de célula) e concatena na linha lógica anterior
    const isContinuationWrap =
      rows.length >= 2 &&
      filledColumnIndexes.length === 1 &&
      !containsStrongRowIdentifier(mappedValues[filledColumnIndexes[0]]);

    if (isContinuationWrap) {
      const targetRow = rows[rows.length - 1];
      const colIdx = filledColumnIndexes[0];
      targetRow.values[colIdx] = targetRow.values[colIdx]
        ? `${targetRow.values[colIdx]} ${mappedValues[colIdx]}`
        : mappedValues[colIdx];
      continue;
    }

    rows.push({
      sourcePage: line.pageNumber,
      values: mappedValues,
    });
  }

  // Rejeita blocos com menos de 2 linhas lógicas (não configuram tabela)
  if (rows.length < 2) {
    return null;
  }

  return {
    pageStart: blockLines[0].pageNumber,
    pageEnd: blockLines[blockLines.length - 1].pageNumber,
    bands,
    rows,
  };
}

/**
 * Segmenta as linhas visuais de uma página em tabelas estruturadas e contabiliza blocos de texto livre descartados.
 */
export function segmentPageTables(
  lines: IVisualLine[],
  profile: HeuristicProfile = 'standard',
): IPageSegmentationResult {
  const tolerance = resolveBandTolerance(profile);
  const tables: IRawPageTable[] = [];
  let discardedTextBlocks = 0;

  let currentBlock: IVisualLine[] = [];

  /**
   * Finaliza o bloco acumulado tentando materializá-lo como tabela ou contabilizando como texto livre descartado.
   */
  function flushCurrentBlock(): void {
    if (currentBlock.length === 0) {
      return;
    }

    // Só tenta construir tabela quando o bloco contém ao menos 2 linhas multi-célula
    const multiCellCount = currentBlock.filter((item) => item.cells.length >= 2).length;
    if (multiCellCount >= 2) {
      const materialized = materializeRawTable(currentBlock, tolerance);
      if (materialized) {
        tables.push(materialized);
      } else {
        discardedTextBlocks += 1;
      }
    } else {
      discardedTextBlocks += 1;
    }

    currentBlock = [];
  }

  // Percorre todas as linhas visuais da página separando blocos tabulares de parágrafos soltos
  for (const line of lines) {
    if (line.cells.length === 0) {
      continue;
    }

    if (currentBlock.length === 0) {
      if (line.cells.length >= 2) {
        currentBlock.push(line);
      } else {
        // Linha isolada de texto livre fora de qualquer tabela
        discardedTextBlocks += 1;
      }
      continue;
    }

    if (sharesTabularStructure(line, currentBlock, tolerance)) {
      currentBlock.push(line);
    } else {
      flushCurrentBlock();
      if (line.cells.length >= 2) {
        currentBlock.push(line);
      } else {
        discardedTextBlocks += 1;
      }
    }
  }

  // Processa o último bloco pendente no final da página
  flushCurrentBlock();

  return {
    tables,
    discardedTextBlocks,
  };
}
