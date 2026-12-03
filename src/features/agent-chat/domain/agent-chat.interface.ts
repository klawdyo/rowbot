/**
 * Define a origem de descoberta de um agente local do Antigravity CLI.
 */
export type AgentSourceKind = 'custom-agent' | 'default-model';

/**
 * Descreve um agente ou modelo disponível na máquina retornado pela CLI agy.
 */
export interface IAgentDescriptor {
  id: string;
  label: string;
  description: string;
  source: AgentSourceKind;
  cliFlags: string[];
}

/**
 * Define o formato visual de renderização de um payload nos logs expansíveis do chat.
 */
export type ExecutionPayloadFormat = 'json' | 'table' | 'markdown' | 'text';

/**
 * Representa um bloco de dados enviado ou recebido em uma etapa de execução do agente.
 */
export interface IExecutionStepPayload {
  label: string;
  format: ExecutionPayloadFormat;
  data: unknown;
}

/**
 * Descreve uma etapa exibida na cadeia de execução / pensamento do modelo no chat.
 */
export interface IChatExecutionStep {
  id: string;
  label: string;
  status: 'done' | 'running' | 'blocked' | 'canceled';
  scope: 'local' | 'cloud';
  direction?: 'local' | 'cloud-out' | 'cloud-in';
  durationMs?: number;
  inputPayload?: IExecutionStepPayload;
  outputPayload?: IExecutionStepPayload;
}

/**
 * Descreve uma solicitação explícita de consentimento antes de enviar dados sensíveis à nuvem do modelo.
 */
export interface ICloudConsentRequest {
  requestId: string;
  originalPrompt: string;
  agentLabel: string;
  tableName: string;
  sensitiveColumns: string[];
  rowCount: number;
  status: 'pending' | 'once' | 'chat' | 'project' | 'approved' | 'canceled';
}

/**
 * Descreve um resumo de alteração proposta pelo agente na tabela ativa.
 */
export interface IAgentTablePatchSummary {
  patchId: string;
  summary: string;
  affectedRows: number;
  resolvedIssuesCount: number;
  applied: boolean;
  updatedCells: Array<{ rowId: string; columnId: string; nextValue: string }>;
}

/**
 * Descreve uma solicitação de aprovação crua para ferramenta de máquina, terminal ou internet.
 */
export interface IToolPermissionPromptState {
  requestId: string;
  toolId: string;
  toolTitle: string;
  permissionKeys: string[];
  previewAction: string;
  projectId?: string;
  requiresReinforcedConfirmation?: boolean;
  status: 'pending' | 'once' | 'project' | 'machine' | 'denied';
}

/**
 * Descreve uma chamada estruturada de ferramenta emitida pelo modelo no protocolo JSON.
 */
export interface IAgentToolCallPayload {
  toolId: string;
  args: Record<string, unknown>;
  thought?: string;
}

/**
 * Mantém o estado serializável necessário para retomar o loop após aprovação de permissão crua no chat.
 */
export interface IAgentToolContinuation {
  originalPrompt: string;
  projectId?: string;
  transcript: Array<{ role: 'assistant' | 'tool'; content: string }>;
  steps: IChatExecutionStep[];
  pendingToolCall: IAgentToolCallPayload;
}

/**
 * Resposta completa do comando do agente, incluindo cadeia de execução, permissão pendente ou patch final.
 */
export interface IAgentTableCommandResponse {
  reply: string;
  patch?: IAgentTablePatchSummary;
  steps?: IChatExecutionStep[];
  updatedTable?: import('../../pdf-extraction/domain/extracted-table.interface').IExtractedTable;
  cloudConsentRequired?: boolean;
  decisionLogEntryId?: string;
  permissionRequest?: {
    requestId: string;
    toolId: string;
    toolTitle: string;
    permissionKeys: string[];
    previewAction: string;
    projectId?: string;
    requiresReinforcedConfirmation?: boolean;
  };
  continuation?: IAgentToolContinuation;
}

/**
 * Representa uma mensagem trocada no painel inferior de chat com diferenciação visual por papel.
 */
export interface IChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: string;
  decisionLogEntryId?: string;
  steps?: IChatExecutionStep[];
  consentRequest?: ICloudConsentRequest;
  permissionPrompt?: IToolPermissionPromptState;
  patch?: IAgentTablePatchSummary;
}

/**
 * Representa uma sessão de conversa independente vinculada a um projeto para isolar contexto.
 */
export interface IChatConversation {
  id: string;
  title: string;
  projectId: string;
  createdAt: string;
  updatedAt: string;
  cloudApproved?: boolean;
  messages: IChatMessage[];
}

/**
 * Resume os metadados estruturais da tabela para extração de features em treino de ML clássico.
 */
export interface ITableSchemaSummaryForMl {
  tableName: string;
  rowCount: number;
  columnCount: number;
  issueCount: number;
  semanticTypeCounts: Record<string, number>;
  columns: Array<{ id: string; header: string; semanticType: string }>;
}

/**
 * Rótulo binário alvo para classificadores: se o pedido resolve localmente ou exige dados na nuvem.
 */
export type DecisionResolutionTarget = 'local-only' | 'needs-cloud-data';

/**
 * Estado final observado da decisão incluindo sinais de aceitação ou correção pelo usuário.
 */
export type DecisionOutcomeStatus =
  | 'completed'
  | 'paused-for-consent'
  | 'failed'
  | 'user-confirmed'
  | 'user-corrected'
  | 'user-rejected';

/**
 * Registra um evento completo de decisão/execução do agente em ~/.extract/logs/agent-decisions.jsonl para análise e ML futuro.
 */
export interface IAgentDecisionLogEntry {
  entryId: string;
  timestamp: string;
  projectId?: string;
  conversationId?: string;
  tableId: string;
  userPrompt: string;
  agentId: string;
  sourceRoute: 'ai-tool-loop' | 'local-shortcut' | 'user-feedback';
  schemaSummary: ITableSchemaSummaryForMl;
  calledToolIds: string[];
  usedCloudRowData: boolean;
  resolutionTarget: DecisionResolutionTarget;
  outcomeStatus: DecisionOutcomeStatus;
  relatedEntryId?: string;
  feedbackNote?: string;
  steps: IChatExecutionStep[];
  finalReply: string;
  succeeded: boolean;
}

/**
 * Retrata o conjunto completo de conversas e a conversa ativa persistidas para um projeto.
 */
export interface IChatConversationStoreSnapshot {
  activeConversationId: string | null;
  conversations: IChatConversation[];
}

/**
 * Armazena as preferências globais de agente/modelo padrão escolhidas pelo usuário.
 */
export interface IAgentPreferences {
  defaultAgent: IAgentDescriptor | null;
}
