import type {
  IAgentDescriptor,
  IAgentTablePatchSummary,
} from '../domain/agent-chat.interface';
import type { IExtractedTable } from '../../pdf-extraction/domain/extracted-table.interface';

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
}
