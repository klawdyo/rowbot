import type { ExecuteAgentToolUseCase } from '../../agent-tools/application/execute-agent-tool.use-case';
import type { IToolRegistryPort } from '../../agent-tools/ports/tool-registry.port.interface';
import type { IExtractedTable } from '../../pdf-extraction/domain/extracted-table.interface';
import { isSensitiveShellKey } from '../../permissions/domain/permission-key.extractor';
import { extractPatchFromAgentReply } from '../adapters/agy-cli-runner.adapter';
import type {
  ExecutionPayloadFormat,
  IAgentDecisionLogEntry,
  IAgentDescriptor,
  IAgentTableCommandResponse,
  IAgentTablePatchSummary,
  IAgentToolCallPayload,
  IAgentToolContinuation,
  IChatExecutionStep,
} from '../domain/agent-chat.interface';
import {
  buildDecisionLogEntry,
  buildTableSchemaSummaryForMl,
} from '../domain/decision-log.builder';
import type { IAgentRunnerPort } from '../ports/agent-runner.port.interface';

/**
 * Parâmetros de entrada para executar ou retomar o loop estruturado de ferramentas com o agente `agy`.
 */
export interface IRunAgentToolLoopInput {
  agent: IAgentDescriptor;
  prompt: string;
  activeTable: IExtractedTable;
  projectId?: string;
  cloudDataApproved?: boolean;
  continuation?: IAgentToolContinuation;
  maxIterations?: number;
  signal?: AbortSignal;
  getUpdatedTable?: () => IExtractedTable | null;
  onStep?: (step: IChatExecutionStep) => void;
  onLogEntry?: (entry: IAgentDecisionLogEntry) => Promise<void> | void;
}

const DATA_READING_TOOL_IDS = new Set([
  'table.get_rows',
  'table.search_cells',
  'table.filter_rows',
]);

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
 * Remove códigos ANSI e BOM para evitar falhas de parsing em saídas vindas de CLI.
 */
function stripCliNoise(rawText: string): string {
  // Remove sequências de escape ANSI e marcador BOM inicial
  return rawText.replace(/\u001b\[[0-9;]*[a-zA-Z]/g, '').replace(/^\uFEFF/, '');
}

/**
 * Escapa caracteres de controle literais (quebra de linha/tab) apenas dentro de literais string JSON.
 */
function escapeControlCharsInsideJsonStrings(jsonText: string): string {
  let result = '';
  let inString = false;
  let escaped = false;

  // Percorre caractere a caractere preservando escapes existentes e convertendo quebras literais em \n/\r/\t
  for (let i = 0; i < jsonText.length; i += 1) {
    const ch = jsonText[i];
    if (escaped) {
      result += ch;
      escaped = false;
      continue;
    }
    if (inString && ch === '\\') {
      result += ch;
      escaped = true;
      continue;
    }
    if (ch === '"') {
      inString = !inString;
      result += ch;
      continue;
    }
    if (inString) {
      if (ch === '\n') {
        result += '\\n';
        continue;
      }
      if (ch === '\r') {
        result += '\\r';
        continue;
      }
      if (ch === '\t') {
        result += '\\t';
        continue;
      }
    }
    result += ch;
  }

  return result;
}

/**
 * Tenta interpretar uma string como objeto JSON, tratando dupla serialização e quebras de linha literais.
 */
function tryParseJsonObject(candidate: string): Record<string, unknown> | null {
  const attempts = [candidate, escapeControlCharsInsideJsonStrings(candidate)];
  for (const attempt of attempts) {
    try {
      let parsed: unknown = JSON.parse(attempt);
      // Desembrulha caso o modelo ou CLI tenha serializado o JSON duas vezes como string
      if (typeof parsed === 'string') {
        parsed = JSON.parse(parsed);
      }
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed as Record<string, unknown>;
      }
    } catch {
      // Tenta a próxima estratégia de normalização
    }
  }
  return null;
}

/**
 * Localiza objetos JSON balanceados dentro de texto livre respeitando strings e escapes.
 */
function extractBalancedJsonObjects(text: string): string[] {
  const objects: string[] = [];
  let depth = 0;
  let start = -1;
  let inString = false;
  let escaped = false;

  // Escaneia chaves balanceadas para isolar blocos JSON mesmo quando há texto ao redor
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (escaped) {
      escaped = false;
      continue;
    }
    if (inString && ch === '\\') {
      escaped = true;
      continue;
    }
    if (ch === '"') {
      inString = !inString;
      continue;
    }
    if (inString) {
      continue;
    }
    if (ch === '{') {
      if (depth === 0) {
        start = i;
      }
      depth += 1;
    } else if (ch === '}' && depth > 0) {
      depth -= 1;
      if (depth === 0 && start >= 0) {
        objects.push(text.slice(start, i + 1));
        start = -1;
      }
    }
  }

  return objects;
}

/**
 * Extrai o primeiro bloco JSON válido de uma resposta (com ou sem cerca ```json) para interpretar o protocolo.
 */
function extractJsonObject(rawText: string): Record<string, unknown> | null {
  const cleaned = stripCliNoise(rawText).trim();
  const fencedMatch = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fencedMatch?.[1]?.trim() ?? cleaned;

  // Tenta interpretar diretamente o bloco inteiro antes de varrer sub-objetos
  const direct = tryParseJsonObject(candidate);
  if (direct) {
    return direct;
  }

  // Varre objetos JSON balanceados priorizando o que possui campo "type" do protocolo
  const balancedObjects = extractBalancedJsonObjects(cleaned);
  let fallbackObject: Record<string, unknown> | null = null;
  for (const snippet of balancedObjects) {
    const parsed = tryParseJsonObject(snippet);
    if (!parsed) {
      continue;
    }
    if (parsed.type === 'tool_call' || parsed.type === 'final') {
      return parsed;
    }
    fallbackObject ??= parsed;
  }

  return fallbackObject;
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

      const turnStepId = `st-model-${Date.now()}-${iteration}`;
      const turnStartedAt = Date.now();
      const schemaSnapshot = {
        ...buildTableSchemaSummaryForMl(currentTable),
        turnNumber: iteration + 1,
      };
      // Emite etapa inicial "running" para o usuário acompanhar a chamada ao modelo em tempo real
      input.onStep?.({
        id: turnStepId,
        label: `Consultando ${input.agent.label} (turno ${iteration + 1})...`,
        status: 'running',
        scope: 'cloud',
        direction: 'cloud-out',
        inputPayload: {
          label: 'Esquema e contexto enviados ao modelo',
          format: 'json',
          data: schemaSnapshot,
        },
      });

      const rawReply = await this.runner.runPromptTurn(input.agent, turnPrompt, currentTable, {
        signal: input.signal,
      });

      const parsed = parseAgentTurnOutput(rawReply, currentTable);
      const turnDurationMs = Date.now() - turnStartedAt;

      if (parsed.kind === 'final') {
        const finalStep: IChatExecutionStep = {
          id: turnStepId,
          label: parsed.patch
            ? `Resposta final com ${parsed.patch.updatedCells.length} sugestão(ões)`
            : `Resposta concluída via ${input.agent.label}`,
          status: 'done',
          scope: 'cloud',
          direction: 'cloud-in',
          durationMs: turnDurationMs,
          inputPayload: {
            label: 'Esquema e contexto enviados ao modelo',
            format: 'json',
            data: schemaSnapshot,
          },
          outputPayload: {
            label: 'Resposta recebida do modelo',
            format: 'markdown',
            data: parsed.reply,
          },
        };
        steps.push(finalStep);
        input.onStep?.(finalStep);

        const calledToolIds = extractCalledToolIds(transcript);
        const logEntry = buildDecisionLogEntry({
          projectId: input.projectId,
          table: currentTable,
          userPrompt: input.prompt,
          agentId: input.agent.id,
          sourceRoute: 'ai-tool-loop',
          calledToolIds,
          outcomeStatus: 'completed',
          steps,
          finalReply: parsed.reply,
          succeeded: true,
        });
        await input.onLogEntry?.(logEntry);

        return {
          reply: parsed.reply,
          patch: parsed.patch,
          steps,
          decisionLogEntryId: logEntry.entryId,
          updatedTable: input.getUpdatedTable?.() ?? undefined,
        };
      }

      // Atualiza a etapa do turno do modelo com a decisão de chamada de ferramenta
      const decisionStep: IChatExecutionStep = {
        id: turnStepId,
        label: parsed.call.thought
          ? `Decisão do modelo: ${parsed.call.thought}`
          : `Modelo solicitou ${parsed.call.toolId}`,
        status: 'done',
        scope: 'cloud',
        direction: 'cloud-in',
        durationMs: turnDurationMs,
        inputPayload: {
          label: 'Esquema e contexto enviados ao modelo',
          format: 'json',
          data: schemaSnapshot,
        },
        outputPayload: {
          label: 'Chamada de ferramenta solicitada',
          format: 'json',
          data: parsed.call,
        },
      };
      steps.push(decisionStep);
      input.onStep?.(decisionStep);

      transcript.push({
        role: 'assistant',
        content: JSON.stringify({ type: 'tool_call', ...parsed.call }),
      });

      const pauseResponse = await this.runSingleToolCall(parsed.call, input, transcript, steps);
      if (pauseResponse) {
        return pauseResponse;
      }
    }

    const fallbackReply =
      'Limite máximo de chamadas de ferramentas atingido neste turno. Reformule ou divida o pedido.';
    const fallbackLog = buildDecisionLogEntry({
      projectId: input.projectId,
      table: input.getUpdatedTable?.() ?? input.activeTable,
      userPrompt: input.prompt,
      agentId: input.agent.id,
      sourceRoute: 'ai-tool-loop',
      calledToolIds: extractCalledToolIds(transcript),
      outcomeStatus: 'failed',
      steps,
      finalReply: fallbackReply,
      succeeded: false,
    });
    await input.onLogEntry?.(fallbackLog);

    return {
      reply: fallbackReply,
      steps,
      decisionLogEntryId: fallbackLog.entryId,
      updatedTable: input.getUpdatedTable?.() ?? undefined,
    };
  }

  /**
   * Executa uma chamada de ferramenta isolada, registrando a etapa com payloads formatados ou pausando por permissão.
   */
  private async runSingleToolCall(
    call: IAgentToolCallPayload,
    input: IRunAgentToolLoopInput,
    transcript: Array<{ role: 'assistant' | 'tool'; content: string }>,
    steps: IChatExecutionStep[],
  ): Promise<IAgentTableCommandResponse | null> {
    // Exige consentimento explícito antes de expor linhas da tabela ao modelo quando ainda não autorizado
    if (DATA_READING_TOOL_IDS.has(call.toolId) && !input.cloudDataApproved) {
      const consentStep: IChatExecutionStep = {
        id: `st-cloud-gate-${Date.now()}`,
        label: `Modelo solicitou leitura de dados (${call.toolId}) — aguardando autorização`,
        status: 'blocked',
        scope: 'cloud',
        direction: 'cloud-out',
        inputPayload: {
          label: 'Ferramenta de leitura solicitada pelo modelo',
          format: 'json',
          data: call.args,
        },
      };
      steps.push(consentStep);
      input.onStep?.(consentStep);

      return {
        reply:
          'O modelo precisa ler valores das células desta tabela para concluir o pedido. Escolha como deseja autorizar o envio:',
        steps,
        cloudConsentRequired: true,
        continuation: {
          originalPrompt: input.prompt,
          projectId: input.projectId,
          transcript,
          steps,
          pendingToolCall: call,
        },
      };
    }

    const toolDef = this.registry.getById(call.toolId);
    const scope: 'local' | 'cloud' = toolDef?.privacy === 'internet' ? 'cloud' : 'local';
    const stepStartedAt = Date.now();

    const toolResult = await this.executeTool.execute(call.toolId, call.args, {
      projectId: input.projectId,
    });

    // Se faltar permissão crua, pausa o loop preservando o estado para retomada após aprovação no chat
    if (toolResult.status === 'permission-required' && toolResult.permissionRequest) {
      const requiresReinforcedConfirmation = toolResult.permissionRequest.permissionKeys.some((key) =>
        isSensitiveShellKey(key),
      );
      const blockedStep: IChatExecutionStep = {
        id: `st-perm-${Date.now()}`,
        label: toolResult.stepLabel,
        status: 'blocked',
        scope,
        direction: 'local',
        inputPayload: {
          label: 'Parâmetros solicitados',
          format: 'json',
          data: call.args,
        },
      };
      steps.push(blockedStep);
      input.onStep?.(blockedStep);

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

    const outputFormat = resolvePayloadFormat(toolResult.data);
    // Registra etapa concluída ou erro da ferramenta com entrada/saída detalhadas e emite em tempo real
    const completedStep: IChatExecutionStep = {
      id: `st-tool-${Date.now()}-${steps.length}`,
      label: toolResult.stepLabel,
      status: toolResult.ok ? 'done' : 'canceled',
      scope,
      direction: scope === 'cloud' ? 'cloud-in' : 'local',
      durationMs: Date.now() - stepStartedAt,
      inputPayload: {
        label: 'Entrada enviada à ferramenta',
        format: 'json',
        data: call.args,
      },
      outputPayload: {
        label: 'Saída retornada pela ferramenta',
        format: outputFormat,
        data: toolResult.data ?? { summary: toolResult.summary },
      },
    };
    steps.push(completedStep);
    input.onStep?.(completedStep);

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

/**
 * Extrai a lista ordenada de toolIds solicitados pelo modelo durante os turnos do loop.
 */
function extractCalledToolIds(
  transcript: Array<{ role: 'assistant' | 'tool'; content: string }>,
): string[] {
  const ids: string[] = [];
  for (const item of transcript) {
    if (item.role !== 'assistant') {
      continue;
    }
    try {
      const parsed = JSON.parse(item.content) as { toolId?: unknown };
      if (typeof parsed.toolId === 'string' && parsed.toolId) {
        ids.push(parsed.toolId);
      }
    } catch {
      // Ignora entradas não-JSON no histórico
    }
  }
  return ids;
}

/**
 * Infere o formato visual ideal (tabela, markdown ou json) para renderizar a saída de uma ferramenta nos logs.
 */
function resolvePayloadFormat(data: unknown): ExecutionPayloadFormat {
  if (typeof data === 'string') {
    return 'markdown';
  }
  if (
    data &&
    typeof data === 'object' &&
    'rows' in data &&
    Array.isArray((data as { rows?: unknown }).rows)
  ) {
    return 'table';
  }
  return 'json';
}
