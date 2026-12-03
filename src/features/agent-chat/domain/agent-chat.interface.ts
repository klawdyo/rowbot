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
 * Descreve uma etapa exibida na cadeia de execução / pensamento do modelo no chat.
 */
export interface IChatExecutionStep {
  id: string;
  label: string;
  status: 'done' | 'running' | 'blocked' | 'canceled';
  scope: 'local' | 'cloud';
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
  status: 'pending' | 'approved' | 'canceled';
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
  steps?: IChatExecutionStep[];
  consentRequest?: ICloudConsentRequest;
  permissionPrompt?: IToolPermissionPromptState;
  patch?: IAgentTablePatchSummary;
}
