import { mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { ICachedDocument } from '../../cache-storage/domain/cache-entry.interface';
import { PreviewAppGatewayAdapter } from '../../../shared/adapters/preview-app-gateway.adapter';
import { setAppGateway } from '../../../shared/adapters/app-gateway.registry';
import { useWorkspaceStore } from '../store/use-workspace-store';
import ExplorerSidebar from '../ui/ExplorerSidebar.vue';

/**
 * Cria um documento multi-arquivo em memória para validar a árvore de arquivos e tabelas da sidebar.
 */
function createMultiFileProjectFixture(): ICachedDocument {
  // Monta dois arquivos PDF distintos com tabelas e diagnósticos independentes
  return {
    summary: {
      id: 'proj-multi-1',
      fileName: 'original.pdf',
      sourcePath: 'C:/tmp/original.pdf',
      cacheDirectoryPath: 'C:/Users/demo/.extract/proj-multi-1',
      analyzedAt: '2026-12-03T12:00:00.000Z',
      tableCount: 2,
      totalRows: 73,
      totalIssues: 1,
    },
    diagnostics: {
      totalPages: 4,
      repeatedHeadersRemoved: 2,
      discardedTextBlocks: 5,
      heuristicProfile: 'standard',
    },
    tables: [
      {
        id: 'tbl-orig-1',
        name: 'Tabela 1',
        pageRange: { start: 1, end: 4 },
        columns: [
          { id: 'col-1', header: 'Nome', semanticType: 'name', confidence: 1 },
        ],
        rows: Array.from({ length: 69 }, (_, idx) => ({
          id: `row-${idx + 1}`,
          sourcePage: 1,
          cells: { 'col-1': `Pessoa ${idx + 1}` },
        })),
        issues: [],
      },
      {
        id: 'file-2-tbl-1',
        name: 'frequencias_2026-11 · Tabela 1',
        pageRange: { start: 1, end: 1 },
        columns: [
          { id: 'col-2', header: 'CPF', semanticType: 'cpf', confidence: 1 },
        ],
        rows: Array.from({ length: 4 }, (_, idx) => ({
          id: `f2-row-${idx + 1}`,
          sourcePage: 1,
          cells: { 'col-2': '000.000.000-00' },
        })),
        issues: [
          {
            rowId: 'f2-row-1',
            columnId: 'col-2',
            columnType: 'cpf',
            code: 'INVALID_CPF',
            rawValue: '000.000.000-00',
            message: 'CPF inválido',
          },
        ],
      },
    ],
    mergeCandidates: [],
    projectId: 'proj-multi-1',
    attachedFiles: [
      {
        summary: {
          fileId: 'file-1',
          fileName: 'original.pdf',
          sourcePath: 'C:/tmp/original.pdf',
          cachedPdfPath: 'C:/Users/demo/.extract/proj-multi-1/original.pdf',
          addedAt: '2026-12-03T12:00:00.000Z',
          tableCount: 1,
          totalRows: 69,
          totalIssues: 0,
        },
        diagnostics: {
          totalPages: 4,
          repeatedHeadersRemoved: 2,
          discardedTextBlocks: 5,
          heuristicProfile: 'standard',
        },
        tableIds: ['tbl-orig-1'],
      },
      {
        summary: {
          fileId: 'file-2',
          fileName: 'frequencias_2026-11.pdf',
          sourcePath: 'C:/tmp/frequencias_2026-11.pdf',
          cachedPdfPath: 'C:/Users/demo/.extract/proj-multi-1/frequencias_2026-11.pdf',
          addedAt: '2026-12-03T12:05:00.000Z',
          tableCount: 1,
          totalRows: 4,
          totalIssues: 1,
        },
        diagnostics: {
          totalPages: 1,
          repeatedHeadersRemoved: 0,
          discardedTextBlocks: 1,
          heuristicProfile: 'dense-columns',
        },
        tableIds: ['file-2-tbl-1'],
      },
    ],
  };
}

describe('ExplorerSidebar (Árvore de Arquivos e Tabelas)', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    setAppGateway(new PreviewAppGatewayAdapter());
  });

  it('renders tables nested inside their parent PDF file nodes and strips redundant file prefix', () => {
    const workspaceStore = useWorkspaceStore();
    const doc = createMultiFileProjectFixture();
    workspaceStore.openDocuments = [doc];
    workspaceStore.activateProjectTab(doc.summary.id);
    workspaceStore.selectTable('tbl-orig-1');

    const wrapper = mount(ExplorerSidebar);

    // Verifica que existem nós de arquivo com suas respectivas tabelas aninhadas dentro
    const fileNodes = wrapper.findAll('[data-testid="tree-file-node"]');
    expect(fileNodes).toHaveLength(2);

    // Primeiro arquivo contém apenas sua própria tabela
    expect(fileNodes[0].text()).toContain('original.pdf');
    expect(fileNodes[0].findAll('[data-testid="tree-table-node"]')).toHaveLength(1);
    expect(fileNodes[0].text()).toContain('p.1–4 · 69 linhas');

    // Segundo arquivo contém sua tabela sem repetir o prefixo do nome do arquivo
    expect(fileNodes[1].text()).toContain('frequencias_2026-11.pdf');
    const secondFileTables = fileNodes[1].findAll('[data-testid="tree-table-node"]');
    expect(secondFileTables).toHaveLength(1);
    expect(secondFileTables[0].text()).toContain('Tabela 1');
    expect(secondFileTables[0].text()).not.toContain('frequencias_2026-11 · Tabela 1');
    expect(secondFileTables[0].text()).toContain('p.1 · 4 linhas');
  });

  it('collapses and expands a file node and updates diagnostics to reflect the active table file', async () => {
    const workspaceStore = useWorkspaceStore();
    const doc = createMultiFileProjectFixture();
    workspaceStore.openDocuments = [doc];
    workspaceStore.activateProjectTab(doc.summary.id);
    workspaceStore.selectTable('tbl-orig-1');

    const wrapper = mount(ExplorerSidebar);

    // Diagnóstico inicial corresponde ao primeiro arquivo (4 páginas, Padrão)
    expect(wrapper.text()).toContain('Páginas lidas');
    expect(wrapper.text()).toContain('Padrão');

    // Seleciona a tabela do segundo arquivo e verifica que o diagnóstico acompanha o arquivo ativo
    const secondFileTableBtn = wrapper
      .findAll('[data-testid="tree-file-node"]')[1]
      .find('[data-testid="tree-table-node"] button');
    await secondFileTableBtn.trigger('click');

    expect(workspaceStore.activeTable?.id).toBe('file-2-tbl-1');
    expect(wrapper.text()).toContain('Colunas Densas');

    // Recolhe o primeiro nó de arquivo e confirma que o estado aria-expanded atualiza
    const firstToggleBtn = wrapper
      .findAll('[data-testid="tree-file-node"]')[0]
      .find('[data-testid="tree-file-toggle"]');
    expect(firstToggleBtn.attributes('aria-expanded')).toBe('true');
    await firstToggleBtn.trigger('click');
    expect(firstToggleBtn.attributes('aria-expanded')).toBe('false');
  });

  it('keeps the files section header clean without a reopen tabs button when tabs are closed', () => {
    const workspaceStore = useWorkspaceStore();
    const doc = createMultiFileProjectFixture();
    workspaceStore.openDocuments = [doc];
    workspaceStore.activateProjectTab(doc.summary.id);

    // Fecha uma aba de tabela e confirma que o cabeçalho não exibe "Reabrir abas"
    workspaceStore.closeTableTab('tbl-orig-1');

    const wrapper = mount(ExplorerSidebar);
    const sectionHeader = wrapper.find('.sidebar-section-header');

    expect(sectionHeader.text()).toContain('Arquivos (2)');
    expect(sectionHeader.text()).toContain('Adicionar');
    expect(wrapper.text()).not.toContain('Reabrir abas');
  });
});
