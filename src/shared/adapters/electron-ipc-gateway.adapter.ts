import type { IExtractBridge } from '../../electron/preload/extract-bridge.interface';
import type {
  IAgentDecisionLogEntry,
  IAgentDescriptor,
  IAgentPreferences,
  IAgentTableCommandResponse,
  IAgentToolContinuation,
  IChatConversationStoreSnapshot,
  IChatExecutionStep,
} from '../../features/agent-chat/domain/agent-chat.interface';
import type { IToolDescriptorForUi } from '../../features/agent-tools/domain/tool-definition.interface';
import type {
  ICacheEntrySummary,
  ICachedDocument,
} from '../../features/cache-storage/domain/cache-entry.interface';
import type { IExtractedTable } from '../../features/pdf-extraction/domain/extracted-table.interface';
import type {
  IPermissionSnapshot,
  PermissionGrantScope,
} from '../../features/permissions/domain/permission-rule.interface';
import type {
  IExtractProject,
  IExtractProjectSummary,
  IProjectPdfFileRecord,
} from '../../features/projects/domain/extract-project.interface';
import type { IExportOptions } from '../../features/xls-export/domain/export-options.interface';
import type { IAppGatewayPort } from '../ports/app-gateway.port.interface';

/**
 * Implementa IAppGatewayPort delegando leitura real de PDF, cache ~/.extract e exportação .xlsx ao Electron Main via IPC.
 */
export class ElectronIpcGatewayAdapter implements IAppGatewayPort {
  private readonly bridge: IExtractBridge;

  /**
   * Recebe a ponte tipada exposta pelo script preload em window.extractApi.
   */
  constructor(bridge: IExtractBridge) {
    // Armazena referência à ponte segura do contextBridge
    this.bridge = bridge;
  }

  /**
   * Lista as extrações recentes salvas em ~/.extract/index.json.
   */
  public async listRecentEntries(): Promise<ICacheEntrySummary[]> {
    // Solicita listagem real ao Main Process via IPC
    return this.bridge.listRecentEntries();
  }

  /**
   * Lista os projetos multi-PDF persistidos em ~/.extract/projects-index.json.
   */
  public async listProjects(): Promise<IExtractProjectSummary[]> {
    // Solicita ao Main Process a lista de projetos multi-arquivo
    return this.bridge.listProjects();
  }

  /**
   * Carrega um projeto completo do disco pelo identificador.
   */
  public async loadProject(projectId: string): Promise<IExtractProject> {
    // Solicita ao Main Process o carregamento completo de project.json e seus arquivos
    return this.bridge.loadProject(projectId);
  }

  /**
   * Renomeia um projeto persistido em ~/.extract/projects/.
   */
  public async renameProject(projectId: string, newName: string): Promise<IExtractProjectSummary> {
    return this.bridge.renameProject(projectId, newName);
  }

  /**
   * Renomeia um arquivo pertencente a um projeto.
   */
  public async renameProjectFile(
    projectId: string,
    fileId: string,
    newFileName: string,
  ): Promise<IExtractProject> {
    return this.bridge.renameProjectFile(projectId, fileId, newFileName);
  }

  /**
   * Remove um arquivo pertencente a um projeto multi-arquivo via Electron IPC.
   */
  public async removeProjectFile(projectId: string, fileId: string): Promise<IExtractProject> {
    return this.bridge.removeProjectFile(projectId, fileId);
  }

  /**
   * Remove permanentemente um projeto salvo em ~/.extract/projects/.
   */
  public async deleteProject(projectId: string): Promise<void> {
    await this.bridge.deleteProject(projectId);
  }

  /**
   * Abre o arquivo original armazenado dentro de um projeto no aplicativo padrão do sistema.
   */
  public async openProjectFile(projectId: string, fileId: string): Promise<void> {
    await this.bridge.openProjectFile(projectId, fileId);
  }

  /**
   * Carrega do cache local (~/.extract/) uma extração salva anteriormente.
   */
  public async loadCachedDocument(entryId: string): Promise<ICachedDocument> {
    // Recupera o documento persistido no disco pelo ID da entrada
    return this.bridge.loadCachedDocument(entryId);
  }

  /**
   * Exclui com segurança uma entrada do cache local (~/.extract/cache/<id>).
   */
  public async deleteCachedEntry(entryId: string): Promise<void> {
    // Delega remoção ao Main Process via IPC
    await this.bridge.deleteCachedEntry(entryId);
  }

  /**
   * Abre o original.pdf guardado no cache no visualizador padrão do sistema.
   */
  public async openOriginalPdf(entryId: string): Promise<void> {
    // Delega abertura do arquivo original ao Main Process via IPC
    await this.bridge.openOriginalPdf(entryId);
  }

  /**
   * Persiste imediatamente em ~/.extract/cache/<id>/working-state.json as alterações feitas na tabela.
   */
  public async saveWorkingState(document: ICachedDocument): Promise<void> {
    // Envia o estado atualizado ao Main Process para gravação atômica em disco sem proxies reativos
    const plainDocument = JSON.parse(JSON.stringify(document)) as ICachedDocument;
    await this.bridge.saveWorkingState(plainDocument);
  }

  /**
   * Extrai um ou múltiplos arquivos em um único projeto unificado no disco.
   */
  public async ingestFilesAsProject(
    files: Array<{ fileName: string; sourcePath: string }>,
  ): Promise<IExtractProject> {
    const validPaths = files.map((f) => f.sourcePath).filter((p) => Boolean(p && p.trim()));
    if (validPaths.length === 0) {
      throw new Error('Caminho nativo do arquivo não disponível para leitura.');
    }
    return this.bridge.ingestFilesAsProject(validPaths);
  }

  /**
   * Extrai tabelas reais de um PDF a partir do caminho nativo no disco e grava cópia em ~/.extract/.
   */
  public async ingestPdfFile(fileName: string, sourcePath: string): Promise<ICachedDocument> {
    // Exige caminho nativo válido resolvido via drag-and-drop ou diálogo nativo
    const targetPath = sourcePath || fileName;
    if (!targetPath) {
      throw new Error('Caminho do arquivo PDF não informado.');
    }
    return this.bridge.ingestPdfPath(targetPath);
  }

  /**
   * Adiciona um PDF adicional a um projeto multi-arquivo persistido em ~/.extract/projects/.
   */
  public async addPdfToProject(
    projectId: string,
    projectName: string,
    fileName: string,
    sourcePath: string,
  ): Promise<{ projectId: string; addedFile: IProjectPdfFileRecord }> {
    // Resolve caminho nativo do PDF e delega persistência multi-PDF ao Main Process
    const targetPath = sourcePath || fileName;
    const result = await this.bridge.addPdfFileToProject(projectId, projectName, targetPath);
    return {
      projectId: result.project.summary.projectId,
      addedFile: result.addedFile,
    };
  }

  /**
   * Reprocessa o PDF preservado em ~/.extract/ sob o perfil heurístico solicitado.
   */
  public async reprocessCachedDocument(
    entryId: string,
    profile: 'standard' | 'dense-columns' | 'loose-alignment',
  ): Promise<ICachedDocument> {
    // Invoca reprocessamento real no Electron Main
    return this.bridge.reprocessCachedDocument(entryId, profile);
  }

  /**
   * Abre o diálogo nativo do sistema e grava a planilha .xlsx válida no caminho escolhido pelo usuário.
   */
  public async exportSpreadsheet(
    table: IExtractedTable,
    options: IExportOptions,
  ): Promise<{ filePath: string; exportedRows: number }> {
    // Remove proxies reativos do Vue/Pinia para evitar erro de Structured Clone no ipcRenderer.invoke
    const plainTable = JSON.parse(JSON.stringify(table)) as IExtractedTable;
    const plainOptions = JSON.parse(JSON.stringify(options)) as IExportOptions;
    const result = await this.bridge.exportTableToXlsx(plainTable, plainOptions);
    if (!result) {
      return {
        filePath: '(exportação cancelada pelo usuário)',
        exportedRows: 0,
      };
    }
    return result;
  }

  /**
   * Exporta todas as tabelas de um arquivo PDF em abas separadas dentro de um único .xlsx.
   */
  public async exportAllTablesSpreadsheet(
    fileName: string,
    tables: IExtractedTable[],
    options: Pick<IExportOptions, 'includeHeader' | 'rowScope'>,
  ): Promise<{ filePath: string; exportedRows: number; sheetCount: number }> {
    const plainTables = JSON.parse(JSON.stringify(tables)) as IExtractedTable[];
    const plainOptions = JSON.parse(JSON.stringify(options)) as Pick<
      IExportOptions,
      'includeHeader' | 'rowScope'
    >;
    const result = await this.bridge.exportAllTablesToXlsx(fileName, plainTables, plainOptions);
    if (!result) {
      return {
        filePath: '(exportação cancelada pelo usuário)',
        exportedRows: 0,
        sheetCount: 0,
      };
    }
    return result;
  }

  /**
   * Consulta na máquina os agentes/modelos instalados via CLI agy no Main Process.
   */
  public async discoverInstalledAgents(): Promise<IAgentDescriptor[]> {
    return this.bridge.discoverInstalledAgents();
  }

  /**
   * Executa comando autorizado pelo usuário via CLI `agy --dangerously-skip-permissions` no Main Process.
   */
  public async runAgentTableCommand(
    agent: IAgentDescriptor,
    prompt: string,
    activeTable: IExtractedTable,
    options?: {
      projectId?: string;
      cloudDataApproved?: boolean;
      continuation?: IAgentToolContinuation;
    },
  ): Promise<IAgentTableCommandResponse> {
    // Remove proxies reativos do Vue antes de enviar objetos pelo canal IPC do Electron
    const plainTable = JSON.parse(JSON.stringify(activeTable)) as IExtractedTable;
    const plainAgent = JSON.parse(JSON.stringify(agent)) as IAgentDescriptor;
    const plainOptions = options
      ? (JSON.parse(JSON.stringify(options)) as {
          projectId?: string;
          cloudDataApproved?: boolean;
          continuation?: IAgentToolContinuation;
        })
      : undefined;
    return this.bridge.runAgentTableCommand(plainAgent, prompt, plainTable, plainOptions);
  }

  /**
   * Lista todas as permissões cruas ativas (máquina, projeto e uma vez) via Electron IPC.
   */
  public async listPermissions(projectId?: string): Promise<IPermissionSnapshot> {
    return this.bridge.listPermissions(projectId);
  }

  /**
   * Concede uma ou mais chaves cruas de permissão no escopo selecionado pelo usuário.
   */
  public async grantPermissions(
    permissionKeys: string[],
    scope: PermissionGrantScope,
    projectId?: string,
  ): Promise<IPermissionSnapshot> {
    return this.bridge.grantPermissions([...permissionKeys], scope, projectId);
  }

  /**
   * Revoga uma chave crua de permissão previamente autorizada.
   */
  public async revokePermission(
    permissionKey: string,
    scope: PermissionGrantScope,
    projectId?: string,
  ): Promise<IPermissionSnapshot> {
    return this.bridge.revokePermission(permissionKey, scope, projectId);
  }

  /**
   * Consulta no Main Process o catálogo vivo de ferramentas registradas para o Índice de Ajuda.
   */
  public async listToolsCatalog(): Promise<IToolDescriptorForUi[]> {
    return this.bridge.listToolsCatalog();
  }

  /**
   * Carrega do disco (~/.extract/preferences.json) o agente/modelo padrão salvo pelo usuário.
   */
  public async loadAgentPreferences(): Promise<IAgentPreferences> {
    return this.bridge.loadAgentPreferences();
  }

  /**
   * Persiste em disco (~/.extract/preferences.json) o último agente/modelo escolhido como padrão.
   */
  public async saveAgentPreferences(preferences: IAgentPreferences): Promise<void> {
    const plainPrefs = JSON.parse(JSON.stringify(preferences)) as IAgentPreferences;
    return this.bridge.saveAgentPreferences(plainPrefs);
  }

  /**
   * Carrega do disco (~/.extract/conversations/) as sessões de chat de um projeto.
   */
  public async loadProjectConversations(
    projectId: string,
  ): Promise<IChatConversationStoreSnapshot> {
    return this.bridge.loadProjectConversations(projectId);
  }

  /**
   * Persiste em disco (~/.extract/conversations/) as sessões de chat de um projeto.
   */
  public async saveProjectConversations(
    projectId: string,
    snapshot: IChatConversationStoreSnapshot,
  ): Promise<void> {
    const plainSnapshot = JSON.parse(JSON.stringify(snapshot)) as IChatConversationStoreSnapshot;
    return this.bridge.saveProjectConversations(projectId, plainSnapshot);
  }

  /**
   * Encaminha ao Main Process o registro de decisão local ou feedback do usuário para o log JSONL de ML.
   */
  public async appendDecisionLog(entry: IAgentDecisionLogEntry): Promise<void> {
    const plainEntry = JSON.parse(JSON.stringify(entry)) as IAgentDecisionLogEntry;
    await this.bridge.appendDecisionLog?.(plainEntry);
  }

  /**
   * Inscreve um ouvinte para receber em tempo real as etapas de execução emitidas pelo Main Process.
   */
  public onAgentStepEvent(listener: (step: IChatExecutionStep) => void): () => void {
    return this.bridge.onAgentStepEvent?.(listener) ?? (() => {});
  }
}
