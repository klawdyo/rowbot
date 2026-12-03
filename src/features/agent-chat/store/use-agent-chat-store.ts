import { defineStore } from 'pinia';
import { computed, ref, watch } from 'vue';
import type { ColumnFormatMode } from '../../data-validation/domain/column-format-mode.interface';
import { matchDeterministicLocalTool } from '../../data-validation/domain/deterministic-column-formatter.service';
import { formatSemanticLabel } from '../../data-validation/domain/validation-br.service';
import type { IExtractedTable } from '../../pdf-extraction/domain/extracted-table.interface';
import type { PermissionDecision } from '../../permissions/domain/permission-rule.interface';
import { useWorkspaceStore } from '../../table-workspace/store/use-workspace-store';
import type {
  IAgentDescriptor,
  IAgentTableCommandResponse,
  IAgentToolContinuation,
  IChatConversation,
  IChatExecutionStep,
  IChatMessage,
  IToolPermissionPromptState,
} from '../domain/agent-chat.interface';
import { getAppGateway } from '../../../shared/adapters/app-gateway.registry';
import { parseAgentTurnOutput } from '../application/run-agent-tool-loop.use-case';
import {
  buildDecisionLogEntry,
  isUserCorrectionFeedback,
} from '../domain/decision-log.builder';

/**
 * Gerencia o painel inferior de chat estilo Antigravity com ferramentas locais determinísticas e gate de privacidade.
 */
export const useAgentChatStore = defineStore('agent-chat', () => {
  // Painel inferior inicia recolhido e sem agente selecionado (regra pétrea)
  const panelExpanded = ref<boolean>(false);
  const panelHeight = ref<number>(186);
  const selectedAgent = ref<IAgentDescriptor | null>(null);
  const availableAgents = ref<IAgentDescriptor[]>([]);
  const agentPickerOpen = ref<boolean>(false);
  const isDiscoveringAgents = ref<boolean>(false);
  const isSending = ref<boolean>(false);
  const draftPrompt = ref<string>('');
  const currentProjectId = ref<string | null>(null);
  const conversationsMenuOpen = ref<boolean>(false);
  const conversations = ref<IChatConversation[]>([createEmptyConversation('default', 1)]);
  const activeConversationId = ref<string>(conversations.value[0].id);
  const activeConversation = computed<IChatConversation>(() => {
    return (
      conversations.value.find((conv) => conv.id === activeConversationId.value) ??
      conversations.value[0]
    );
  });
  const messages = computed<IChatMessage[]>(() => activeConversation.value.messages);
  let isHydratingConversations = false;
  const pendingContinuations = new Map<
    string,
    {
      agent: IAgentDescriptor;
      activeTable: IExtractedTable;
      continuation: IAgentToolContinuation;
    }
  >();
  const pendingCloudContinuations = new Map<
    string,
    {
      agent: IAgentDescriptor;
      activeTable: IExtractedTable;
      continuation?: IAgentToolContinuation;
    }
  >();

  /**
   * Persiste as conversas do projeto ativo no disco (~/.extract/conversations/) quando houver projeto carregado.
   */
  function persistConversations(): void {
    if (isHydratingConversations || !currentProjectId.value) {
      return;
    }
    const projectId = currentProjectId.value;
    void getAppGateway().saveProjectConversations(projectId, {
      activeConversationId: activeConversationId.value,
      conversations: conversations.value,
    });
  }

  // Persiste automaticamente qualquer alteração nas mensagens da conversa ativa (ex.: envio, resposta, consentimento)
  watch(
    () => [activeConversationId.value, conversations.value],
    () => {
      persistConversations();
    },
    { deep: true },
  );

  /**
   * Carrega o último agente/modelo escolhido como padrão global ao iniciar o aplicativo.
   */
  async function initializeAgentPreferences(): Promise<void> {
    try {
      const prefs = await getAppGateway().loadAgentPreferences();
      if (prefs.defaultAgent) {
        selectedAgent.value = prefs.defaultAgent;
      }
    } catch {
      // Mantém estado atual caso não haja preferências salvas
    }
  }

  /**
   * Carrega as múltiplas conversas persistidas para um projeto específico (ou cria a primeira sessão).
   */
  async function loadConversationsForProject(projectId: string): Promise<void> {
    if (!projectId) {
      return;
    }
    isHydratingConversations = true;
    try {
      currentProjectId.value = projectId;
      const snapshot = await getAppGateway().loadProjectConversations(projectId);
      if (snapshot.conversations.length > 0) {
        conversations.value = snapshot.conversations;
        const validActive = snapshot.conversations.some(
          (c) => c.id === snapshot.activeConversationId,
        );
        activeConversationId.value = validActive
          ? snapshot.activeConversationId!
          : snapshot.conversations[0].id;
      } else {
        const first = createEmptyConversation(projectId, 1);
        conversations.value = [first];
        activeConversationId.value = first.id;
      }
    } finally {
      isHydratingConversations = false;
    }
  }

  /**
   * Cria uma nova conversa vazia no projeto atual para poupar contexto e alterna para ela.
   */
  async function createNewConversation(): Promise<void> {
    const projectId = currentProjectId.value ?? 'default';
    const nextIndex = conversations.value.length + 1;
    const nextConv = createEmptyConversation(projectId, nextIndex);
    conversations.value.push(nextConv);
    activeConversationId.value = nextConv.id;
    conversationsMenuOpen.value = false;
    panelExpanded.value = true;
    persistConversations();
  }

  /**
   * Alterna para uma conversa existente do projeto atual.
   */
  function selectConversation(conversationId: string): void {
    if (conversations.value.some((c) => c.id === conversationId)) {
      activeConversationId.value = conversationId;
      conversationsMenuOpen.value = false;
      panelExpanded.value = true;
    }
  }

  /**
   * Remove uma conversa do projeto atual (mantendo sempre ao menos uma sessão disponível).
   */
  function deleteConversation(conversationId: string): void {
    const remaining = conversations.value.filter((c) => c.id !== conversationId);
    if (remaining.length === 0) {
      const fresh = createEmptyConversation(currentProjectId.value ?? 'default', 1);
      conversations.value = [fresh];
      activeConversationId.value = fresh.id;
      return;
    }
    conversations.value = remaining;
    if (activeConversationId.value === conversationId) {
      activeConversationId.value = remaining[remaining.length - 1].id;
    }
  }

  /**
   * Alterna a visibilidade do menu suspenso de conversas.
   */
  function toggleConversationsMenu(): void {
    conversationsMenuOpen.value = !conversationsMenuOpen.value;
  }

  /**
   * Fecha o menu suspenso de conversas.
   */
  function closeConversationsMenu(): void {
    conversationsMenuOpen.value = false;
  }

  /**
   * Alterna entre expandir e recolher o painel inferior de chat.
   */
  function togglePanelExpanded(): void {
    panelExpanded.value = !panelExpanded.value;
  }

  /**
   * Atualiza a altura vertical do painel inferior respeitando limites confortáveis de leitura.
   */
  function setPanelHeight(heightPx: number): void {
    panelHeight.value = Math.max(150, Math.min(460, heightPx));
  }

  /**
   * Abre o seletor de agentes e consulta na máquina os agentes/modelos instalados via CLI agy.
   */
  async function openAndDiscoverAgents(): Promise<void> {
    if (agentPickerOpen.value) {
      agentPickerOpen.value = false;
      return;
    }

    agentPickerOpen.value = true;
    isDiscoveringAgents.value = true;
    try {
      availableAgents.value = await getAppGateway().discoverInstalledAgents();
    } finally {
      isDiscoveringAgents.value = false;
    }
  }

  /**
   * Seleciona um agente descoberto na máquina, salva como padrão global e registra aviso discreto no chat.
   */
  function selectAgent(agent: IAgentDescriptor): void {
    selectedAgent.value = agent;
    agentPickerOpen.value = false;
    void getAppGateway().saveAgentPreferences({ defaultAgent: agent });

    messages.value.push({
      id: `sys-${Date.now()}`,
      role: 'system',
      content: `Agente conectado: ${agent.label}`,
      timestamp: formatCurrentTime(),
    });
  }

  /**
   * Fecha o menu suspenso de seleção de agente sem alterar o agente atual.
   */
  function closeAgentPicker(): void {
    agentPickerOpen.value = false;
  }

  /**
   * Envia um pedido no chat: executa ferramentas determinísticas localmente (sem nuvem) ou pede consentimento explícito.
   */
  async function sendPrompt(
    promptText: string,
    activeTable: IExtractedTable | null,
  ): Promise<void> {
    const cleanPrompt = promptText.trim();
    if (!cleanPrompt) {
      return;
    }

    // Registra feedback implícito caso o usuário esteja corrigindo ou reclamando da resposta anterior
    const lastDecisionMsg = [...messages.value]
      .reverse()
      .find((m) => m.role === 'assistant' && m.decisionLogEntryId);
    if (activeTable && lastDecisionMsg?.decisionLogEntryId && isUserCorrectionFeedback(cleanPrompt)) {
      const feedbackEntry = buildDecisionLogEntry({
        projectId: currentProjectId.value ?? undefined,
        conversationId: activeConversationId.value,
        table: activeTable,
        userPrompt: cleanPrompt,
        agentId: selectedAgent.value?.id ?? 'local',
        sourceRoute: 'user-feedback',
        calledToolIds: [],
        outcomeStatus: 'user-corrected',
        relatedEntryId: lastDecisionMsg.decisionLogEntryId,
        feedbackNote: cleanPrompt,
        steps: [],
        finalReply: '',
        succeeded: false,
      });
      void getAppGateway().appendDecisionLog?.(feedbackEntry);
    }

    // Somente usa atalho determinístico sem nuvem quando nenhum agente de IA estiver selecionado
    const localPlan = !selectedAgent.value
      ? matchDeterministicLocalTool(cleanPrompt, activeTable)
      : null;

    // Se exigir modelo mas nenhum agente estiver selecionado, orienta escolher um agente primeiro
    if (!localPlan && !selectedAgent.value) {
      return;
    }

    // Registra a mensagem do usuário alinhada à direita e atualiza o título automático da conversa
    if (/^Conversa \d+$/.test(activeConversation.value.title)) {
      activeConversation.value.title =
        cleanPrompt.length > 36 ? `${cleanPrompt.slice(0, 36)}…` : cleanPrompt;
    }
    messages.value.push({
      id: `usr-${Date.now()}`,
      role: 'user',
      content: cleanPrompt,
      timestamp: formatCurrentTime(),
    });
    draftPrompt.value = '';

    // Expande a altura do painel para garantir leitura sem cortes verticais
    if (panelHeight.value < 236) {
      panelHeight.value = 236;
    }

    if (!activeTable) {
      messages.value.push({
        id: `ast-${Date.now()}`,
        role: 'assistant',
        content: 'Abra um projeto PDF e uma tabela antes de executar comandos de padronização ou edição.',
        timestamp: formatCurrentTime(),
      });
      return;
    }

    // Caminho 1: Execução 100% determinística local (ZERO envio de dados pessoais para a nuvem)
    if (localPlan) {
      const workspaceStore = useWorkspaceStore();
      const targetColumns = activeTable.columns.filter(
        (col) => col.semanticType === localPlan.targetType,
      );

      let totalFormatted = 0;
      let totalSkippedInvalid = 0;
      const columnNames: string[] = [];

      for (const col of targetColumns) {
        const result = workspaceStore.formatColumnDeterministically(
          col.id,
          localPlan.mode as ColumnFormatMode,
        );
        if (result) {
          totalFormatted += result.formattedRows;
          totalSkippedInvalid += result.skippedInvalidRows;
          columnNames.push(result.columnHeader);
        }
      }

      const skippedDetail =
        totalSkippedInvalid === 1
          ? ' 1 célula inválida foi mantida sem alteração para sua conferência.'
          : totalSkippedInvalid > 1
            ? ` ${totalSkippedInvalid} células inválidas foram mantidas sem alteração para sua conferência.`
            : '';

      const localSteps: IChatExecutionStep[] = [
        {
          id: `st-1-${Date.now()}`,
          label: `Intenção determinística detectada (${formatSemanticLabel(localPlan.targetType)})`,
          status: 'done',
          scope: 'local',
        },
        {
          id: `st-2-${Date.now()}`,
          label: `Ferramenta local: ${localPlan.toolName} · nenhum dado enviado à nuvem`,
          status: 'done',
          scope: 'local',
        },
        {
          id: `st-3-${Date.now()}`,
          label: 'Modo de exibição atualizado (valor interno preservado imutável) e salvo em working-state.json',
          status: 'done',
          scope: 'local',
        },
      ];
      const localReply = `Atualizei a exibição da(s) coluna(s) ${columnNames.join(', ')} para "${localPlan.mode}" (${totalFormatted} célula(s) válidas; valor interno preservado e reversível).${skippedDetail}`;

      const localLog = buildDecisionLogEntry({
        projectId: workspaceStore.activeDocumentId ?? undefined,
        conversationId: activeConversationId.value,
        table: activeTable,
        userPrompt: cleanPrompt,
        agentId: 'local-deterministic',
        sourceRoute: 'local-shortcut',
        calledToolIds: [localPlan.toolName],
        outcomeStatus: 'completed',
        steps: localSteps,
        finalReply: localReply,
        succeeded: true,
      });
      void getAppGateway().appendDecisionLog?.(localLog);

      messages.value.push({
        id: `ast-local-${Date.now()}`,
        role: 'assistant',
        timestamp: formatCurrentTime(),
        decisionLogEntryId: localLog.entryId,
        steps: localSteps,
        content: localReply,
      });
      return;
    }

    // Caminho 2: Consulta o modelo enviando apenas o esquema primeiro; só pede consentimento de dados se o modelo solicitar leitura de linhas
    const workspaceStore = useWorkspaceStore();
    const projectId = workspaceStore.activeDocumentId ?? undefined;
    let cloudDataApproved = Boolean(activeConversation.value.cloudApproved);

    if (!cloudDataApproved) {
      try {
        const snapshot = await getAppGateway().listPermissions(projectId);
        if (
          snapshot.projectKeys.includes('cloud:table_data') ||
          snapshot.machineKeys.includes('cloud:table_data')
        ) {
          cloudDataApproved = true;
        }
      } catch {
        // Segue exigindo confirmação sob demanda caso o modelo tente ler células
      }
    }

    await executeCloudAgentCommand(selectedAgent.value!, cleanPrompt, activeTable, {
      projectId,
      cloudDataApproved,
    });
  }

  /**
   * Exibe o cartão interativo de consentimento para leitura de linhas com as 4 opções de escopo.
   */
  function pushCloudConsentCard(
    agent: IAgentDescriptor,
    activeTable: IExtractedTable,
    originalPrompt: string,
    continuation?: IAgentToolContinuation,
    steps?: IChatExecutionStep[],
  ): void {
    const sensitiveColumns = activeTable.columns
      .filter((col) => col.semanticType !== 'generic')
      .map((col) => `${col.header} (${formatSemanticLabel(col.semanticType)})`);

    if (panelHeight.value < 272) {
      panelHeight.value = 272;
    }

    const requestId = `consent-${Date.now()}`;
    pendingCloudContinuations.set(requestId, {
      agent,
      activeTable,
      continuation,
    });

    messages.value.push({
      id: `ast-consent-${Date.now()}`,
      role: 'assistant',
      timestamp: formatCurrentTime(),
      steps:
        steps && steps.length > 0
          ? steps
          : [
              {
                id: `st-gate-${Date.now()}`,
                label: 'Modelo solicitou leitura de células — aguardando autorização',
                status: 'blocked',
                scope: 'cloud',
              },
            ],
      content:
        'Para concluir este pedido, o modelo solicitou leitura dos valores das células desta tabela. Como deseja autorizar o envio?',
      consentRequest: {
        requestId,
        originalPrompt,
        agentLabel: agent.label,
        tableName: activeTable.name,
        sensitiveColumns:
          sensitiveColumns.length > 0 ? sensitiveColumns : ['Valores das células da tabela'],
        rowCount: activeTable.rows.length,
        status: 'pending',
      },
    });
  }

  /**
   * Executa o loop do agente mantendo uma mensagem viva na tela que recebe etapas em tempo real (streaming).
   */
  async function executeCloudAgentCommand(
    agent: IAgentDescriptor,
    prompt: string,
    activeTable: IExtractedTable,
    options?: {
      projectId?: string;
      cloudDataApproved?: boolean;
      continuation?: IAgentToolContinuation;
      initialSteps?: IChatExecutionStep[];
    },
  ): Promise<void> {
    isSending.value = true;
    const streamingMsgId = `ast-cloud-${Date.now()}`;
    const streamingMessage: IChatMessage = {
      id: streamingMsgId,
      role: 'assistant',
      timestamp: formatCurrentTime(),
      steps: [...(options?.initialSteps ?? [])],
      content: '',
    };
    messages.value.push(streamingMessage);

    const gateway = getAppGateway();
    // Inscreve no canal de etapas em tempo real para animar a chegada progressiva dos passos
    const unsubscribe = gateway.onAgentStepEvent?.((incomingStep) => {
      const targetMsg = messages.value.find((m) => m.id === streamingMsgId);
      if (!targetMsg) {
        return;
      }
      const nextSteps = [...(targetMsg.steps ?? [])];
      const existingIndex = nextSteps.findIndex((s) => s.id === incomingStep.id);
      if (existingIndex >= 0) {
        nextSteps.splice(existingIndex, 1, incomingStep);
      } else {
        nextSteps.push(incomingStep);
      }
      targetMsg.steps = nextSteps;
    });

    try {
      const response = await gateway.runAgentTableCommand(agent, prompt, activeTable, {
        projectId: options?.projectId,
        cloudDataApproved: options?.cloudDataApproved,
        continuation: options?.continuation,
      });
      handleAgentLoopResponse(agent, activeTable, response, streamingMsgId, prompt);
    } catch (error) {
      const targetMsg = messages.value.find((m) => m.id === streamingMsgId);
      if (targetMsg) {
        targetMsg.content =
          error instanceof Error
            ? `Erro ao executar comando no agente: ${error.message}`
            : 'Erro inesperado ao executar comando no agente.';
      }
    } finally {
      unsubscribe?.();
      isSending.value = false;
    }
  }

  /**
   * Processa a resposta do loop de ferramentas: abre cartão de permissão/consentimento quando pausado,
   * sincroniza a tabela atualizada na UI e exibe a resposta final limpa.
   */
  function handleAgentLoopResponse(
    agent: IAgentDescriptor,
    activeTable: IExtractedTable,
    response: IAgentTableCommandResponse,
    targetMessageId?: string,
    originalPrompt?: string,
  ): void {
    // Quando o modelo solicita leitura de dados sem consentimento prévio, pausa e exibe as 4 opções de envio
    if (response.cloudConsentRequired) {
      if (targetMessageId) {
        const idx = messages.value.findIndex((m) => m.id === targetMessageId && !m.content);
        if (idx >= 0) {
          messages.value.splice(idx, 1);
        }
      }
      pushCloudConsentCard(
        agent,
        activeTable,
        response.continuation?.originalPrompt ?? originalPrompt ?? '',
        response.continuation,
        response.steps,
      );
      return;
    }

    // Quando uma ferramenta exige aprovação crua, guarda o estado de continuação e exibe o cartão
    if (response.permissionRequest) {
      if (targetMessageId) {
        const idx = messages.value.findIndex((m) => m.id === targetMessageId && !m.content);
        if (idx >= 0) {
          messages.value.splice(idx, 1);
        }
      }
      if (response.continuation) {
        pendingContinuations.set(response.permissionRequest.requestId, {
          agent,
          activeTable,
          continuation: response.continuation,
        });
      }
      pushToolPermissionPrompt(response.permissionRequest);
      return;
    }

    const workspaceStore = useWorkspaceStore();
    // Aplica imediatamente na UI qualquer alteração já gravada pelas ferramentas locais (ex.: table.update_cells)
    if (response.updatedTable) {
      workspaceStore.applyBackendTableUpdate(response.updatedTable);
    }

    // Garante que eventual envelope JSON bruto ({"type":"final",...}) seja desembrulhado antes de renderizar
    const referenceTable = response.updatedTable ?? activeTable;
    let displayReply = response.reply;
    let resolvedPatch = response.patch;

    if (displayReply.trim().startsWith('{') || /```(?:json)?[\s\S]*"type"\s*:\s*"final"/i.test(displayReply)) {
      const unwrapped = parseAgentTurnOutput(displayReply, referenceTable);
      if (unwrapped.kind === 'final') {
        displayReply = unwrapped.reply;
        resolvedPatch = resolvedPatch ?? unwrapped.patch;
      }
    }

    // Marca o patch como já aplicado quando todas as células sugeridas já constam na tabela atualizada
    if (resolvedPatch && response.updatedTable) {
      const allAlreadyApplied = resolvedPatch.updatedCells.every((cell) => {
        const row = response.updatedTable!.rows.find((r) => r.id === cell.rowId);
        return row?.cells[cell.columnId] === cell.nextValue;
      });
      if (allAlreadyApplied) {
        resolvedPatch = { ...resolvedPatch, applied: true };
      }
    }

    const fallbackSteps = [
      {
        id: `st-c1-${Date.now()}`,
        label: `Executado via ${agent.label} (--dangerously-skip-permissions)`,
        status: 'done' as const,
        scope: 'cloud' as const,
      },
      {
        id: `st-c2-${Date.now()}`,
        label: resolvedPatch
          ? `Patch gerado com ${resolvedPatch.updatedCells.length} sugestão(ões) de correção`
          : 'Análise concluída sem alterações pendentes',
        status: 'done' as const,
        scope: 'cloud' as const,
      },
    ];

    const finalSteps = response.steps && response.steps.length > 0 ? response.steps : fallbackSteps;
    const existingMsg = targetMessageId
      ? messages.value.find((m) => m.id === targetMessageId)
      : undefined;

    if (existingMsg) {
      const preAuthSteps = (existingMsg.steps ?? []).filter((s) => s.id.startsWith('st-preauth-'));
      existingMsg.steps = [...preAuthSteps, ...finalSteps];
      existingMsg.content = displayReply;
      existingMsg.patch = resolvedPatch;
      existingMsg.decisionLogEntryId = response.decisionLogEntryId;
      return;
    }

    messages.value.push({
      id: `ast-cloud-${Date.now()}`,
      role: 'assistant',
      timestamp: formatCurrentTime(),
      decisionLogEntryId: response.decisionLogEntryId,
      steps: finalSteps,
      content: displayReply,
      patch: resolvedPatch,
    });
  }

  /**
   * Processa a escolha do usuário no cartão de consentimento à nuvem (uma vez, chat, projeto ou negar).
   */
  async function resolveCloudConsent(
    requestId: string,
    decision: 'once' | 'chat' | 'project' | 'deny',
    activeTable: IExtractedTable | null,
  ): Promise<void> {
    if (decision === 'deny') {
      cancelCloudConsent(requestId);
      return;
    }

    const consentMsg = messages.value.find((msg) => msg.consentRequest?.requestId === requestId);
    if (!consentMsg?.consentRequest || !selectedAgent.value || !activeTable) {
      return;
    }

    const workspaceStore = useWorkspaceStore();
    const projectId = workspaceStore.activeDocumentId ?? undefined;

    if (decision === 'chat') {
      activeConversation.value.cloudApproved = true;
      persistConversations();
    } else if (decision === 'project') {
      await getAppGateway().grantPermissions(['cloud:table_data'], 'project', projectId);
    }

    const scopeText =
      decision === 'once'
        ? 'só uma vez'
        : decision === 'chat'
          ? 'sempre neste chat'
          : 'sempre neste projeto';

    consentMsg.consentRequest.status = decision;
    if (consentMsg.steps) {
      consentMsg.steps = consentMsg.steps.map((step) =>
        step.status === 'blocked'
          ? { ...step, status: 'done', label: `Envio à nuvem autorizado (${scopeText})` }
          : step,
      );
    }

    const pending = pendingCloudContinuations.get(requestId);
    pendingCloudContinuations.delete(requestId);

    await executeCloudAgentCommand(
      pending?.agent ?? selectedAgent.value,
      consentMsg.consentRequest.originalPrompt,
      pending?.activeTable ?? activeTable,
      {
        projectId,
        cloudDataApproved: true,
        continuation: pending?.continuation,
      },
    );
  }

  /**
   * Autoriza o envio à nuvem uma única vez para compatibilidade com chamadas legadas.
   */
  async function approveCloudConsent(
    requestId: string,
    activeTable: IExtractedTable | null,
  ): Promise<void> {
    const consentMsg = messages.value.find((msg) => msg.consentRequest?.requestId === requestId);
    await resolveCloudConsent(requestId, 'once', activeTable);
    if (consentMsg?.consentRequest && consentMsg.consentRequest.status === 'once') {
      consentMsg.consentRequest.status = 'approved';
    }
  }

  /**
   * Cancela uma solicitação de envio à nuvem garantindo que nenhum dado saia da máquina.
   */
  function cancelCloudConsent(requestId: string): void {
    const consentMsg = messages.value.find((msg) => msg.consentRequest?.requestId === requestId);
    if (!consentMsg?.consentRequest) {
      return;
    }

    consentMsg.consentRequest.status = 'canceled';
    if (consentMsg.steps) {
      consentMsg.steps = consentMsg.steps.map((step) =>
        step.status === 'blocked'
          ? { ...step, status: 'canceled', label: 'Envio à nuvem cancelado — nenhum dado saiu da máquina' }
          : step,
      );
    }
    consentMsg.content = 'Pedido cancelado pelo usuário. Nenhum dado sensível foi enviado ao modelo.';
    const workspaceStore = useWorkspaceStore();
    if (workspaceStore.activeTable) {
      void getAppGateway().appendDecisionLog?.(
        buildDecisionLogEntry({
          projectId: currentProjectId.value ?? undefined,
          conversationId: activeConversationId.value,
          table: workspaceStore.activeTable,
          userPrompt: consentMsg.consentRequest.originalPrompt,
          agentId: selectedAgent.value?.id ?? 'unknown',
          sourceRoute: 'user-feedback',
          calledToolIds: [],
          outcomeStatus: 'user-rejected',
          relatedEntryId: consentMsg.decisionLogEntryId,
          feedbackNote: 'Usuário negou envio de dados à nuvem.',
          steps: consentMsg.steps ?? [],
          finalReply: consentMsg.content,
          succeeded: false,
        }),
      );
    }
  }

  /**
   * Registra no chat um cartão interativo de aprovação crua (uma vez / projeto / máquina / negar).
   */
  function pushToolPermissionPrompt(promptState: Omit<IToolPermissionPromptState, 'status'>): void {
    // Expande a altura do painel para garantir que os quatro botões de permissão fiquem visíveis sem corte
    if (panelHeight.value < 276) {
      panelHeight.value = 276;
    }

    messages.value.push({
      id: `ast-perm-${Date.now()}`,
      role: 'assistant',
      timestamp: formatCurrentTime(),
      steps: [
        {
          id: `st-perm-${Date.now()}`,
          label: `Permissão crua necessária: ${promptState.permissionKeys.join(', ')}`,
          status: 'blocked',
          scope: 'local',
        },
      ],
      content: `A ferramenta "${promptState.toolTitle}" requer sua aprovação para a chave crua (${promptState.permissionKeys.join(', ')}).`,
      permissionPrompt: {
        ...promptState,
        status: 'pending',
      },
    });
  }

  /**
   * Processa a escolha do usuário no cartão de permissão crua e persiste quando for escopo projeto ou máquina.
   */
  async function resolveToolPermission(
    requestId: string,
    decision: PermissionDecision,
  ): Promise<void> {
    const targetMsg = messages.value.find(
      (msg) => msg.permissionPrompt?.requestId === requestId,
    );
    if (!targetMsg?.permissionPrompt) {
      return;
    }

    // Caso o usuário negue, encerra a etapa como cancelada sem conceder nenhuma chave
    if (decision === 'deny') {
      pendingContinuations.delete(requestId);
      targetMsg.permissionPrompt.status = 'denied';
      if (targetMsg.steps) {
        targetMsg.steps = targetMsg.steps.map((step) =>
          step.status === 'blocked'
            ? { ...step, status: 'canceled', label: 'Ação negada pelo usuário' }
            : step,
        );
      }
      targetMsg.content = `Permissão negada para ${targetMsg.permissionPrompt.permissionKeys.join(', ')}.`;
      return;
    }

    // Persiste a aprovação no escopo escolhido (uma vez, projeto ou máquina)
    await getAppGateway().grantPermissions(
      targetMsg.permissionPrompt.permissionKeys,
      decision,
      targetMsg.permissionPrompt.projectId,
    );
    targetMsg.permissionPrompt.status = decision;

    const scopeLabel =
      decision === 'once'
        ? 'uma vez'
        : decision === 'project'
          ? 'neste projeto'
          : 'na máquina';

    if (targetMsg.steps) {
      targetMsg.steps = targetMsg.steps.map((step) =>
        step.status === 'blocked'
          ? { ...step, status: 'done', label: `Autorizado (${scopeLabel}): ${targetMsg.permissionPrompt!.permissionKeys.join(', ')}` }
          : step,
      );
    }
    targetMsg.content = `Permissão concedida (${scopeLabel}) para ${targetMsg.permissionPrompt.permissionKeys.join(', ')}.`;

    // Retoma automaticamente o loop do agente quando houver uma continuação pendente vinculada ao pedido
    const pending = pendingContinuations.get(requestId);
    if (pending) {
      pendingContinuations.delete(requestId);
      isSending.value = true;
      try {
        const nextResponse = await getAppGateway().runAgentTableCommand(
          pending.agent,
          pending.continuation.originalPrompt,
          pending.activeTable,
          {
            projectId: pending.continuation.projectId,
            continuation: pending.continuation,
          },
        );
        handleAgentLoopResponse(pending.agent, pending.activeTable, nextResponse);
      } finally {
        isSending.value = false;
      }
    }
  }

  /**
   * Marca um patch do agente como aplicado após o usuário confirmar a atualização na tabela.
   */
  function markPatchApplied(patchId: string): void {
    const targetMessage = messages.value.find((msg) => msg.patch?.patchId === patchId);
    if (targetMessage?.patch) {
      targetMessage.patch.applied = true;
      const workspaceStore = useWorkspaceStore();
      if (workspaceStore.activeTable && targetMessage.decisionLogEntryId) {
        void getAppGateway().appendDecisionLog?.(
          buildDecisionLogEntry({
            projectId: currentProjectId.value ?? undefined,
            conversationId: activeConversationId.value,
            table: workspaceStore.activeTable,
            userPrompt: targetMessage.patch.summary,
            agentId: selectedAgent.value?.id ?? 'unknown',
            sourceRoute: 'user-feedback',
            calledToolIds: [],
            outcomeStatus: 'user-confirmed',
            relatedEntryId: targetMessage.decisionLogEntryId,
            feedbackNote: 'Usuário aplicou o patch sugerido na tabela.',
            steps: [],
            finalReply: targetMessage.content,
            succeeded: true,
          }),
        );
      }
    }
  }

  /**
   * Limpa o histórico de mensagens da conversa ativa mantendo o agente atualmente selecionado.
   */
  function clearConversation(): void {
    activeConversation.value.messages = [];
    persistConversations();
  }

  return {
    panelExpanded,
    panelHeight,
    selectedAgent,
    availableAgents,
    agentPickerOpen,
    isDiscoveringAgents,
    isSending,
    draftPrompt,
    conversations,
    activeConversationId,
    activeConversation,
    conversationsMenuOpen,
    messages,
    togglePanelExpanded,
    setPanelHeight,
    initializeAgentPreferences,
    loadConversationsForProject,
    createNewConversation,
    selectConversation,
    deleteConversation,
    toggleConversationsMenu,
    closeConversationsMenu,
    openAndDiscoverAgents,
    selectAgent,
    closeAgentPicker,
    sendPrompt,
    resolveCloudConsent,
    approveCloudConsent,
    cancelCloudConsent,
    pushToolPermissionPrompt,
    resolveToolPermission,
    markPatchApplied,
    clearConversation,
  };
});

/**
 * Cria uma nova sessão de conversa vazia com identificador único e rótulo sequencial.
 */
function createEmptyConversation(projectId: string, index: number): IChatConversation {
  const now = new Date().toISOString();
  return {
    id: `conv-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    title: `Conversa ${index}`,
    projectId,
    createdAt: now,
    updatedAt: now,
    messages: [],
  };
}

/**
 * Formata o horário atual no padrão HH:mm para exibição nos itens do chat.
 */
function formatCurrentTime(): string {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}
