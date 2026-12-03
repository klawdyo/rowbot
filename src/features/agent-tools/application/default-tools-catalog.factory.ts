import { registerMachineAndBatchTools } from '../../machine-tools/tools/machine-and-batch.tools';
import type { IMachineAndBatchToolsDeps } from '../../machine-tools/tools/machine-and-batch-tools-deps.interface';
import { registerWebTools } from '../../web-tools/tools/web.tools';
import type { IWebToolsDeps } from '../../web-tools/tools/web-tools-deps.interface';
import type { IToolDescriptorForUi } from '../domain/tool-definition.interface';
import { registerTableAndCacheTools } from '../tools/table-and-cache.tools';
import type { ITableAndCacheToolsDeps } from '../tools/table-and-cache-tools-deps.interface';
import { ToolRegistryService } from './tool-registry.service';

/**
 * Constrói o registro completo de ferramentas reais do Extract a partir de suas dependências hexagonais.
 */
export function createFullToolRegistry(
  tableDeps: ITableAndCacheToolsDeps,
  machineDeps: IMachineAndBatchToolsDeps,
  webDeps: IWebToolsDeps,
): ToolRegistryService {
  // Registra em ordem lógica todas as ferramentas de tabela, cache, máquina e web em uma única fonte de verdade
  const registry = new ToolRegistryService();
  registerTableAndCacheTools(registry, tableDeps);
  registerMachineAndBatchTools(registry, machineDeps);
  registerWebTools(registry, webDeps);
  return registry;
}

/**
 * Gera os descritores serializáveis de todas as 24 ferramentas registradas para uso em preview web ou documentação.
 */
export function buildDefaultToolsCatalogDescriptors(): IToolDescriptorForUi[] {
  // Instancia stubs inertes apenas para extrair os metadados reais diretamente dos registradores oficiais
  const noopAsync = async () => {
    throw new Error('Execução direta indisponível no modo somente-leitura do catálogo.');
  };

  const registry = createFullToolRegistry(
    {
      getActiveTable: () => null,
      getActiveDocument: () => null,
      saveActiveTable: noopAsync,
      exportTableToXlsx: noopAsync,
      listProjects: async () => [],
      createProject: noopAsync,
      openProject: async () => null,
      listRecentCacheEntries: async () => [],
      reprocessCachedEntry: noopAsync,
    },
    {
      filesystem: {
        listDirectory: async () => [],
        findFiles: async () => [],
        searchInFiles: async () => [],
        statFile: noopAsync,
      },
      shell: { runCommand: noopAsync },
      pdfExtractUseCase: { executeFromPath: noopAsync } as unknown as IMachineAndBatchToolsDeps['pdfExtractUseCase'],
      projectRepository: {
        getRootDirectory: () => '~/.extract',
        listProjects: async () => [],
        createProject: noopAsync,
        loadProject: noopAsync,
        addPdfFileToProject: noopAsync,
        saveFileWorkingState: noopAsync,
        renameProject: noopAsync,
        renameProjectFile: noopAsync,
        removeProjectFile: noopAsync,
        deleteProject: async () => undefined,
        grantProjectPermission: async () => [],
        revokeProjectPermission: async () => [],
        getProjectPermissions: async () => [],
      },
    },
    {
      webSearch: {
        search: async () => [],
        fetchPage: noopAsync,
      },
    },
  );

  return registry.listDescriptors();
}
