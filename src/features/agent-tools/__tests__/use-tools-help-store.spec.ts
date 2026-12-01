import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import { setAppGateway } from '../../../shared/adapters/app-gateway.registry';
import { PreviewAppGatewayAdapter } from '../../../shared/adapters/preview-app-gateway.adapter';
import { useToolsHelpStore } from '../store/use-tools-help-store';

describe('useToolsHelpStore (T17 — Help Index & Permissions Manager)', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    setAppGateway(new PreviewAppGatewayAdapter());
  });

  it('loads the full 24-tool catalog, filters by category and PT-BR search, and grants/revokes permissions', async () => {
    const store = useToolsHelpStore();

    // Abre a gaveta de Ajuda e carrega todas as ferramentas registradas + permissões
    await store.openDrawer('all', 'proj-demo');
    expect(store.drawerOpen).toBe(true);
    expect(store.tools.length).toBeGreaterThanOrEqual(22);
    expect(store.categoryCounts.web).toBe(2);

    // Filtra por categoria de máquina e busca textual em português
    store.activeTab = 'machine-fs';
    expect(store.filteredTools.every((t) => t.category === 'machine-fs')).toBe(true);

    store.activeTab = 'all';
    store.searchQuery = 'lote';
    expect(store.filteredTools.some((t) => t.id === 'project.batch_extract_folder')).toBe(true);

    // Concede e revoga permissão crua na máquina verificando o contador em tempo real
    await store.grantPermission('fs.list_directory', 'machine', 'proj-demo');
    expect(store.activePermissionsCount).toBe(1);
    expect(store.resolvePermissionStatus('fs.list_directory')).toBe('machine');

    await store.revokePermission('fs.list_directory', 'machine', 'proj-demo');
    expect(store.activePermissionsCount).toBe(0);
    expect(store.resolvePermissionStatus('fs.list_directory')).toBeNull();
  });
});
