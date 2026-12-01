import type {
  IExtractedTable,
  IMergeCandidateGroup,
} from '../extracted-table.interface';
import { normalizeHeaderRow } from './multipage-stitcher';

/**
 * Calcula a assinatura estrutural de uma tabela para descobrir se outras tabelas têm as mesmas colunas na mesma ordem.
 */
function buildTableCompatibilitySignature(table: IExtractedTable): string {
  // Normaliza cabeçalhos na ordem exata de colunas
  const normalizedHeaders = normalizeHeaderRow(table.columns.map((col) => col.header));
  const hasMeaningfulHeaders = normalizedHeaders.some(
    (label) => label.length > 0 && !/^coluna \d+$/.test(label),
  );

  // Usa cabeçalhos normalizados quando existirem; caso contrário, usa a sequência exata de tipos semânticos
  if (hasMeaningfulHeaders) {
    return `hdr:${table.columns.length}:${normalizedHeaders.join('|')}`;
  }

  const semanticSequence = table.columns.map((col) => col.semanticType).join('|');
  return `sem:${table.columns.length}:${semanticSequence}`;
}

/**
 * Agrupa múltiplas tabelas extraídas que possuem exatamente as mesmas colunas na mesma ordem como candidatas à mesclagem.
 */
export function findCompatibleMergeGroups(tables: IExtractedTable[]): IMergeCandidateGroup[] {
  // Não há grupos candidatos quando o PDF possui menos de 2 tabelas
  if (tables.length < 2) {
    return [];
  }

  // Indexa IDs de tabelas que compartilham a mesma assinatura estrutural
  const signatureMap = new Map<string, IExtractedTable[]>();
  for (const table of tables) {
    const signature = buildTableCompatibilitySignature(table);
    const list = signatureMap.get(signature) ?? [];
    list.push(table);
    signatureMap.set(signature, list);
  }

  // Converte apenas grupos com 2 ou mais tabelas compatíveis em candidatos de unificação
  const groups: IMergeCandidateGroup[] = [];
  let groupIndex = 1;
  for (const matchingTables of signatureMap.values()) {
    if (matchingTables.length < 2) {
      continue;
    }

    groups.push({
      groupId: `merge-group-${groupIndex}`,
      tableIds: matchingTables.map((tbl) => tbl.id),
      sharedHeaders: matchingTables[0].columns.map((col) => col.header),
      resolved: false,
      merged: false,
    });
    groupIndex += 1;
  }

  return groups;
}
