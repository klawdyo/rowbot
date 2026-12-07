import { mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import { setAppGateway } from '../../../shared/adapters/app-gateway.registry';
import { PreviewAppGatewayAdapter } from '../../../shared/adapters/preview-app-gateway.adapter';
import { useWorkspaceStore } from '../store/use-workspace-store';
import TableReviewView from '../ui/TableReviewView.vue';

describe('TableReviewView — menu de contexto do cabeçalho de coluna', () => {
  beforeEach(() => {
    // Isola Pinia e gateway em memória antes de cada cenário
    setActivePinia(createPinia());
    setAppGateway(new PreviewAppGatewayAdapter());
  });

  it('exibe a opção Remover coluna ao clicar com botão direito no cabeçalho e remove a coluna escolhida', async () => {
    const workspaceStore = useWorkspaceStore();
    await workspaceStore.openProject('cache-servidores-2026');

    const wrapper = mount(TableReviewView);
    const headersBefore = wrapper.findAll('th.col-data-header');
    expect(headersBefore.length).toBeGreaterThan(2);

    const targetHeaderText = workspaceStore.activeTable!.columns[1].header;

    // Abre menu de contexto no cabeçalho da segunda coluna
    await headersBefore[1].trigger('contextmenu', { clientX: 120, clientY: 80 });

    const menuItems = wrapper.findAll('[role="menuitem"]');
    const removeButton = menuItems.find((item) => item.text().includes('Remover coluna'));
    expect(removeButton).toBeDefined();
    expect(removeButton!.attributes('disabled')).toBeUndefined();

    // Executa remoção e valida que a coluna sumiu da grade e o menu fechou
    await removeButton!.trigger('click');
    expect(workspaceStore.activeTable?.columns.some((c) => c.header === targetHeaderText)).toBe(
      false,
    );
    expect(wrapper.find('[role="menu"]').exists()).toBe(false);
  });

  it('desabilita Remover coluna quando restar apenas 1 coluna na tabela', async () => {
    const workspaceStore = useWorkspaceStore();
    await workspaceStore.openProject('cache-servidores-2026');

    // Reduz a tabela para apenas 1 coluna
    const table = workspaceStore.activeTable!;
    while (table.columns.length > 1) {
      workspaceStore.removeColumn(table.columns[table.columns.length - 1].id);
    }

    const wrapper = mount(TableReviewView);
    const onlyHeader = wrapper.find('th.col-data-header');
    await onlyHeader.trigger('contextmenu', { clientX: 100, clientY: 60 });

    const removeButton = wrapper
      .findAll('[role="menuitem"]')
      .find((item) => item.text().includes('Remover coluna'));
    expect(removeButton).toBeDefined();
    expect(removeButton!.attributes('disabled')).toBeDefined();
  });

  it('abre editor de fórmula no duplo clique em célula computada, recalcula manualmente e converte para texto', async () => {
    const workspaceStore = useWorkspaceStore();
    await workspaceStore.openProject('cache-servidores-2026');

    const table = workspaceStore.activeTable!;
    const sourceCol = table.columns[0];
    workspaceStore.addColumn({ header: 'Resumo', position: 'end' });
    const formulaCol = table.columns[table.columns.length - 1];
    workspaceStore.applyColumnFormula(
      formulaCol.id,
      `str(row["${sourceCol.header}"]).toUpperCase()`,
      'Converte para maiúsculas',
    );

    const wrapper = mount(TableReviewView, {
      global: { stubs: { Teleport: true } },
    });

    // Coluna sem fórmula não deve oferecer opção "Nome" separada, apenas "Texto"
    const firstSelectOptions = wrapper
      .find('select.semantic-select')
      .findAll('option')
      .map((o) => o.text());
    expect(firstSelectOptions).toContain('Texto');
    expect(firstSelectOptions).not.toContain('Nome');

    // Duplo clique em célula da coluna com fórmula abre o modal do editor (não o input inline vazio)
    const computedCells = wrapper.findAll('td.cell-data.is-computed-cell');
    expect(computedCells.length).toBeGreaterThan(0);
    await computedCells[0].trigger('dblclick');
    expect(wrapper.find('input.inline-cell-input').exists()).toBe(false);
    expect(wrapper.find('[role="dialog"]').exists()).toBe(true);

    // Altera célula de origem e aciona Recalcular no cabeçalho da coluna computada
    workspaceStore.updateCellValue(table.rows[0].id, sourceCol.id, 'Novo Valor');
    const recalcBtn = wrapper.find('button.header-formula-btn.is-recalc');
    await recalcBtn.trigger('click');
    expect(table.rows[0].computedDisplayCells?.[formulaCol.id]).toBe('NOVO VALOR');

    // Converte a coluna para texto pelo menu de contexto e confirma remoção da fórmula
    const headers = wrapper.findAll('th.col-data-header');
    await headers[headers.length - 1].trigger('contextmenu', { clientX: 80, clientY: 60 });
    const convertBtn = wrapper
      .findAll('[role="menuitem"]')
      .find((item) => item.text().includes('Converter para texto'));
    expect(convertBtn).toBeDefined();
    await convertBtn!.trigger('click');
    expect(formulaCol.computedDisplayExpression).toBeUndefined();
    expect(table.rows[0].cells[formulaCol.id]).toBe('NOVO VALOR');
  });
});
