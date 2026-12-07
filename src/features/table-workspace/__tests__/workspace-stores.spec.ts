import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useAgentChatStore } from '../../agent-chat/store/use-agent-chat-store';
import { useExportStore } from '../../xls-export/store/use-export-store';
import { PreviewAppGatewayAdapter } from '../../../shared/adapters/preview-app-gateway.adapter';
import { setAppGateway } from '../../../shared/adapters/app-gateway.registry';
import { useWorkspaceStore } from '../store/use-workspace-store';

describe('Extract Pinia Stores (2-Level Tabs, Persistence, Local Tools & Cloud Consent)', () => {
  beforeEach(() => {
    // Isola Pinia e injeta uma instância limpa do adaptador de prévia antes de cada teste
    setActivePinia(createPinia());
    setAppGateway(new PreviewAppGatewayAdapter());
  });

  it('opens multiple projects in Title Bar, closes individual table tabs and returns to Welcome when all projects close', async () => {
    const workspaceStore = useWorkspaceStore();
    await workspaceStore.loadRecentEntries();

    // Abre 2 projetos simultaneamente na Title Bar
    await workspaceStore.openProject('cache-servidores-2026');
    await workspaceStore.openProject('cache-fornecedores-q4');
    expect(workspaceStore.openDocuments).toHaveLength(2);
    expect(workspaceStore.activeDocumentId).toBe('cache-fornecedores-q4');

    // Volta para o primeiro projeto e fecha uma aba individual de tabela
    workspaceStore.activateProjectTab('cache-servidores-2026');
    expect(workspaceStore.openTablesForActiveDoc).toHaveLength(3);
    workspaceStore.closeTableTab(workspaceStore.openTablesForActiveDoc[0].id);
    expect(workspaceStore.openTablesForActiveDoc).toHaveLength(2);

    // Fecha os 2 projetos e confirma retorno automático à tela inicial (Welcome)
    workspaceStore.closeProjectTab('cache-servidores-2026');
    expect(workspaceStore.activeDocumentId).toBe('cache-fornecedores-q4');
    workspaceStore.closeProjectTab('cache-fornecedores-q4');
    expect(workspaceStore.openDocuments).toHaveLength(0);
    expect(workspaceStore.activeView).toBe('welcome');
  });

  it('persists inline cell edits across closing and reopening the same project', async () => {
    const workspaceStore = useWorkspaceStore();
    await workspaceStore.openProject('cache-servidores-2026');

    // Corrige um e-mail inválido inline e valida persistência ao fechar e reabrir o projeto
    const issuesBefore = workspaceStore.activeTable?.issues.length ?? 0;
    workspaceStore.updateCellValue('row-4', 'col-email', 'diego.ferreira@ifrn.edu.br');
    expect(workspaceStore.activeTable?.issues.length).toBe(issuesBefore - 1);

    workspaceStore.closeProjectTab('cache-servidores-2026');
    await workspaceStore.openProject('cache-servidores-2026');
    const reopenedRow = workspaceStore.activeTable?.rows.find((r) => r.id === 'row-4');
    expect(reopenedRow?.cells['col-email']).toBe('diego.ferreira@ifrn.edu.br');
  });

  it('reorders and toggles columns in export store with optional header', async () => {
    const workspaceStore = useWorkspaceStore();
    await workspaceStore.openProject('cache-servidores-2026');
    const exportStore = useExportStore();
    exportStore.openDrawerForTable(workspaceStore.activeTable!);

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

  it('runs deterministic CPF formatting locally without cloud and requires explicit consent for corrupted-value fixes', async () => {
    const workspaceStore = useWorkspaceStore();
    await workspaceStore.openProject('cache-servidores-2026');
    const chatStore = useAgentChatStore();

    // Nenhum agente selecionado inicialmente; ainda assim ferramenta determinística local executa sem nuvem e sem mutar valor interno
    expect(chatStore.selectedAgent).toBeNull();
    const originalCpf = workspaceStore.activeTable?.rows[0].cells['col-cpf'];
    await chatStore.sendPrompt('Ofuscar CPFs no padrão LGPD', workspaceStore.activeTable);
    expect(workspaceStore.activeTable?.rows[0].cells['col-cpf']).toBe(originalCpf);
    expect(
      workspaceStore.activeTable?.columns.find((col) => col.id === 'col-cpf')?.displayFormat,
    ).toBe('redact');
    // Validação continua intacta (apenas 1 CPF realmente inválido na tabela de exemplo)
    expect(
      workspaceStore.activeTable?.issues.filter((item) => item.columnId === 'col-cpf'),
    ).toHaveLength(1);
    expect(chatStore.messages.at(-1)?.steps?.every((s) => s.scope === 'local')).toBe(true);

    // Seleciona um agente e pede correção de valores corrompidos -> deve exigir consentimento explícito
    await chatStore.openAndDiscoverAgents();
    chatStore.selectAgent(chatStore.availableAgents[0]);
    await chatStore.sendPrompt('Corrigir e-mails inválidos com @@', workspaceStore.activeTable);

    const consentMsg = chatStore.messages.at(-1);
    expect(consentMsg?.consentRequest?.status).toBe('pending');

    // Aprova o envio à nuvem e verifica recebimento do patch sugerido
    await chatStore.approveCloudConsent(
      consentMsg!.consentRequest!.requestId,
      workspaceStore.activeTable,
    );
    expect(consentMsg?.consentRequest?.status).toBe('approved');
    expect(chatStore.messages.at(-1)?.patch).toBeDefined();
  });

  it('attaches multiple PDF files to the active project preserving previous tables', async () => {
    const workspaceStore = useWorkspaceStore();
    await workspaceStore.openProject('cache-servidores-2026');
    expect(workspaceStore.activeProjectFiles).toHaveLength(1);
    const initialTablesCount = workspaceStore.activeDocument?.tables.length ?? 0;

    // Anexa um segundo PDF ao projeto ativo e confirma preservação das tabelas anteriores
    await workspaceStore.addPdfToActiveProject('anexo-folha-2026.pdf', 'C:\\temp\\anexo-folha-2026.pdf');
    expect(workspaceStore.activeProjectFiles).toHaveLength(2);
    expect(workspaceStore.activeDocument?.tables.length).toBeGreaterThan(initialTablesCount);
    expect(workspaceStore.activeTable?.name).toContain('anexo-folha-2026');
  });

  it('lists multi-PDF projects and opens them in Title Bar with all files and tables', async () => {
    const workspaceStore = useWorkspaceStore();
    await workspaceStore.openProject('cache-servidores-2026');
    await workspaceStore.addPdfToActiveProject('anexo-folha-2026.pdf', 'C:\\temp\\anexo-folha-2026.pdf');
    const createdProjectId = workspaceStore.activeDocument?.projectId;
    expect(createdProjectId).toBeTruthy();

    // Fecha a aba e recarrega a lista de projetos recentes
    workspaceStore.closeProjectTab(workspaceStore.activeDocument!.summary.id);
    await workspaceStore.loadRecentEntries();
    expect(workspaceStore.recentProjects.some((p) => p.projectId === createdProjectId)).toBe(true);

    // Abre o projeto multi-PDF pelo ID e valida Title Bar + Sidebar
    await workspaceStore.openProject(createdProjectId!);
    expect(workspaceStore.activeDocument?.projectId).toBe(createdProjectId);
    expect(workspaceStore.activeProjectFiles.length).toBeGreaterThanOrEqual(1);
    expect(workspaceStore.activeView).toBe('table');
  });

  it('persists export preferences (columns, order, header, rowScope) per table across reopen (T21)', async () => {
    const workspaceStore = useWorkspaceStore();
    await workspaceStore.openProject('cache-servidores-2026');
    const exportStore = useExportStore();

    // Configura preferências personalizadas para a tabela ativa
    exportStore.openDrawerForTable(workspaceStore.activeTable!);
    const firstColId = exportStore.columns[0].columnId;
    exportStore.moveColumnByOffset(0, 1);
    exportStore.toggleColumnIncluded(firstColId);
    exportStore.includeHeader = false;
    exportStore.rowScope = 'valid-only';
    exportStore.closeDrawer();

    // Fecha o projeto e reabre para confirmar persistência em working-state.json
    workspaceStore.closeProjectTab('cache-servidores-2026');
    await workspaceStore.openProject('cache-servidores-2026');

    exportStore.openDrawerForTable(workspaceStore.activeTable!);
    expect(exportStore.includeHeader).toBe(false);
    expect(exportStore.rowScope).toBe('valid-only');
    expect(exportStore.columns[1].columnId).toBe(firstColId);
    expect(exportStore.columns[1].included).toBe(false);
  });

  it('creates a single unified project when ingesting multiple files at once and adds dropped files to the active project', async () => {
    const workspaceStore = useWorkspaceStore();

    // Arrastar vários arquivos na tela inicial deve criar um único projeto contendo todos eles
    await workspaceStore.ingestFiles([
      { fileName: 'turma-a.pdf', sourcePath: 'turma-a.pdf' },
      { fileName: 'planilha-b.xlsx', sourcePath: 'planilha-b.xlsx' },
    ]);

    expect(workspaceStore.openDocuments).toHaveLength(1);
    expect(workspaceStore.activeView).toBe('table');
    expect(workspaceStore.activeDocument?.summary.fileName).toBe('turma-a');
    expect(workspaceStore.activeProjectFiles).toHaveLength(2);

    // Arrastar outro arquivo com o projeto aberto deve adicionar ao mesmo projeto sem criar um novo
    await workspaceStore.addFilesToActiveProject([
      { fileName: 'complemento-c.csv', sourcePath: 'complemento-c.csv' },
    ]);

    expect(workspaceStore.openDocuments).toHaveLength(1);
    expect(workspaceStore.activeProjectFiles).toHaveLength(3);
  });

  it('renames the project, an attached file and an extracted table', async () => {
    const workspaceStore = useWorkspaceStore();
    await workspaceStore.ingestFiles([{ fileName: 'original.pdf', sourcePath: 'original.pdf' }]);

    const docId = workspaceStore.activeDocument!.summary.id;
    const fileId = workspaceStore.activeProjectFiles[0].summary.fileId;
    const tableId = workspaceStore.activeTable!.id;

    await workspaceStore.renameProject(docId, 'Projeto Editado');
    expect(workspaceStore.activeDocument?.summary.fileName).toBe('Projeto Editado');

    await workspaceStore.renameProjectFile(fileId, 'arquivo-renomeado.pdf');
    expect(workspaceStore.activeProjectFiles[0].summary.fileName).toBe('arquivo-renomeado.pdf');

    workspaceStore.renameTable(tableId, 'Tabela Renomeada');
    expect(workspaceStore.activeTable?.name).toBe('Tabela Renomeada');

    await workspaceStore.removeProjectFile(fileId);
    expect(workspaceStore.activeProjectFiles.some((f) => f.summary.fileId === fileId)).toBe(false);
  });

  it('reverts project name and updates statusBanner when renameProject fails on disk', async () => {
    const workspaceStore = useWorkspaceStore();
    await workspaceStore.ingestFiles([{ fileName: 'original.pdf', sourcePath: 'original.pdf' }]);

    const docId = workspaceStore.activeDocument!.summary.id;
    const originalName = workspaceStore.activeDocument!.summary.fileName;

    const gateway = new PreviewAppGatewayAdapter();
    vi.spyOn(gateway, 'renameProject').mockRejectedValueOnce(
      new Error('Projeto "original-32a1b27" não encontrado no disco.'),
    );
    setAppGateway(gateway);

    await expect(workspaceStore.renameProject(docId, 'Nome Inválido')).resolves.toBeUndefined();
    expect(workspaceStore.activeDocument?.summary.fileName).toBe(originalName);
    expect(workspaceStore.statusBanner).toMatch(/Não foi possível renomear o projeto/i);
  });

  it('loads recent projects exclusively from listProjects without legacy entries', async () => {
    const gateway = new PreviewAppGatewayAdapter();
    const projectDir = 'C:\\Users\\demo\\AppData\\Roaming\\Rowbot\\projects\\estagiarios-122026-99f7feb0';

    vi.spyOn(gateway, 'listProjects').mockResolvedValue([
      {
        projectId: 'estagiarios-122026-99f7feb0',
        name: 'Estagiarios 12/2026',
        projectDirectoryPath: projectDir,
        createdAt: '2026-12-01T10:00:00.000Z',
        updatedAt: '2026-12-04T14:00:00.000Z',
        fileCount: 1,
        tableCount: 1,
        totalRows: 3,
        totalIssues: 0,
      },
    ]);
    setAppGateway(gateway);

    const workspaceStore = useWorkspaceStore();
    await workspaceStore.loadRecentEntries();

    expect(workspaceStore.recentProjects).toHaveLength(1);
    expect(workspaceStore.recentProjects[0].name).toBe('Estagiarios 12/2026');
  });

  it('updates activeTable in workspaceStore when agent tool loop returns updatedTable and unwraps raw final JSON reply', async () => {
    const workspaceStore = useWorkspaceStore();
    await workspaceStore.loadRecentEntries();
    await workspaceStore.openProject('cache-servidores-2026');

    const activeTable = workspaceStore.activeTable!;
    const firstRow = activeTable.rows[0];
    const targetColId = activeTable.columns[0].id;

    // Simula resposta do backend onde table.update_cells atualizou a tabela e o reply veio em envelope JSON
    const updatedTable = JSON.parse(JSON.stringify(activeTable)) as typeof activeTable;
    updatedTable.rows[0].cells[targetColId] = 'aprovado 96,46';

    const gateway = new PreviewAppGatewayAdapter();
    vi.spyOn(gateway, 'runAgentTableCommand').mockImplementation(
      async (_agent, _prompt, _table, options) => {
        if (!options?.cloudDataApproved) {
          return { reply: 'Consentimento necessário.', cloudConsentRequired: true };
        }
        return {
          reply: JSON.stringify({
            type: 'final',
            reply: 'Coluna atualizada com sucesso.',
            patch: {
              summary: '1 célula atualizada',
              updatedCells: [{ rowId: firstRow.id, columnId: targetColId, nextValue: 'aprovado 96,46' }],
            },
          }),
          steps: [
            { id: 'st-1', label: 'table.update_cells (1 célula(s))', status: 'done', scope: 'local' },
          ],
          updatedTable,
        };
      },
    );
    setAppGateway(gateway);

    const chatStore = useAgentChatStore();
    await chatStore.openAndDiscoverAgents();
    chatStore.selectAgent(chatStore.availableAgents[0]);

    await chatStore.sendPrompt('Atualize a primeira coluna para aprovado', activeTable);
    const consentMsg = chatStore.messages.find((m) => m.consentRequest?.status === 'pending');
    expect(consentMsg).toBeDefined();

    await chatStore.approveCloudConsent(consentMsg!.consentRequest!.requestId, activeTable);

    // A tabela ativa na UI deve refletir imediatamente a alteração executada pela ferramenta
    expect(workspaceStore.activeTable?.rows[0].cells[targetColId]).toBe('aprovado 96,46');

    // A mensagem do assistente deve exibir o texto limpo, nunca o JSON bruto de protocolo
    const lastAssistantMsg = chatStore.messages[chatStore.messages.length - 1];
    expect(lastAssistantMsg.content).toBe('Coluna atualizada com sucesso.');
    expect(lastAssistantMsg.patch?.applied).toBe(true);
  });

  it('persists last selected agent as global default and restores multiple project conversations across restarts', async () => {
    const gateway = new PreviewAppGatewayAdapter();
    setAppGateway(gateway);

    const chatStore = useAgentChatStore();
    await chatStore.openAndDiscoverAgents();
    const chosen = chatStore.availableAgents[1] ?? chatStore.availableAgents[0];
    chatStore.selectAgent(chosen);

    // Carrega conversas de um projeto e cria uma segunda conversa para isolar contexto
    await chatStore.loadConversationsForProject('proj-alpha');
    expect(chatStore.conversations).toHaveLength(1);
    chatStore.messages.push({
      id: 'm1',
      role: 'user',
      content: 'Primeira conversa',
      timestamp: '14:50',
    });

    await chatStore.createNewConversation();
    expect(chatStore.conversations).toHaveLength(2);
    chatStore.messages.push({
      id: 'm2',
      role: 'user',
      content: 'Segunda conversa',
      timestamp: '14:51',
    });

    // Simula reinício do app com nova instância Pinia usando o mesmo gateway persistente
    setActivePinia(createPinia());
    const restartedChatStore = useAgentChatStore();
    await restartedChatStore.initializeAgentPreferences();
    expect(restartedChatStore.selectedAgent?.id).toBe(chosen.id);

    await restartedChatStore.loadConversationsForProject('proj-alpha');
    expect(restartedChatStore.conversations).toHaveLength(2);
    expect(restartedChatStore.messages[0].content).toBe('Segunda conversa');

    restartedChatStore.selectConversation(restartedChatStore.conversations[0].id);
    expect(restartedChatStore.messages[0].content).toBe('Primeira conversa');
  });

  it('supports once, chat and project scopes for cloud data consent without re-prompting when already allowed', async () => {
    const workspaceStore = useWorkspaceStore();
    await workspaceStore.loadRecentEntries();
    await workspaceStore.openProject('cache-servidores-2026');
    const activeTable = workspaceStore.activeTable!;

    const gateway = new PreviewAppGatewayAdapter();
    const runSpy = vi
      .spyOn(gateway, 'runAgentTableCommand')
      .mockImplementation(async (_agent, _prompt, _table, options) => {
        if (!options?.cloudDataApproved) {
          return { reply: 'Preciso ler células.', cloudConsentRequired: true };
        }
        return { reply: 'Concluído.' };
      });
    setAppGateway(gateway);

    const chatStore = useAgentChatStore();
    await chatStore.openAndDiscoverAgents();
    chatStore.selectAgent(chatStore.availableAgents[0]);
    await chatStore.loadConversationsForProject(workspaceStore.activeDocumentId!);

    // Primeiro envio pede consentimento quando o modelo tenta ler dados; "sempre neste chat" libera os próximos
    await chatStore.sendPrompt('Analisar tabela inteira', activeTable);
    const firstConsent = chatStore.messages.find((m) => m.consentRequest?.status === 'pending');
    expect(firstConsent).toBeDefined();

    await chatStore.resolveCloudConsent(firstConsent!.consentRequest!.requestId, 'chat', activeTable);
    expect(runSpy).toHaveBeenCalledTimes(2);

    await chatStore.sendPrompt('Segundo pedido no mesmo chat', activeTable);
    expect(runSpy).toHaveBeenCalledTimes(3);

    // Nova conversa ainda pede até autorizar "sempre neste projeto"
    await chatStore.createNewConversation();
    await chatStore.sendPrompt('Pedido na nova conversa', activeTable);
    const secondConsent = chatStore.messages.find((m) => m.consentRequest?.status === 'pending');
    expect(secondConsent).toBeDefined();

    await chatStore.resolveCloudConsent(secondConsent!.consentRequest!.requestId, 'project', activeTable);
    expect(runSpy).toHaveBeenCalledTimes(5);

    // Terceira conversa no mesmo projeto já herda a permissão de projeto sem perguntar novamente
    await chatStore.createNewConversation();
    await chatStore.sendPrompt('Pedido na terceira conversa', activeTable);
    expect(runSpy).toHaveBeenCalledTimes(6);
  });

  it('logs local shortcuts and user correction/rejection feedback into decision logs for ML', async () => {
    const workspaceStore = useWorkspaceStore();
    await workspaceStore.openProject('cache-servidores-2026');
    const activeTable = workspaceStore.activeTable!;

    const gateway = new PreviewAppGatewayAdapter();
    vi.spyOn(gateway, 'runAgentTableCommand').mockResolvedValue({
      reply: 'Concluído.',
      decisionLogEntryId: 'dec-cloud-1',
    });
    setAppGateway(gateway);

    const chatStore = useAgentChatStore();
    await chatStore.loadConversationsForProject(workspaceStore.activeDocumentId!);

    // 1. Atalho local sem agente deve ser registrado com resolutionTarget="local-only"
    await chatStore.sendPrompt('Formatar CPFs com pontos e traço', activeTable);
    expect(gateway.decisionLogsMemory.some((l) => l.sourceRoute === 'local-shortcut' && l.resolutionTarget === 'local-only')).toBe(true);

    // 2. Correção explícita do usuário após resposta vinculada deve gerar evento "user-corrected"
    await chatStore.openAndDiscoverAgents();
    chatStore.selectAgent(chatStore.availableAgents[0]);
    await chatStore.sendPrompt('Mude o nome da coluna', activeTable);
    await chatStore.sendPrompt('Você errou, não fez o que pedi', activeTable);

    const feedbackLog = gateway.decisionLogsMemory.find((l) => l.outcomeStatus === 'user-corrected');
    expect(feedbackLog).toBeDefined();
    expect(feedbackLog?.relatedEntryId).toBe('dec-cloud-1');
  });

  it('removes a column from the active table, cleans cells/issues and persists working state', async () => {
    const workspaceStore = useWorkspaceStore();
    await workspaceStore.openProject('cache-servidores-2026');

    const initialCount = workspaceStore.activeTable!.columns.length;
    const targetCol = workspaceStore.activeTable!.columns[1];

    // Remove a coluna escolhida e confirma atualização imediata na grade e na persistência
    workspaceStore.removeColumn(targetCol.id);
    expect(workspaceStore.activeTable?.columns).toHaveLength(initialCount - 1);
    expect(workspaceStore.activeTable?.columns.some((c) => c.id === targetCol.id)).toBe(false);
    expect(
      workspaceStore.activeTable?.rows.every((row) => !(targetCol.id in row.cells)),
    ).toBe(true);
    expect(workspaceStore.statusBanner).toContain(targetCol.header);

    // Recarrega o projeto para garantir que a remoção foi persistida em working-state.json
    workspaceStore.closeProjectTab('cache-servidores-2026');
    await workspaceStore.openProject('cache-servidores-2026');
    expect(workspaceStore.activeTable?.columns.some((c) => c.id === targetCol.id)).toBe(false);
  });
});
