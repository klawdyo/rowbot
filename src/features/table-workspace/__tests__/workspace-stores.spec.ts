import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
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
    await workspaceStore.openCachedDocument('cache-servidores-2026');
    await workspaceStore.openCachedDocument('cache-fornecedores-q4');
    expect(workspaceStore.openDocuments).toHaveLength(2);
    expect(workspaceStore.activeDocumentId).toBe('cache-fornecedores-q4');

    // Volta para o primeiro projeto e fecha uma aba individual de tabela
    workspaceStore.activateProjectTab('cache-servidores-2026');
    expect(workspaceStore.openTablesForActiveDoc).toHaveLength(3);
    workspaceStore.closeTableTab('tbl-central');
    expect(workspaceStore.openTablesForActiveDoc).toHaveLength(2);

    // Fecha os 2 projetos e confirma retorno automático à tela inicial (Welcome)
    workspaceStore.closeProjectTab('cache-servidores-2026');
    expect(workspaceStore.activeDocumentId).toBe('cache-fornecedores-q4');
    workspaceStore.closeProjectTab('cache-fornecedores-q4');
    expect(workspaceStore.openDocuments).toHaveLength(0);
    expect(workspaceStore.activeView).toBe('welcome');
  });

  it('persists inline cell edits across closing and reopening the same cached project', async () => {
    const workspaceStore = useWorkspaceStore();
    await workspaceStore.openCachedDocument('cache-servidores-2026');

    // Corrige um e-mail inválido inline e valida persistência ao fechar e reabrir o projeto
    const issuesBefore = workspaceStore.activeTable?.issues.length ?? 0;
    workspaceStore.updateCellValue('row-4', 'col-email', 'diego.ferreira@ifrn.edu.br');
    expect(workspaceStore.activeTable?.issues.length).toBe(issuesBefore - 1);

    workspaceStore.closeProjectTab('cache-servidores-2026');
    await workspaceStore.openCachedDocument('cache-servidores-2026');
    const reopenedRow = workspaceStore.activeTable?.rows.find((r) => r.id === 'row-4');
    expect(reopenedRow?.cells['col-email']).toBe('diego.ferreira@ifrn.edu.br');
  });

  it('reorders and toggles columns in export store with optional header', async () => {
    const workspaceStore = useWorkspaceStore();
    await workspaceStore.openCachedDocument('cache-servidores-2026');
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
    await workspaceStore.openCachedDocument('cache-servidores-2026');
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
    await workspaceStore.openCachedDocument('cache-servidores-2026');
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
    await workspaceStore.openCachedDocument('cache-servidores-2026');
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
    await workspaceStore.openCachedDocument('cache-servidores-2026');
    const exportStore = useExportStore();

    // Configura preferências personalizadas para a tabela ativa
    exportStore.openDrawerForTable(workspaceStore.activeTable!);
    const firstColId = exportStore.columns[0].columnId;
    exportStore.moveColumnByOffset(0, 1);
    exportStore.toggleColumnIncluded(firstColId);
    exportStore.includeHeader = false;
    exportStore.rowScope = 'valid-only';
    exportStore.closeDrawer();

    // Fecha o projeto e reabre do cache para confirmar persistência em working-state.json
    workspaceStore.closeProjectTab('cache-servidores-2026');
    await workspaceStore.openCachedDocument('cache-servidores-2026');

    exportStore.openDrawerForTable(workspaceStore.activeTable!);
    expect(exportStore.includeHeader).toBe(false);
    expect(exportStore.rowScope).toBe('valid-only');
    expect(exportStore.columns[1].columnId).toBe(firstColId);
    expect(exportStore.columns[1].included).toBe(false);
  });
});
