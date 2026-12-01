import type {
  HeuristicProfile,
  IPdfPageData,
  IPdfTextToken,
  IVisualCell,
  IVisualLine,
} from '../pdf-token.interface';

/**
 * Calcula a mediana de um conjunto numérico para calibrar tolerâncias sem sensibilidade a outliers.
 */
function calculateMedian(values: number[], fallback: number): number {
  // Retorna valor padrão quando não existem amostras válidas
  if (values.length === 0) {
    return fallback;
  }

  // Ordena cópia numérica e extrai o elemento central
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? (sorted[middle - 1] + sorted[middle]) / 2
    : sorted[middle];
}

/**
 * Determina o fator de lacuna horizontal usado para distinguir palavras da mesma célula de colunas distintas.
 */
function resolveCellGapMultiplier(profile: HeuristicProfile): number {
  // Ajusta sensibilidade horizontal conforme o perfil heurístico escolhido
  switch (profile) {
    case 'dense-columns':
      return 0.72;
    case 'loose-alignment':
      return 1.65;
    default:
      return 1.15;
  }
}

/**
 * Agrupa os tokens geométricos de uma página em linhas visuais e funde palavras adjacentes em células.
 */
export function clusterPageLines(
  page: IPdfPageData,
  profile: HeuristicProfile = 'standard',
): IVisualLine[] {
  // Sai imediatamente se a página não possui tokens após a filtragem de ruído
  if (page.tokens.length === 0) {
    return [];
  }

  // Calcula tamanho mediano de fonte para tolerância vertical proporcional
  const medianFontSize = calculateMedian(
    page.tokens.map((t) => t.fontSize).filter((size) => size > 0),
    10,
  );
  const yTolerance = Math.max(2.5, medianFontSize * 0.45);
  const gapMultiplier = resolveCellGapMultiplier(profile);

  // Ordena tokens de cima para baixo e da esquerda para a direita
  const sortedTokens = [...page.tokens].sort((a, b) => {
    if (Math.abs(a.y - b.y) <= yTolerance) {
      return a.x - b.x;
    }
    return a.y - b.y;
  });

  // Agrupa tokens com coordenada Y próxima em grupos de linha visual
  const rawRowGroups: Array<{ yAnchor: number; tokens: IPdfTextToken[] }> = [];
  for (const token of sortedTokens) {
    const lastGroup = rawRowGroups[rawRowGroups.length - 1];
    if (lastGroup && Math.abs(token.y - lastGroup.yAnchor) <= yTolerance) {
      lastGroup.tokens.push(token);
      // Recalcula a âncora Y média para evitar deriva em linhas largas
      lastGroup.yAnchor =
        lastGroup.tokens.reduce((sum, item) => sum + item.y, 0) / lastGroup.tokens.length;
    } else {
      rawRowGroups.push({ yAnchor: token.y, tokens: [token] });
    }
  }

  // Converte cada grupo de linha em células agrupando tokens horizontalmente próximos
  return rawRowGroups.map((group) => {
    // Garante ordenação estrita da esquerda para a direita dentro da linha
    const lineTokens = [...group.tokens].sort((a, b) => a.x - b.x);
    const lineFontSize = calculateMedian(
      lineTokens.map((t) => t.fontSize).filter((size) => size > 0),
      medianFontSize,
    );
    const cellGapThreshold = Math.max(6, lineFontSize * gapMultiplier);

    const cells: IVisualCell[] = [];
    for (const token of lineTokens) {
      const cleanedText = token.text.replace(/\s+/g, ' ').trim();
      if (!cleanedText) {
        continue;
      }

      const tokenEnd = token.x + Math.max(token.width, cleanedText.length * lineFontSize * 0.45);
      const previousCell = cells[cells.length - 1];

      // Funde o token na célula anterior quando a lacuna horizontal é pequena (mesma frase/célula)
      if (previousCell && token.x - previousCell.xEnd <= cellGapThreshold) {
        const needsSpace =
          !previousCell.text.endsWith('-') &&
          !cleanedText.startsWith(',') &&
          !cleanedText.startsWith('.');
        previousCell.text = needsSpace
          ? `${previousCell.text} ${cleanedText}`
          : `${previousCell.text}${cleanedText}`;
        previousCell.xEnd = Math.max(previousCell.xEnd, tokenEnd);
      } else {
        // Inicia nova célula separada por lacuna de coluna
        cells.push({
          xStart: token.x,
          xEnd: tokenEnd,
          text: cleanedText,
        });
      }
    }

    const maxHeight = Math.max(...lineTokens.map((t) => t.height || lineFontSize), lineFontSize);
    return {
      pageNumber: page.pageNumber,
      y: group.yAnchor,
      height: maxHeight,
      fontSize: lineFontSize,
      pageWidth: page.width,
      cells,
    };
  });
}
