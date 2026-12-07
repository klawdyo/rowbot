import type { ICachedDocument } from '../../cache-storage/domain/cache-entry.interface';
import type { IExtractedTable } from '../../pdf-extraction/domain/extracted-table.interface';

/**
 * Mantém o estado em memória do documento e da tabela ativa no processo Main,
 * sincronizando alterações das ferramentas locais com a persistência em working-state.json.
 */
export class ActiveWorkspaceStateService {
  private activeDocument: ICachedDocument | null = null;
  private activeTableId: string | null = null;

  /**
   * Inicializa o serviço com a função de persistência do documento atualizado em disco.
   */
  public constructor(
    private readonly persistWorkingState: (document: ICachedDocument) => Promise<void>,
  ) {}

  /**
   * Define o documento ativo e seleciona a tabela ativa inicial.
   */
  public setActiveDocument(document: ICachedDocument | null, tableId?: string | null): void {
    // Limpa o estado caso nenhum documento esteja aberto
    if (!document) {
      this.activeDocument = null;
      this.activeTableId = null;
      return;
    }

    // Armazena a referência do documento ativo e define a tabela selecionada
    this.activeDocument = document;
    if (tableId && document.tables.some((tbl) => tbl.id === tableId)) {
      this.activeTableId = tableId;
      return;
    }

    // Seleciona a primeira tabela disponível por padrão
    this.activeTableId = document.tables[0]?.id ?? null;
  }

  /**
   * Atualiza o identificador da tabela atualmente em foco no workspace.
   */
  public setActiveTableId(tableId: string | null): void {
    // Atualiza o ponteiro apenas se a tabela pertencer ao documento ativo
    if (!this.activeDocument || !tableId) {
      this.activeTableId = null;
      return;
    }
    const exists = this.activeDocument.tables.some((tbl) => tbl.id === tableId);
    this.activeTableId = exists ? tableId : (this.activeDocument.tables[0]?.id ?? null);
  }

  /**
   * Garante que a tabela ativa enviada pelo renderer esteja sincronizada no processo Main,
   * mesmo quando o projeto foi aberto sem nenhuma edição prévia gravada em working-state.
   */
  public ensureActiveTable(table: IExtractedTable, projectId?: string): void {
    // Clona a tabela recebida para evitar mutações compartilhadas inesperadas
    const snapshot = JSON.parse(JSON.stringify(table)) as IExtractedTable;

    // Se o documento ativo já contém esta tabela, apenas atualiza sua versão em memória e foca nela
    if (this.activeDocument && this.activeDocument.tables.some((tbl) => tbl.id === snapshot.id)) {
      const nextTables = this.activeDocument.tables.map((tbl) =>
        tbl.id === snapshot.id ? snapshot : tbl,
      );
      this.activeDocument = this.rebuildDocumentSummary(this.activeDocument, nextTables);
      this.activeTableId = snapshot.id;
      return;
    }

    // Caso não exista documento ativo (ou pertença a outro projeto), cria um contexto mínimo em memória com a tabela
    const resolvedDocId = projectId || snapshot.id;
    this.activeDocument = {
      projectId,
      summary: {
        id: resolvedDocId,
        fileName: snapshot.name,
        sourcePath: '',
        cacheDirectoryPath: '',
        analyzedAt: new Date().toISOString(),
        tableCount: 1,
        totalRows: snapshot.rows.length,
        totalIssues: snapshot.issues.length,
      },
      diagnostics: {
        totalPages: Math.max(1, snapshot.pageRange.end),
        repeatedHeadersRemoved: 0,
        discardedTextBlocks: 0,
        heuristicProfile: 'standard',
      },
      tables: [snapshot],
      mergeCandidates: [],
    };
    this.activeTableId = snapshot.id;
  }

  /**
   * Retorna o documento atualmente ativo ou null quando nenhum estiver carregado.
   */
  public getActiveDocument(): ICachedDocument | null {
    return this.activeDocument;
  }

  /**
   * Retorna a tabela atualmente selecionada no documento ativo (ou a primeira como fallback).
   */
  public getActiveTable(): IExtractedTable | null {
    // Retorna nulo se não houver documento ou tabelas carregadas
    if (!this.activeDocument || this.activeDocument.tables.length === 0) {
      return null;
    }

    // Procura a tabela correspondente ao ID ativo; se não existir, usa a primeira
    const found = this.activeTableId
      ? this.activeDocument.tables.find((tbl) => tbl.id === this.activeTableId)
      : undefined;
    return found ?? this.activeDocument.tables[0] ?? null;
  }

  /**
   * Substitui uma tabela modificada dentro do documento ativo, recalcula os totais e persiste em disco.
   */
  public async saveActiveTable(updatedTable: IExtractedTable): Promise<void> {
    // Ignora silenciosamente se não houver documento ativo carregado
    if (!this.activeDocument) {
      return;
    }

    // Substitui a tabela correspondente preservando as demais
    const nextTables = this.activeDocument.tables.map((tbl) =>
      tbl.id === updatedTable.id ? updatedTable : tbl,
    );
    this.activeDocument = this.rebuildDocumentSummary(this.activeDocument, nextTables);
    this.activeTableId = updatedTable.id;

    // Persiste o working-state.json atualizado no repositório de cache
    await this.persistWorkingState(this.activeDocument);
  }

  /**
   * Substitui toda a lista de tabelas do documento ativo (ex.: após unificação) e persiste em disco.
   */
  public async replaceActiveTables(tables: IExtractedTable[]): Promise<void> {
    // Ignora silenciosamente se não houver documento ativo carregado
    if (!this.activeDocument) {
      return;
    }

    // Atualiza o conjunto de tabelas e recalcula os contadores do resumo
    this.activeDocument = this.rebuildDocumentSummary(this.activeDocument, tables);
    this.activeTableId = tables[0]?.id ?? null;

    // Persiste o working-state.json atualizado no repositório de cache
    await this.persistWorkingState(this.activeDocument);
  }

  /**
   * Recalcula tableCount, totalRows e totalIssues no resumo do documento a partir das tabelas atuais.
   */
  private rebuildDocumentSummary(
    document: ICachedDocument,
    tables: IExtractedTable[],
  ): ICachedDocument {
    // Soma linhas e inconsistências de todas as tabelas atuais
    const totalRows = tables.reduce((acc, tbl) => acc + tbl.rows.length, 0);
    const totalIssues = tables.reduce((acc, tbl) => acc + tbl.issues.length, 0);

    return {
      ...document,
      summary: {
        ...document.summary,
        tableCount: tables.length,
        totalRows,
        totalIssues,
      },
      tables,
    };
  }
}
