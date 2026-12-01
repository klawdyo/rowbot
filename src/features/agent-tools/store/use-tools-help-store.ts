import { defineStore } from 'pinia';
import { computed, ref } from 'vue';
import type {
  IPermissionSnapshot,
  PermissionGrantScope,
} from '../../permissions/domain/permission-rule.interface';
import type {
  IToolDescriptorForUi,
  ToolCategory,
} from '../domain/tool-definition.interface';
import { getAppGateway } from '../../../shared/adapters/app-gateway.registry';

/**
 * Define as abas disponíveis dentro do painel lateral de Ajuda e Ferramentas do Modelo.
 */
export type ToolsHelpTab = 'all' | ToolCategory | 'permissions';

/**
 * Gerencia o Índice interativo de Ajuda das ferramentas do modelo e o painel de permissões cruas ativas.
 */
export const useToolsHelpStore = defineStore('tools-help', () => {
  const drawerOpen = ref<boolean>(false);
  const activeTab = ref<ToolsHelpTab>('all');
  const searchQuery = ref<string>('');
  const tools = ref<IToolDescriptorForUi[]>([]);
  const permissions = ref<IPermissionSnapshot>({
    machineKeys: [],
    projectKeys: [],
    onceKeys: [],
  });
  const isLoading = ref<boolean>(false);

  // Filtra o catálogo conforme a aba de categoria selecionada e o texto digitado na busca
  const filteredTools = computed<IToolDescriptorForUi[]>(() => {
    const query = searchQuery.value.trim().toLowerCase();
    return tools.value.filter((tool) => {
      if (activeTab.value !== 'all' && activeTab.value !== 'permissions' && tool.category !== activeTab.value) {
        return false;
      }
      if (!query) {
        return true;
      }
      const haystack = [
        tool.id,
        tool.title,
        tool.description,
        tool.permissionKeyHint,
        ...tool.examplePrompts,
        ...tool.parameters.map((p) => `${p.name} ${p.description}`),
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(query);
    });
  });

  // Contadores exatos por categoria para as abas do Índice de Ajuda
  const categoryCounts = computed(() => ({
    all: tools.value.length,
    table: tools.value.filter((t) => t.category === 'table').length,
    'project-cache': tools.value.filter((t) => t.category === 'project-cache').length,
    'machine-fs': tools.value.filter((t) => t.category === 'machine-fs').length,
    web: tools.value.filter((t) => t.category === 'web').length,
  }));

  // Quantidade total de permissões cruas atualmente concedidas nos 3 escopos
  const activePermissionsCount = computed<number>(
    () =>
      permissions.value.machineKeys.length +
      permissions.value.projectKeys.length +
      permissions.value.onceKeys.length,
  );

  /**
   * Carrega o catálogo vivo de ferramentas e o retrato atual das permissões cruas via gateway hexagonal.
   */
  async function refreshCatalogAndPermissions(projectId?: string): Promise<void> {
    isLoading.value = true;
    try {
      const gateway = getAppGateway();
      const [catalog, snapshot] = await Promise.all([
        gateway.listToolsCatalog(),
        gateway.listPermissions(projectId),
      ]);
      tools.value = catalog;
      permissions.value = snapshot;
    } finally {
      isLoading.value = false;
    }
  }

  /**
   * Abre o painel de Ajuda opcionalmente posicionado em uma aba específica e atualiza os dados.
   */
  async function openDrawer(tab: ToolsHelpTab = 'all', projectId?: string): Promise<void> {
    activeTab.value = tab;
    drawerOpen.value = true;
    await refreshCatalogAndPermissions(projectId);
  }

  /**
   * Alterna a visibilidade do painel de Ajuda (atalho F1 ou botão ? na Title Bar / Activity Bar).
   */
  async function toggleDrawer(projectId?: string): Promise<void> {
    if (drawerOpen.value) {
      drawerOpen.value = false;
      return;
    }
    await openDrawer(activeTab.value, projectId);
  }

  /**
   * Fecha o painel lateral de Ajuda.
   */
  function closeDrawer(): void {
    drawerOpen.value = false;
  }

  /**
   * Concede manualmente uma chave crua no escopo indicado e sincroniza o painel.
   */
  async function grantPermission(
    permissionKey: string,
    scope: PermissionGrantScope,
    projectId?: string,
  ): Promise<void> {
    permissions.value = await getAppGateway().grantPermissions([permissionKey], scope, projectId);
  }

  /**
   * Revoga imediatamente uma chave crua previamente concedida em máquina, projeto ou uso único.
   */
  async function revokePermission(
    permissionKey: string,
    scope: PermissionGrantScope,
    projectId?: string,
  ): Promise<void> {
    permissions.value = await getAppGateway().revokePermission(permissionKey, scope, projectId);
  }

  /**
   * Verifica em qual escopo (se houver) uma chave crua de ferramenta já está autorizada.
   */
  function resolvePermissionStatus(permissionKey: string): PermissionGrantScope | null {
    if (permissions.value.machineKeys.includes(permissionKey)) {
      return 'machine';
    }
    if (permissions.value.projectKeys.includes(permissionKey)) {
      return 'project';
    }
    if (permissions.value.onceKeys.includes(permissionKey)) {
      return 'once';
    }
    return null;
  }

  return {
    drawerOpen,
    activeTab,
    searchQuery,
    tools,
    permissions,
    isLoading,
    filteredTools,
    categoryCounts,
    activePermissionsCount,
    refreshCatalogAndPermissions,
    openDrawer,
    toggleDrawer,
    closeDrawer,
    grantPermission,
    revokePermission,
    resolvePermissionStatus,
  };
});
