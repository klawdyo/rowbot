import type { ExecuteAgentToolUseCase } from '../../agent-tools/application/execute-agent-tool.use-case';
import type { IToolRegistryPort } from '../../agent-tools/ports/tool-registry.port.interface';
import type { IExtractedTable } from '../../pdf-extraction/domain/extracted-table.interface';
import { isSensitiveShellKey } from '../../permissions/domain/permission-key.extractor';
import { extractPatchFromAgentReply } from '../adapters/agy-cli-runner.adapter';
import type {
  IAgentDescriptor,
  IAgentTableCommandResponse,
  IAgentTablePatchSummary,
  IAgentToolCallPayload,
  IAgentToolContinuation,
  IChatExecutionStep,
} from '../domain/agent-chat.interface';
import type { IAgentRunnerPort } from '../ports/agent-runner.port.interface';

/**
 * Parâmetros de entrada para executar ou retomar o loop estruturado de ferramentas com o agente `agy`.
 */
export interface IRunAgentToolLoopInput {
  agent: IAgentDescriptor;
  prompt: string;
  activeTable: IExtractedTable;
  projectId?: string;
  continuation?: IAgentToolContinuation;
  maxIterations?: number;
  signal?: AbortSignal;
  getUpdatedTable?: () => IExtractedTable | null;
}

type ParsedAgentTurn =
  | {
      kind: 'tool_call';
      call: IAgentToolCallPayload;
    }
  | {
      kind: 'final';
      reply: string;
      patch?: IAgentTablePatchSummary;
    };

/**
 * Extrai o primeiro bloco JSON válido de uma resposta (com ou sem cerca ```json) para interpretar o protocolo.
 */
function extractJsonObject(rawText: string): Record<string, unknown> | null {
  const fencedMatch = rawText.match(/```json\s*([\s\S]*?)```/i);
  const candidate = fencedMatch?.[1]?.trim() ?? rawText.trim();

  // Tenta interpretar diretamente o bloco ou localizar o primeiro objeto JSON balanceado simples
  try {
    const parsed = JSON.parse(candidate);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    const firstBrace = candidate.indexOf('{');
    const lastBrace = candidate.lastIndexOf('}');
    if (firstBrace >= 0 && lastBrace > firstBrace) {
      try {
        const sliced = JSON.parse(candidate.slice(firstBrace, lastBrace + 1));
        return sliced && typeof sliced === 'object' && !Array.isArray(sliced)
          ? (sliced as Record<string, unknown>)
          : null;
      } catch {
        return null;
      }
    }
    return null;
  }
}

/**
 * Valida e constrói um patch seguro contra os IDs reais de linhas e colunas da tabela ativa.
 */
function buildValidatedPatch(
  rawPatch: unknown,
  activeTable: IExtractedTable,
): IAgentTablePatchSummary | undefined {
  if (!rawPatch || typeof rawPatch !== 'object') {
    return undefined;
  }
  const candidate = rawPatch as {
    summary?: unknown;
    updatedCells?: Array<{ rowId?: unknown; columnId?: unknown; nextValue?: unknown }>;
  };
  if (!Array.isArray(candidate.updatedCells) || candidate.updatedCells.length === 0) {
    return undefined;
  }

  // Rejeita qualquer referência a linha ou coluna inexistente na tabela ativa
  const validRowIds = new Set(activeTable.rows.map((r) => r.id));
  const validColIds = new Set(activeTable.columns.map((c) => c.id));
  const safeUpdates = candidate.updatedCells.filter(
    (item): item is { rowId: string; columnId: string; nextValue: string } =>
      typeof item?.rowId === 'string' &&
      typeof item?.columnId === 'string' &&
      typeof item?.nextValue === 'string' &&
      validRowIds.has(item.rowId) &&
      validColIds.has(item.columnId),
  );

  if (safeUpdates.length === 0) {
    return undefined;
  }

  return {
    patchId: `patch-${Date.now()}`,
    summary:
      typeof candidate.summary === 'string' && candidate.summary.trim()
        ? candidate.summary.trim()
        : `Sugestão de ajuste para ${safeUpdates.length} célula(s).`,
    affectedRows: new Set(safeUpdates.map((item) => item.rowId)).size,
    resolvedIssuesCount: safeUpdates.length,
    applied: false,
    updatedCells: safeUpdates,
  };
}

/**
 * Interpreta a saída bruta de um turno do modelo segundo o protocolo JSON estruturado (tool_call | final).
 */
export function parseAgentTurnOutput(
  rawText: string,
  activeTable: IExtractedTable,
): ParsedAgentTurn {
  const parsed = extractJsonObject(rawText);
  if (parsed?.type === 'tool_call' && typeof parsed.toolId === 'string') {
    const args =
      parsed.args && typeof parsed.args === 'object' && !Array.isArray(parsed.args)
        ? (parsed.args as Record<string, unknown>)
        : {};
    return {
      kind: 'tool_call',
      call: {
        toolId: parsed.toolId.trim(),
        args,
        thought: typeof parsed.thought === 'string' ? parsed.thought : undefined,
      },
    };
  }

  if (parsed?.type === 'final') {
    const reply =
      typeof parsed.reply === 'string' && parsed.reply.trim()
        ? parsed.reply.trim()
        : 'Análise concluída pelo agente.';
    return {
      kind: 'final',
      reply,
      patch: buildValidatedPatch(parsed.patch, activeTable),
    };
  }

  // Compatibilidade com respostas legadas contendo apenas bloco ```json de patch ou texto livre
  const legacyPatch = extractPatchFromAgentReply(rawText, activeTable);
  return {
    kind: 'final',
    reply: rawText.trim() || 'Comando concluído pelo agente.',
    patch: legacyPatch,
  };
}

/**
 * Monta o prompt de turno injetando o catálogo vivo de ferramentas e o histórico da conversa.
 */
function buildStructuredTurnPrompt(
  catalogPrompt: string,
  activeTable: IExtractedTable,
  userPrompt: string,
  transcript: Array<{ role: 'assistant' | 'tool'; content: string }>,
): string {
  // Resume colunas e quantidade de linhas sem duplicar o snapshot completo já salvo em disco
  const columnsSummary = activeTable.columns
    .map((c) => `${c.id} ("${c.header}", tipo:${c.semanticType})`)
    .join(', ');

  const lines: string[] = [
    `Você está auxiliando o aplicativo Extract na tabela "${activeTable.name}" (${activeTable.rows.length} linhas; colunas: ${columnsSummary}).`,
    catalogPrompt,
    'Protocolo obrigatório de resposta (responda APENAS com um objeto JSON válido):',
    '1) Para chamar uma ferramenta: {"type":"tool_call","toolId":"<id>","args":{...},"thought":"motivo curto"}',
    '2) Para resposta final ao usuário: {"type":"final","reply":"texto em PT-BR","patch":{"summary":"...","updatedCells":[{"rowId":"...","columnId":"...","nextValue":"..."}]}} (o campo "patch" é opcional).',
    `Solicitação do usuário: ${userPrompt}`,
  ];

  if (transcript.length > 0) {
    lines.push('Histórico deste turno (chamadas e resultados de ferramentas):');
    for (const item of transcript) {
      lines.push(`[${item.role.toUpperCase()}] ${item.content}`);
    }
  }

  return lines.join('\n\n');
}

/**
 * Orquestra o loop de execução entre o CLI `agy` e as ferramentas registradas do Extract com pausa para permissões cruas.
 */
export class RunAgentToolLoopUseCase {
  private readonly registry: IToolRegistryPort;
  private readonly executeTool: ExecuteAgentToolUseCase;
  private readonly runner: IAgentRunnerPort;

  /**
   * Recebe as portas de catálogo, executor de ferramentas e runner do CLI agy.
   */
  constructor(
    registry: IToolRegistryPort,
    executeTool: ExecuteAgentToolUseCase,
    runner: IAgentRunnerPort,
  ) {
    this.registry = registry;
    this.executeTool = executeTool;
    this.runner = runner;
  }

  /**
   * Executa o loop JSON estruturado até obter resposta final ou pausar aguardando aprovação de permissão crua.
   */
  public async execute(input: IRunAgentToolLoopInput): Promise<IAgentTableCommandResponse> {
    const maxIterations = input.maxIterations ?? 8;
    const catalogPrompt = this.registry.buildModelSystemPromptCatalog();
    const transcript = input.continuation ? [...input.continuation.transcript] : [];
    const steps: IChatExecutionStep[] = input.continuation ? [...input.continuation.steps] : [];

    // Quando retomando após aprovação do usuário, executa imediatamente a chamada que estava pendente
    if (input.continuation?.pendingToolCall) {
      const pauseResponse = await this.runSingleToolCall(
        input.continuation.pendingToolCall,
        input,
        transcript,
        steps,
      );
      if (pauseResponse) {
        return pauseResponse;
      }
    }

    // Executa turnos iterativos com o modelo até receber resposta final ou atingir o limite de segurança
    for (let iteration = 0; iteration < maxIterations; iteration += 1) {
      const currentTable = input.getUpdatedTable?.() ?? input.activeTable;
      const turnPrompt = buildStructuredTurnPrompt(
        catalogPrompt,
        currentTable,
        input.prompt,
        transcript,
      );

      const rawReply = await this.runner.runPromptTurn(input.agent, turnPrompt, currentTable, {
        signal: input.signal,
      });

      const parsed = parseAgentTurnOutput(rawReply, currentTable);
      if (parsed.kind === 'final') {
        steps.push({
          id: `st-model-${Date.now()}-${iteration}`,
          label: parsed.patch
            ? `Resposta final com ${parsed.patch.updatedCells.length} sugestão(ões)`
            : `Resposta concluída via ${input.agent.label}`,
          status: 'done',
          scope: 'cloud',
        });

        return {
          reply: parsed.reply,
          patch: parsed.patch,
          steps,
          updatedTable: input.getUpdatedTable?.() ?? undefined,
        };
      }

      transcript.push({
        role: 'assistant',
        content: JSON.stringify({ type: 'tool_call', ...parsed.call }),
      });

      const pauseResponse = await this.runSingleToolCall(parsed.call, input, transcript, steps);
      if (pauseResponse) {
        return pauseResponse;
      }
    }

    return {
      reply: 'Limite máximo de chamadas de ferramentas atingido neste turno. Reformule ou divida o pedido.',
      steps,
      updatedTable: input.getUpdatedTable?.() ?? undefined,
    };
  }

  /**
   * Executa uma chamada de ferramenta isolada, registrando a etapa ou pausando caso falte permissão crua.
   */
  private async runSingleToolCall(
    call: IAgentToolCallPayload,
    input: IRunAgentToolLoopInput,
    transcript: Array<{ role: 'assistant' | 'tool'; content: string }>,
    steps: IChatExecutionStep[],
  ): Promise<IAgentTableCommandResponse | null> {
    const toolDef = this.registry.getById(call.toolId);
    const scope: 'local' | 'cloud' = toolDef?.privacy === 'internet' ? 'cloud' : 'local';

    const toolResult = await this.executeTool.execute(call.toolId, call.args, {
      projectId: input.projectId,
    });

    // Se faltar permissão crua, pausa o loop preservando o estado para retomada após aprovação no chat
    if (toolResult.status === 'permission-required' && toolResult.permissionRequest) {
      const requiresReinforcedConfirmation = toolResult.permissionRequest.permissionKeys.some((key) =>
        isSensitiveShellKey(key),
      );
      steps.push({
        id: `st-perm-${Date.now()}`,
        label: toolResult.stepLabel,
        status: 'blocked',
        scope,
      });

      return {
        reply: toolResult.summary,
        steps,
        permissionRequest: {
          ...toolResult.permissionRequest,
          requiresReinforcedConfirmation,
        },
        continuation: {
          originalPrompt: input.prompt,
          projectId: input.projectId,
          transcript,
          steps,
          pendingToolCall: call,
        },
      };
    }

    // Registra etapa concluída ou erro da ferramenta e devolve o resultado estruturado para o próximo turno
    steps.push({
      id: `st-tool-${Date.now()}-${steps.length}`,
      label: toolResult.stepLabel,
      status: toolResult.ok ? 'done' : 'canceled',
      scope,
    });
    transcript.push({
      role: 'tool',
      content: JSON.stringify({
        toolId: call.toolId,
        ok: toolResult.ok,
        summary: toolResult.summary,
        data: toolResult.data ?? null,
      }),
    });

    return null;
  }
}
