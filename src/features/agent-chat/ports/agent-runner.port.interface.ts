import type {
  IAgentDescriptor,
  IAgentTablePatchSummary,
} from '../domain/agent-chat.interface';
import type { IExtractedTable } from '../../pdf-extraction/domain/extracted-table.interface';

/**
 * Opções de execução de um turno individual no CLI agy (diretório de trabalho, streaming e cancelamento).
 */
export interface IAgentPromptTurnOptions {
  workDir?: string;
  outputFormat?: 'text' | 'stream-json';
  onChunk?: (chunk: string) => void;
  signal?: AbortSignal;
}

/**
 * Define a porta de saída para descoberta de agentes e execução da CLI local Antigravity (agy).
 */
export interface IAgentRunnerPort {
  discoverInstalledAgents(): Promise<IAgentDescriptor[]>;
  runTableCommand(
    agent: IAgentDescriptor,
    prompt: string,
    activeTable: IExtractedTable,
    workDir?: string,
  ): Promise<{ reply: string; patch?: IAgentTablePatchSummary }>;
  runPromptTurn(
    agent: IAgentDescriptor,
    prompt: string,
    activeTable: IExtractedTable,
    options?: IAgentPromptTurnOptions,
  ): Promise<string>;
}
