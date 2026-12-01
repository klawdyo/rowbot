import type { IExtractBridge } from '../../electron/preload/extract-bridge.interface';
import type {
  IAgentDescriptor,
  IAgentTablePatchSummary,
} from '../../features/agent-chat/domain/agent-chat.interface';
import type {
  ICacheEntrySummary,
  ICachedDocument,
} from '../../features/cache-storage/domain/cache-entry.interface';
import type { IExtractedTable } from '../../features/pdf-extraction/domain/extracted-table.interface';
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
   * Carrega do cache local (~/.extract/) uma extração salva anteriormente.
   */
  public async loadCachedDocument(entryId: string): Promise<ICachedDocument> {
    // Recupera o documento persistido no disco pelo ID da entrada
    return this.bridge.loadCachedDocument(entryId);
  }

  /**
   * Persiste imediatamente em ~/.extract/cache/<id>/working-state.json as alterações feitas na tabela.
   */
  public async saveWorkingState(document: ICachedDocument): Promise<void> {
    // Envia o estado atualizado ao Main Process para gravação atômica em disco
    await this.bridge.saveWorkingState(document);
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
    // Delega gravação real ao adaptador ExcelJS no Main Process
    const result = await this.bridge.exportTableToXlsx(table, options);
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
    const result = await this.bridge.exportAllTablesToXlsx(fileName, plainTables, options);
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
   * Placeholder provisório enquanto a tarefa T09 (bridge CLI agy) é conectada na etapa seguinte.
   */
  public async discoverInstalledAgents(): Promise<IAgentDescriptor[]> {
    // Retorna lista vazia informando que a descoberta real via agy entra na tarefa T09
    return [];
  }

  /**
   * Placeholder provisório enquanto a tarefa T09 (bridge CLI agy) é conectada na etapa seguinte.
   */
  public async runAgentTableCommand(
    _agent: IAgentDescriptor,
    _prompt: string,
    _activeTable: IExtractedTable,
  ): Promise<{ reply: string; patch?: IAgentTablePatchSummary }> {
    // Informa de forma transparente que a integração real de chat agy pertence à próxima tarefa (T09)
    return {
      reply: 'Integração real da CLI agy será ativada na tarefa T09; extração PDF e exportação .xlsx já estão 100% operacionais.',
    };
  }
}
