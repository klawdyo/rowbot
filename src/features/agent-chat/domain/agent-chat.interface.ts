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
 * Representa uma mensagem trocada no painel inferior de chat com o Antigravity CLI.
 */
export interface IChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: string;
  patch?: IAgentTablePatchSummary;
}
