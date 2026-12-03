import type { IExtractedTable } from '../../pdf-extraction/domain/extracted-table.interface';
import type {
  DecisionOutcomeStatus,
  IAgentDecisionLogEntry,
  IChatExecutionStep,
  ITableSchemaSummaryForMl,
} from './agent-chat.interface';

const CLOUD_DATA_READING_TOOLS = new Set([
  'table.get_rows',
  'table.search_cells',
  'table.filter_rows',
]);

const CORRECTION_FEEDBACK_PATTERN =
  /\b(errou|errado|nao\s+fez|não\s+fez|corrija|desfazer|reverter|ficou\s+errado|incorreto|falhou)\b/i;

/**
 * Constrói o resumo estrutural da tabela (sem dados sensíveis) para uso em prompts e logs de ML.
 */
export function buildTableSchemaSummaryForMl(table: IExtractedTable): ITableSchemaSummaryForMl {
  const semanticTypeCounts: Record<string, number> = {};
  for (const col of table.columns) {
    semanticTypeCounts[col.semanticType] = (semanticTypeCounts[col.semanticType] ?? 0) + 1;
  }

  return {
    tableName: table.name,
    rowCount: table.rows.length,
    columnCount: table.columns.length,
    issueCount: table.issues.length,
    semanticTypeCounts,
    columns: table.columns.map((c) => ({
      id: c.id,
      header: c.header,
      semanticType: c.semanticType,
    })),
  };
}

/**
 * Verifica se um prompt do usuário expressa correção ou insatisfação com a decisão anterior.
 */
export function isUserCorrectionFeedback(promptText: string): boolean {
  return CORRECTION_FEEDBACK_PATTERN.test(promptText);
}

/**
 * Constrói uma entrada estruturada pronta para treino de Regressão Logística em ~/.extract/logs/agent-decisions.jsonl.
 */
export function buildDecisionLogEntry(input: {
  entryId?: string;
  projectId?: string;
  conversationId?: string;
  table: IExtractedTable;
  userPrompt: string;
  agentId: string;
  sourceRoute: 'ai-tool-loop' | 'local-shortcut' | 'user-feedback';
  calledToolIds: string[];
  outcomeStatus: DecisionOutcomeStatus;
  steps: IChatExecutionStep[];
  finalReply: string;
  succeeded: boolean;
  relatedEntryId?: string;
  feedbackNote?: string;
}): IAgentDecisionLogEntry {
  const usedCloudRowData = input.calledToolIds.some((id) => CLOUD_DATA_READING_TOOLS.has(id));
  return {
    entryId: input.entryId ?? `dec-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    timestamp: new Date().toISOString(),
    projectId: input.projectId,
    conversationId: input.conversationId,
    tableId: input.table.id,
    userPrompt: input.userPrompt,
    agentId: input.agentId,
    sourceRoute: input.sourceRoute,
    schemaSummary: buildTableSchemaSummaryForMl(input.table),
    calledToolIds: [...input.calledToolIds],
    usedCloudRowData,
    resolutionTarget: usedCloudRowData ? 'needs-cloud-data' : 'local-only',
    outcomeStatus: input.outcomeStatus,
    relatedEntryId: input.relatedEntryId,
    feedbackNote: input.feedbackNote,
    steps: input.steps,
    finalReply: input.finalReply,
    succeeded: input.succeeded,
  };
}
