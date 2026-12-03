import { defineStore } from 'pinia';
import { ref } from 'vue';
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
  IChatMessage,
  IToolPermissionPromptState,
} from '../domain/agent-chat.interface';
import { getAppGateway } from '../../../shared/adapters/app-gateway.registry';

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
  const messages = ref<IChatMessage[]>([]);
  const pendingContinuations = new Map<
    string,
    {
      agent: IAgentDescriptor;
      activeTable: IExtractedTable;
      continuation: IAgentToolContinuation;
    }
  >();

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
   * Seleciona um agente descoberto na máquina e registra um aviso discreto de sistema no chat.
   */
  function selectAgent(agent: IAgentDescriptor): void {
    selectedAgent.value = agent;
    agentPickerOpen.value = false;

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

    // Verifica se o pedido pode ser atendido por ferramenta determinística local (dispensa envio de dados à nuvem)
    const localPlan = matchDeterministicLocalTool(cleanPrompt, activeTable);

    // Se exigir nuvem mas nenhum agente estiver selecionado, orienta escolher um agente primeiro
    if (!localPlan && !selectedAgent.value) {
      return;
    }

    // Registra a mensagem do usuário alinhada à direita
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

      messages.value.push({
        id: `ast-local-${Date.now()}`,
        role: 'assistant',
        timestamp: formatCurrentTime(),
        steps: [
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
        ],
        content: `Atualizei a exibição da(s) coluna(s) ${columnNames.join(', ')} para "${localPlan.mode}" (${totalFormatted} célula(s) válidas; valor interno preservado e reversível).${skippedDetail}`,
      });
      return;
    }

    // Caminho 2: Ação não determinística — exige consentimento explícito antes de enviar dados sensíveis à nuvem
    const sensitiveColumns = activeTable.columns
      .filter((col) => col.semanticType !== 'generic')
      .map((col) => `${col.header} (${formatSemanticLabel(col.semanticType)})`);

    // Expande a altura do painel para garantir visibilidade completa do cartão de consentimento sem corte
    if (panelHeight.value < 272) {
      panelHeight.value = 272;
    }

    const requestId = `consent-${Date.now()}`;
    messages.value.push({
      id: `ast-consent-${Date.now()}`,
      role: 'assistant',
      timestamp: formatCurrentTime(),
      steps: [
        {
          id: `st-check-${Date.now()}`,
          label: 'Pedido não coberto por ferramenta determinística local',
          status: 'done',
          scope: 'local',
        },
        {
          id: `st-gate-${Date.now()}`,
          label: 'Aguardando confirmação explícita antes de enviar células à nuvem do modelo',
          status: 'blocked',
          scope: 'cloud',
        },
      ],
      content:
        'Para analisar e corrigir valores corrompidos, será necessário enviar dados desta tabela para o modelo em nuvem. Deseja autorizar o envio?',
      consentRequest: {
        requestId,
        originalPrompt: cleanPrompt,
        agentLabel: selectedAgent.value!.label,
        tableName: activeTable.name,
        sensitiveColumns: sensitiveColumns.length > 0 ? sensitiveColumns : ['Dados textuais da tabela'],
        rowCount: activeTable.rows.length,
        status: 'pending',
      },
    });
  }

  /**
   * Processa a resposta do loop de ferramentas: abre cartão de permissão quando pausado ou exibe a resposta final.
   */
  function handleAgentLoopResponse(
    agent: IAgentDescriptor,
    activeTable: IExtractedTable,
    response: IAgentTableCommandResponse,
  ): void {
    // Quando uma ferramenta exige aprovação crua, guarda o estado de continuação e exibe o cartão
    if (response.permissionRequest) {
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

    const fallbackSteps = [
      {
        id: `st-c1-${Date.now()}`,
        label: `Executado via ${agent.label} (--dangerously-skip-permissions)`,
        status: 'done' as const,
        scope: 'cloud' as const,
      },
      {
        id: `st-c2-${Date.now()}`,
        label: response.patch
          ? `Patch gerado com ${response.patch.updatedCells.length} sugestão(ões) de correção`
          : 'Análise concluída sem alterações pendentes',
        status: 'done' as const,
        scope: 'cloud' as const,
      },
    ];

    messages.value.push({
      id: `ast-cloud-${Date.now()}`,
      role: 'assistant',
      timestamp: formatCurrentTime(),
      steps: response.steps && response.steps.length > 0 ? response.steps : fallbackSteps,
      content: response.reply,
      patch: response.patch,
    });
  }

  /**
   * Autoriza o envio à nuvem para uma solicitação pendente e executa o comando no agente selecionado.
   */
  async function approveCloudConsent(
    requestId: string,
    activeTable: IExtractedTable | null,
  ): Promise<void> {
    const consentMsg = messages.value.find((msg) => msg.consentRequest?.requestId === requestId);
    if (!consentMsg?.consentRequest || !selectedAgent.value || !activeTable) {
      return;
    }

    // Marca a autorização na mensagem original e atualiza o status da etapa de gate
    consentMsg.consentRequest.status = 'approved';
    if (consentMsg.steps) {
      consentMsg.steps = consentMsg.steps.map((step) =>
        step.status === 'blocked' ? { ...step, status: 'done', label: 'Envio à nuvem autorizado pelo usuário' } : step,
      );
    }

    const workspaceStore = useWorkspaceStore();
    isSending.value = true;
    try {
      const response = await getAppGateway().runAgentTableCommand(
        selectedAgent.value,
        consentMsg.consentRequest.originalPrompt,
        activeTable,
        { projectId: workspaceStore.activeDocumentId ?? undefined },
      );
      handleAgentLoopResponse(selectedAgent.value, activeTable, response);
    } finally {
      isSending.value = false;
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
    }
  }

  /**
   * Limpa o histórico de mensagens mantendo o agente atualmente selecionado.
   */
  function clearConversation(): void {
    messages.value = [];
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
    messages,
    togglePanelExpanded,
    setPanelHeight,
    openAndDiscoverAgents,
    selectAgent,
    closeAgentPicker,
    sendPrompt,
    approveCloudConsent,
    cancelCloudConsent,
    pushToolPermissionPrompt,
    resolveToolPermission,
    markPatchApplied,
    clearConversation,
  };
});

/**
 * Formata o horário atual no padrão HH:mm para exibição nos itens do chat.
 */
function formatCurrentTime(): string {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}
