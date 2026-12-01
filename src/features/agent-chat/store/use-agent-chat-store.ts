import { defineStore } from 'pinia';
import { ref } from 'vue';
import type { IExtractedTable } from '../../pdf-extraction/domain/extracted-table.interface';
import type {
  IAgentDescriptor,
  IChatMessage,
} from '../domain/agent-chat.interface';
import { getAppGateway } from '../../../shared/adapters/app-gateway.registry';

/**
 * Gerencia o painel inferior de chat conectado ao Antigravity CLI (agy --dangerously-skip-permissions).
 */
export const useAgentChatStore = defineStore('agent-chat', () => {
  // Painel visível na parte inferior; nenhum agente selecionado na inicialização (regra explícita)
  const panelExpanded = ref<boolean>(true);
  const panelHeight = ref<number>(176);
  const selectedAgent = ref<IAgentDescriptor | null>(null);
  const availableAgents = ref<IAgentDescriptor[]>([]);
  const agentPickerOpen = ref<boolean>(false);
  const isDiscoveringAgents = ref<boolean>(false);
  const isSending = ref<boolean>(false);
  const draftPrompt = ref<string>('');
  const messages = ref<IChatMessage[]>([]);

  /**
   * Alterna entre expandir e recolher o painel inferior de chat.
   */
  function togglePanelExpanded(): void {
    // Inverte a visibilidade expandida do painel inferior
    panelExpanded.value = !panelExpanded.value;
  }

  /**
   * Atualiza a altura vertical do painel inferior respeitando limites confortáveis de leitura.
   */
  function setPanelHeight(heightPx: number): void {
    // Restringe a altura entre 150px e 440px para preservar o espaço da grade
    panelHeight.value = Math.max(150, Math.min(440, heightPx));
  }

  /**
   * Abre o seletor de agentes e consulta na máquina os agentes/modelos instalados via CLI agy.
   */
  async function openAndDiscoverAgents(): Promise<void> {
    // Alterna fechamento caso o seletor já esteja aberto
    if (agentPickerOpen.value) {
      agentPickerOpen.value = false;
      return;
    }

    // Abre o popover e inicia descoberta sob demanda dos agentes locais
    agentPickerOpen.value = true;
    isDiscoveringAgents.value = true;
    try {
      availableAgents.value = await getAppGateway().discoverInstalledAgents();
    } finally {
      isDiscoveringAgents.value = false;
    }
  }

  /**
   * Seleciona um agente descoberto na máquina e registra a seleção no histórico do painel.
   */
  function selectAgent(agent: IAgentDescriptor): void {
    // Define o agente ativo e fecha o seletor
    selectedAgent.value = agent;
    agentPickerOpen.value = false;

    // Adiciona mensagem de sistema informando a ativação da sessão com a CLI agy
    messages.value.push({
      id: `sys-${Date.now()}`,
      role: 'system',
      content: `Agente ativo: ${agent.label} (${agent.description}).`,
      timestamp: formatCurrentTime(),
    });
  }

  /**
   * Fecha o menu suspenso de seleção de agente sem alterar o agente atual.
   */
  function closeAgentPicker(): void {
    // Oculta o popover de agentes
    agentPickerOpen.value = false;
  }

  /**
   * Envia uma instrução ao agente selecionado para propor ou executar alterações na tabela ativa.
   */
  async function sendPrompt(
    promptText: string,
    activeTable: IExtractedTable | null,
  ): Promise<void> {
    // Valida existência de agente selecionado e texto não vazio
    const cleanPrompt = promptText.trim();
    if (!selectedAgent.value || !cleanPrompt) {
      return;
    }

    // Registra a mensagem do usuário imediatamente no histórico
    messages.value.push({
      id: `usr-${Date.now()}`,
      role: 'user',
      content: cleanPrompt,
      timestamp: formatCurrentTime(),
    });
    draftPrompt.value = '';

    // Caso nenhuma tabela esteja aberta, responde orientando abrir um PDF primeiro
    if (!activeTable) {
      messages.value.push({
        id: `ast-${Date.now()}`,
        role: 'assistant',
        content: 'Arraste ou abra uma tabela de PDF primeiro para que eu possa editar as colunas e linhas solicitadas.',
        timestamp: formatCurrentTime(),
      });
      return;
    }

    // Expande ligeiramente a altura padrão quando há resposta com patch para evitar corte vertical
    if (panelHeight.value < 216) {
      panelHeight.value = 216;
    }

    // Executa o comando via porta IAppGatewayPort usando agy --dangerously-skip-permissions
    isSending.value = true;
    try {
      const response = await getAppGateway().runAgentTableCommand(
        selectedAgent.value,
        cleanPrompt,
        activeTable,
      );
      messages.value.push({
        id: `ast-${Date.now()}`,
        role: 'assistant',
        content: response.reply,
        timestamp: formatCurrentTime(),
        patch: response.patch,
      });
    } finally {
      isSending.value = false;
    }
  }

  /**
   * Marca um patch do agente como aplicado após o usuário confirmar a atualização na tabela.
   */
  function markPatchApplied(patchId: string): void {
    // Procura a mensagem correspondente ao patch e sinaliza que já foi aplicado
    const targetMessage = messages.value.find((msg) => msg.patch?.patchId === patchId);
    if (targetMessage?.patch) {
      targetMessage.patch.applied = true;
    }
  }

  /**
   * Limpa o histórico de mensagens mantendo o agente atualmente selecionado.
   */
  function clearConversation(): void {
    // Reinicia a lista de mensagens do painel inferior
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
    markPatchApplied,
    clearConversation,
  };
});

/**
 * Formata o horário atual no padrão HH:mm para exibição nos itens do chat.
 */
function formatCurrentTime(): string {
  // Captura hora e minuto locais com dois dígitos
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}
