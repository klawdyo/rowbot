import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import { useAgentChatStore } from '../../agent-chat/store/use-agent-chat-store';
import { useExportStore } from '../../xls-export/store/use-export-store';
import { PreviewAppGatewayAdapter } from '../../../shared/adapters/preview-app-gateway.adapter';
import { setAppGateway } from '../../../shared/adapters/app-gateway.registry';
import { useWorkspaceStore } from '../store/use-workspace-store';

describe('Extract Pinia Stores (Hexagonal Gateway)', () => {
  beforeEach(() => {
    // Isola Pinia e injeta uma instância limpa do adaptador de prévia antes de cada teste
    setActivePinia(createPinia());
    setAppGateway(new PreviewAppGatewayAdapter());
  });

  it('loads cached documents, merges compatible tables and revalidates inline edits with validation-br', async () => {
    // Carrega os documentos recentes e abre o relatório multi-página de demonstração
    const workspaceStore = useWorkspaceStore();
    await workspaceStore.loadRecentEntries();
    expect(workspaceStore.recentEntries.length).toBeGreaterThanOrEqual(2);

    await workspaceStore.openCachedDocument('cache-servidores-2026');
    expect(workspaceStore.activeDocument?.tables).toHaveLength(3);
    expect(workspaceStore.pendingMergeGroups).toHaveLength(1);

    // Unifica as duas tabelas compatíveis e verifica a consolidação das linhas
    workspaceStore.mergeCompatibleTables('merge-group-1');
    expect(workspaceStore.activeDocument?.tables).toHaveLength(2);
    expect(workspaceStore.activeTable?.rows).toHaveLength(8);

    // Corrige um e-mail inválido inline e valida a redução imediata das inconsistências
    const issuesBefore = workspaceStore.activeTable?.issues.length ?? 0;
    workspaceStore.updateCellValue('row-4', 'col-email', 'diego.ferreira@ifrn.edu.br');
    expect(workspaceStore.activeTable?.issues.length).toBe(issuesBefore - 1);
  });

  it('reorders and toggles columns in export store with optional header', async () => {
    // Abre um documento e inicializa o drawer de exportação para sua tabela ativa
    const workspaceStore = useWorkspaceStore();
    await workspaceStore.openCachedDocument('cache-servidores-2026');
    const exportStore = useExportStore();
    exportStore.openDrawerForTable(workspaceStore.activeTable!);

    // Verifica ordem inicial, move a primeira coluna para baixo e alterna cabeçalho
    const firstColumnId = exportStore.columns[0].columnId;
    exportStore.moveColumnByOffset(0, 1);
    expect(exportStore.columns[1].columnId).toBe(firstColumnId);

    exportStore.includeHeader = false;
    exportStore.applyColumnPreset('semantic-only');
    expect(exportStore.selectedColumns.map((col) => col.semanticType)).toEqual([
      'cpf',
      'email',
      'phone',
    ]);
  });

  it('starts with no selected agent and discovers local agy agents on demand', async () => {
    // Confirma regra pétrea: nenhum agente pré-selecionado na inicialização
    const chatStore = useAgentChatStore();
    expect(chatStore.selectedAgent).toBeNull();

    // Dispara descoberta sob demanda e seleciona o primeiro agente encontrado
    await chatStore.openAndDiscoverAgents();
    expect(chatStore.availableAgents.length).toBeGreaterThan(0);

    chatStore.selectAgent(chatStore.availableAgents[0]);
    expect(chatStore.selectedAgent?.cliFlags).toContain('--dangerously-skip-permissions');
  });
});
