import type {
  IPdfDocumentPayload,
  IPdfPageData,
  IPdfTextToken,
} from '../pdf-token.interface';

/**
 * Descreve o resultado da filtragem de cabeçalhos, rodapés e paginações repetitivas no documento.
 */
export interface INoiseFilterResult {
  pages: IPdfPageData[];
  discardedNoiseTokens: number;
}

/**
 * Normaliza texto para comparação de cabeçalhos/rodapés repetitivos ignorando números de página variáveis.
 */
function normalizeMarginSignature(text: string): string {
  // Remove espaços excedentes, converte para minúsculas e substitui dígitos para detectar padrões repetidos
  return text
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .replace(/\d+/g, '#');
}

/**
 * Verifica se um texto isolado na margem superior ou inferior corresponde a um marcador de paginação.
 */
function isPaginationPattern(text: string): boolean {
  // Testa padrões comuns em português e inglês como "Página 2 de 10", "Pág. 1/5" ou número isolado
  const trimmed = text.trim();
  return (
    /^(p[aá]g(ina)?\.?\s*)?\d+\s*(de|\/)\s*\d+$/i.test(trimmed) ||
    /^page\s+\d+(\s+of\s+\d+)?$/i.test(trimmed) ||
    /^\d{1,4}$/.test(trimmed)
  );
}

/**
 * Verifica se um token ocupa apenas caracteres decorativos ou vazios sem dado tabular útil.
 */
function isBlankOrRuleToken(token: IPdfTextToken): boolean {
  // Remove espaços invisíveis e checa linhas puramente pontilhadas ou traçadas
  const cleaned = token.text.replace(/\u00a0/g, ' ').trim();
  if (!cleaned) {
    return true;
  }
  return /^[-_=•·.…]{3,}$/.test(cleaned);
}

/**
 * Remove ruídos repetitivos de margem (running headers/footers), paginações e artefatos vazios de todas as páginas.
 */
export function filterDocumentNoise(payload: IPdfDocumentPayload): INoiseFilterResult {
  // Mapa de assinaturas de margem para contar em quantas páginas distintas cada texto se repete
  const marginSignaturePages = new Map<string, Set<number>>();

  // Primeira passagem: identifica textos nas faixas de margem (top 8% ou bottom 8%) repetidos em >= 2 páginas
  for (const page of payload.pages) {
    const topThreshold = page.height * 0.08;
    const bottomThreshold = page.height * 0.92;

    for (const token of page.tokens) {
      if (isBlankOrRuleToken(token)) {
        continue;
      }

      const inMarginBand = token.y <= topThreshold || token.y >= bottomThreshold;
      if (!inMarginBand) {
        continue;
      }

      const bandKey = token.y <= topThreshold ? 'top' : 'bottom';
      const signature = `${bandKey}::${normalizeMarginSignature(token.text)}`;
      const seenPages = marginSignaturePages.get(signature) ?? new Set<number>();
      seenPages.add(page.pageNumber);
      marginSignaturePages.set(signature, seenPages);
    }
  }

  // Segunda passagem: filtra tokens vazios, paginações de margem e running headers/footers repetidos
  let discardedNoiseTokens = 0;
  const cleanedPages: IPdfPageData[] = payload.pages.map((page) => {
    const topThreshold = page.height * 0.08;
    const bottomThreshold = page.height * 0.92;

    const keptTokens = page.tokens.filter((token) => {
      // Descarta tokens vazios ou linhas horizontais puras
      if (isBlankOrRuleToken(token)) {
        discardedNoiseTokens += 1;
        return false;
      }

      const inMarginBand = token.y <= topThreshold || token.y >= bottomThreshold;
      if (!inMarginBand) {
        return true;
      }

      // Descarta marcadores de página isolados nas margens superior/inferior
      if (isPaginationPattern(token.text)) {
        discardedNoiseTokens += 1;
        return false;
      }

      // Em documentos com 2+ páginas, descarta textos de margem que se repetem em pelo menos 2 páginas
      if (payload.pages.length >= 2) {
        const bandKey = token.y <= topThreshold ? 'top' : 'bottom';
        const signature = `${bandKey}::${normalizeMarginSignature(token.text)}`;
        const count = marginSignaturePages.get(signature)?.size ?? 0;
        if (count >= 2) {
          discardedNoiseTokens += 1;
          return false;
        }
      }

      return true;
    });

    return {
      ...page,
      tokens: keptTokens,
    };
  });

  // Retorna as páginas limpas junto com a contagem diagnóstica de ruídos descartados
  return {
    pages: cleanedPages,
    discardedNoiseTokens,
  };
}
