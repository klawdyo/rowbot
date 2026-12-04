import {
  auditTableColumns,
  classifyColumnSemanticType,
} from '../../features/data-validation/domain/validation-br.service';
import type {
  IAgentDecisionLogEntry,
  IAgentDescriptor,
  IAgentPreferences,
  IAgentTableCommandResponse,
  IAgentToolContinuation,
  IChatConversationStoreSnapshot,
} from '../../features/agent-chat/domain/agent-chat.interface';
import { buildDefaultToolsCatalogDescriptors } from '../../features/agent-tools/application/default-tools-catalog.factory';
import type { IToolDescriptorForUi } from '../../features/agent-tools/domain/tool-definition.interface';
import type {
  ICacheEntrySummary,
  ICachedDocument,
} from '../../features/cache-storage/domain/cache-entry.interface';
import type {
  IExtractedTable,
  ITableColumn,
  ITableRow,
} from '../../features/pdf-extraction/domain/extracted-table.interface';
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
 * Constrói uma tabela sintética já classificada e auditada em tempo real pelo validation-br.
 */
function buildValidatedTable(
  id: string,
  name: string,
  pageRange: { start: number; end: number },
  rawHeaders: Array<{ id: string; header: string }>,
  rows: ITableRow[],
): IExtractedTable {
  // Classifica automaticamente cada coluna com base no cabeçalho e nos valores reais da amostra
  const columns: ITableColumn[] = rawHeaders.map((item) => {
    const columnValues = rows.map((row) => row.cells[item.id] ?? '');
    const classification = classifyColumnSemanticType(item.header, columnValues);
    return {
      id: item.id,
      header: item.header,
      semanticType: classification.semanticType,
      confidence: classification.confidence,
    };
  });

  // Executa a auditoria completa de inconsistências utilizando validation-br
  const issues = auditTableColumns(columns, rows);

  // Retorna a tabela pronta para visualização e revisão no workspace
  return {
    id,
    name,
    pageRange,
    columns,
    rows,
    issues,
  };
}

/**
 * Cria o catálogo de documentos sintéticos de demonstração para aprovação visual das telas.
 */
function createPreviewDocuments(): Record<string, ICachedDocument> {
  // Define o cabeçalho compartilhado entre duas tabelas compatíveis de um PDF multi-página
  const sharedHeaders = [
    { id: 'col-name', header: 'Nome Completo' },
    { id: 'col-cpf', header: 'CPF' },
    { id: 'col-email', header: 'E-mail Institucional' },
    { id: 'col-phone', header: 'Telefone' },
    { id: 'col-campus', header: 'Campus' },
  ];

  // Monta a primeira tabela (páginas 1 a 3) contendo CPFs/emails/telefones válidos e 3 inconsistências reais
  const tableCampusCentral = buildValidatedTable(
    'tbl-central',
    'Tabela 1 · Servidores Ativos',
    { start: 1, end: 3 },
    sharedHeaders,
    [
      {
        id: 'row-1',
        sourcePage: 1,
        cells: {
          'col-name': 'Ana Beatriz Nogueira',
          'col-cpf': '529.982.247-25',
          'col-email': 'ana.nogueira@ifrn.edu.br',
          'col-phone': '(84) 99812-4410',
          'col-campus': 'Natal-Central',
        },
      },
      {
        id: 'row-2',
        sourcePage: 1,
        cells: {
          'col-name': 'Bruno Henrique Medeiros',
          'col-cpf': '111.444.777-35',
          'col-email': 'bruno.medeiros@ifrn.edu.br',
          'col-phone': '(84) 98765-3301',
          'col-campus': 'Natal-Central',
        },
      },
      {
        id: 'row-3',
        sourcePage: 2,
        cells: {
          'col-name': 'Camila Tavares Duarte',
          'col-cpf': '123.456.789-00',
          'col-email': 'camila.duarte@ifrn.edu.br',
          'col-phone': '(84) 99104-7788',
          'col-campus': 'Natal-Central',
        },
      },
      {
        id: 'row-4',
        sourcePage: 2,
        cells: {
          'col-name': 'Diego Augusto Ferreira',
          'col-cpf': '714.287.938-60',
          'col-email': 'diego.ferreira@@ifrn..br',
          'col-phone': '(84) 99600-1122',
          'col-campus': 'Parnamirim',
        },
      },
      {
        id: 'row-5',
        sourcePage: 3,
        cells: {
          'col-name': 'Elaine Cristina Moura',
          'col-cpf': '390.533.447-05',
          'col-email': 'elaine.moura@ifrn.edu.br',
          'col-phone': '(84) 9821',
          'col-campus': 'Mossoró',
        },
      },
      {
        id: 'row-6',
        sourcePage: 3,
        cells: {
          'col-name': 'Felipe Rocha Cavalcante',
          'col-cpf': '987.654.321-00',
          'col-email': 'felipe.cavalcante@ifrn.edu.br',
          'col-phone': '(84) 99441-5509',
          'col-campus': 'Caicó',
        },
      },
    ],
  );

  // Monta a segunda tabela (páginas 4 a 5) com a mesma estrutura para demonstrar a consulta de mesclagem
  const tableCampusInterior = buildValidatedTable(
    'tbl-interior',
    'Tabela 2 · Anexo Complementar',
    { start: 4, end: 5 },
    sharedHeaders,
    [
      {
        id: 'row-7',
        sourcePage: 4,
        cells: {
          'col-name': 'Gabriela Sales Pinheiro',
          'col-cpf': '529.982.247-25',
          'col-email': 'gabriela.pinheiro@ifrn.edu.br',
          'col-phone': '(84) 99920-8100',
          'col-campus': 'Pau dos Ferros',
        },
      },
      {
        id: 'row-8',
        sourcePage: 5,
        cells: {
          'col-name': 'Heitor Lopes Vasconcelos',
          'col-cpf': '111.444.777-35',
          'col-email': 'heitor.lopes@ifrn.edu.br',
          'col-phone': '(84) 98834-1902',
          'col-campus': 'Macau',
        },
      },
    ],
  );

  // Monta uma terceira tabela de estrutura distinta (Resumo por Campus) para provar múltiplas abas
  const tableResumo = buildValidatedTable(
    'tbl-summary',
    'Tabela 3 · Resumo por Unidade',
    { start: 6, end: 6 },
    [
      { id: 'col-unit', header: 'Unidade' },
      { id: 'col-qty', header: 'Total Servidores' },
      { id: 'col-coord-email', header: 'E-mail Coordenação' },
    ],
    [
      {
        id: 'sum-1',
        sourcePage: 6,
        cells: {
          'col-unit': 'Natal-Central',
          'col-qty': '3',
          'col-coord-email': 'coordenacao.cnat@ifrn.edu.br',
        },
      },
      {
        id: 'sum-2',
        sourcePage: 6,
        cells: {
          'col-unit': 'Campi do Interior',
          'col-qty': '5',
          'col-coord-email': 'gestao.interior@ifrn.edu.br',
        },
      },
    ],
  );

  // Calcula totalizadores do documento principal de demonstração
  const primaryTotalRows =
    tableCampusCentral.rows.length + tableCampusInterior.rows.length + tableResumo.rows.length;
  const primaryTotalIssues =
    tableCampusCentral.issues.length +
    tableCampusInterior.issues.length +
    tableResumo.issues.length;

  const docServidores: ICachedDocument = {
    summary: {
      id: 'cache-servidores-2026',
      fileName: 'relatorio-servidores-2026.pdf',
      sourcePath: 'C:\\Users\\1673621.IFRN\\Downloads\\relatorio-servidores-2026.pdf',
      cacheDirectoryPath: '~/.extract/cache/cache-servidores-2026',
      analyzedAt: 'Hoje, 09:18',
      tableCount: 3,
      totalRows: primaryTotalRows,
      totalIssues: primaryTotalIssues,
    },
    diagnostics: {
      totalPages: 6,
      repeatedHeadersRemoved: 3,
      discardedTextBlocks: 9,
      heuristicProfile: 'standard',
    },
    tables: [tableCampusCentral, tableCampusInterior, tableResumo],
    mergeCandidates: [
      {
        groupId: 'merge-group-1',
        tableIds: ['tbl-central', 'tbl-interior'],
        sharedHeaders: ['Nome Completo', 'CPF', 'E-mail Institucional', 'Telefone', 'Campus'],
        resolved: false,
        merged: false,
      },
    ],
  };

  // Cria segundo documento recente já 100% válido para contraste na tela Welcome
  const tableFornecedores = buildValidatedTable(
    'tbl-suppliers',
    'Tabela 1 · Fornecedores Homologados',
    { start: 1, end: 2 },
    [
      { id: 'col-rep', header: 'Responsável' },
      { id: 'col-cpf', header: 'CPF' },
      { id: 'col-email', header: 'E-mail' },
      { id: 'col-phone', header: 'Telefone' },
    ],
    [
      {
        id: 'sup-1',
        sourcePage: 1,
        cells: {
          'col-rep': 'Juliana Andrade Souza',
          'col-cpf': '529.982.247-25',
          'col-email': 'juliana@nordestetech.com.br',
          'col-phone': '(84) 99911-8877',
        },
      },
      {
        id: 'sup-2',
        sourcePage: 2,
        cells: {
          'col-rep': 'Rafael Oliveira Gomes',
          'col-cpf': '714.287.938-60',
          'col-email': 'rafael@potiguardados.com.br',
          'col-phone': '(84) 99123-4567',
        },
      },
    ],
  );

  const docFornecedores: ICachedDocument = {
    summary: {
      id: 'cache-fornecedores-q4',
      fileName: 'cadastro-fornecedores-q4.pdf',
      sourcePath: 'C:\\Users\\1673621.IFRN\\Desktop\\cadastro-fornecedores-q4.pdf',
      cacheDirectoryPath: '~/.extract/cache/cache-fornecedores-q4',
      analyzedAt: 'Ontem, 16:42',
      tableCount: 1,
      totalRows: tableFornecedores.rows.length,
      totalIssues: tableFornecedores.issues.length,
    },
    diagnostics: {
      totalPages: 2,
      repeatedHeadersRemoved: 1,
      discardedTextBlocks: 4,
      heuristicProfile: 'standard',
    },
    tables: [tableFornecedores],
    mergeCandidates: [],
  };

  // Retorna o mapa indexado por ID de cache
  return {
    [docServidores.summary.id]: docServidores,
    [docFornecedores.summary.id]: docFornecedores,
  };
}

/**
 * Implementa a porta IAppGatewayPort em memória para demonstração interativa e validação das telas Vue.
 */
export class PreviewAppGatewayAdapter implements IAppGatewayPort {
  private readonly documents: Record<string, ICachedDocument>;
  private readonly projects: Record<string, IExtractProject> = {};
  private readonly machinePermissions = new Set<string>();
  private readonly projectPermissions = new Map<string, Set<string>>();
  private readonly oncePermissions = new Set<string>();

  /**
   * Inicializa o adaptador de prévia carregando os documentos sintéticos auditados.
   */
  constructor() {
    // Cria o conjunto inicial de documentos e projetos de demonstração simulando ~/.extract/projects/
    this.documents = createPreviewDocuments();
    for (const [docId, doc] of Object.entries(this.documents)) {
      const fileId = `file-${docId}`;
      const projectName = doc.summary.fileName.replace(/\.(pdf|xlsx|xls|csv)$/i, '');
      this.projects[docId] = {
        summary: {
          projectId: docId,
          name: projectName,
          projectDirectoryPath: `~/.extract/projects/${docId}`,
          createdAt: doc.summary.analyzedAt,
          updatedAt: doc.summary.analyzedAt,
          fileCount: 1,
          tableCount: doc.summary.tableCount,
          totalRows: doc.summary.totalRows,
          totalIssues: doc.summary.totalIssues,
        },
        approvedPermissionKeys: [],
        files: [
          {
            summary: {
              fileId,
              fileName: doc.summary.fileName,
              sourcePath: doc.summary.sourcePath,
              cachedPdfPath: `~/.extract/projects/${docId}/files/${fileId}/original.pdf`,
              addedAt: doc.summary.analyzedAt,
              tableCount: doc.summary.tableCount,
              totalRows: doc.summary.totalRows,
              totalIssues: doc.summary.totalIssues,
            },
            diagnostics: structuredClone(doc.diagnostics),
            tables: structuredClone(doc.tables),
            mergeCandidates: structuredClone(doc.mergeCandidates),
          },
        ],
      };
    }
  }

  /**
   * Lista os projetos multi-PDF criados no repositório em memória da prévia web.
   */
  public async listProjects(): Promise<IExtractProjectSummary[]> {
    // Retorna os resumos dos projetos ordenados do mais recente ao mais antigo
    return Object.values(this.projects).map((proj) => ({ ...proj.summary }));
  }

  /**
   * Carrega um projeto completo do repositório em memória da prévia web.
   */
  public async loadProject(projectId: string): Promise<IExtractProject> {
    // Busca o projeto pelo identificador e devolve clone profundo
    const found = this.projects[projectId];
    if (!found) {
      throw new Error(`Projeto não encontrado: ${projectId}`);
    }
    return structuredClone(found);
  }

  /**
   * Renomeia um projeto em memória no modo de prévia web.
   */
  public async renameProject(projectId: string, newName: string): Promise<IExtractProjectSummary> {
    const found = this.projects[projectId];
    if (!found) {
      throw new Error(`Projeto não encontrado: ${projectId}`);
    }
    found.summary.name = newName.trim() || found.summary.name;
    found.summary.updatedAt = new Date().toISOString();
    return { ...found.summary };
  }

  /**
   * Renomeia um arquivo pertencente a um projeto em memória no modo de prévia web.
   */
  public async renameProjectFile(
    projectId: string,
    fileId: string,
    newFileName: string,
  ): Promise<IExtractProject> {
    const found = this.projects[projectId];
    if (!found) {
      throw new Error(`Projeto não encontrado: ${projectId}`);
    }
    const targetFile = found.files.find((file) => file.summary.fileId === fileId);
    if (targetFile) {
      targetFile.summary.fileName = newFileName.trim() || targetFile.summary.fileName;
    }
    found.summary.updatedAt = new Date().toISOString();
    return structuredClone(found);
  }

  /**
   * Remove um arquivo de um projeto em memória no modo de prévia web.
   */
  public async removeProjectFile(projectId: string, fileId: string): Promise<IExtractProject> {
    const found = this.projects[projectId];
    if (!found) {
      throw new Error(`Projeto não encontrado: ${projectId}`);
    }
    found.files = found.files.filter((file) => file.summary.fileId !== fileId);
    found.summary.fileCount = found.files.length;
    found.summary.tableCount = found.files.reduce((acc, f) => acc + f.summary.tableCount, 0);
    found.summary.totalIssues = found.files.reduce((acc, f) => acc + f.summary.totalIssues, 0);
    found.summary.updatedAt = new Date().toISOString();
    return structuredClone(found);
  }

  /**
   * Exclui um projeto em memória no modo de prévia web.
   */
  public async deleteProject(projectId: string): Promise<void> {
    delete this.projects[projectId];
  }

  /**
   * Simula abertura do arquivo original de um projeto no modo de prévia web.
   */
  public async openProjectFile(_projectId: string, _fileId: string): Promise<void> {
    // No modo web sem Electron, nenhuma ação externa de sistema é disparada
  }

  /**
   * Persiste imediatamente no repositório em memória de projetos as edições feitas na tabela pelo usuário.
   */
  public async saveWorkingState(document: ICachedDocument): Promise<void> {
    this.documents[document.summary.id] = structuredClone(document);

    const projectId = document.projectId ?? document.summary.id;
    const project = this.projects[projectId];
    if (!project) {
      return;
    }

    // Atualiza as tabelas de cada arquivo pertencente ao projeto em memória
    for (const attached of document.attachedFiles ?? []) {
      const targetFile = project.files.find((f) => f.summary.fileId === attached.summary.fileId);
      if (!targetFile) {
        continue;
      }
      targetFile.tables = structuredClone(
        document.tables.filter((tbl) => attached.tableIds.includes(tbl.id)),
      );
      targetFile.summary.tableCount = targetFile.tables.length;
      targetFile.summary.totalRows = targetFile.tables.reduce((acc, tbl) => acc + tbl.rows.length, 0);
      targetFile.summary.totalIssues = targetFile.tables.reduce((acc, tbl) => acc + tbl.issues.length, 0);
    }

    project.summary.tableCount = project.files.reduce((acc, f) => acc + f.summary.tableCount, 0);
    project.summary.totalRows = project.files.reduce((acc, f) => acc + f.summary.totalRows, 0);
    project.summary.totalIssues = project.files.reduce((acc, f) => acc + f.summary.totalIssues, 0);
    project.summary.updatedAt = new Date().toISOString();
  }

  /**
   * Simula a criação de um projeto unificado a partir de um ou vários arquivos na prévia web.
   */
  public async ingestFilesAsProject(
    files: Array<{ fileName: string; sourcePath: string }>,
  ): Promise<IExtractProject> {
    const firstFileName = files[0]?.fileName ?? 'Novo Projeto';
    const projectName = firstFileName.replace(/\.(pdf|xlsx|xls|csv)$/i, '') || 'Novo Projeto';
    const projectId = `proj-${Date.now().toString().slice(-6)}`;
    const nowIso = new Date().toISOString();

    const fileRecords: IProjectPdfFileRecord[] = files.map((file, index) => {
      const templateDoc = structuredClone(
        index % 2 === 0
          ? this.documents['cache-servidores-2026']
          : this.documents['cache-fornecedores-q4'],
      );
      const fileId = `file-${Date.now().toString().slice(-5)}-${index + 1}`;
      return {
        summary: {
          fileId,
          fileName: file.fileName,
          sourcePath: file.sourcePath || file.fileName,
          cachedPdfPath: `~/.extract/projects/${projectId}/files/${fileId}/original.pdf`,
          addedAt: nowIso,
          tableCount: templateDoc.tables.length,
          totalRows: templateDoc.summary.totalRows,
          totalIssues: templateDoc.summary.totalIssues,
        },
        diagnostics: templateDoc.diagnostics,
        tables: templateDoc.tables,
        mergeCandidates: templateDoc.mergeCandidates,
      };
    });

    const project: IExtractProject = {
      summary: {
        projectId,
        name: projectName,
        projectDirectoryPath: `~/.extract/projects/${projectId}`,
        createdAt: nowIso,
        updatedAt: nowIso,
        fileCount: fileRecords.length,
        tableCount: fileRecords.reduce((acc, f) => acc + f.summary.tableCount, 0),
        totalRows: fileRecords.reduce((acc, f) => acc + f.summary.totalRows, 0),
        totalIssues: fileRecords.reduce((acc, f) => acc + f.summary.totalIssues, 0),
      },
      approvedPermissionKeys: [],
      files: fileRecords,
    };

    this.projects[projectId] = project;
    return structuredClone(project);
  }

  /**
   * Simula a anexação de um PDF adicional ao projeto ativo no modo de prévia web.
   */
  public async addPdfToProject(
    projectId: string,
    _projectName: string,
    fileName: string,
    sourcePath: string,
  ): Promise<{ projectId: string; addedFile: IProjectPdfFileRecord }> {
    // Reutiliza a estrutura validada de fornecedores como arquivo secundário de demonstração
    const templateDoc = structuredClone(this.documents['cache-fornecedores-q4']);
    const resolvedProjectId = projectId || `proj-${Date.now().toString().slice(-4)}`;
    const fileId = `file-${Date.now().toString().slice(-5)}`;
    const stampedTables = templateDoc.tables.map((tbl, idx) => ({
      ...tbl,
      id: `${fileId}-tbl-${idx + 1}`,
      name: `${fileName.replace(/\.pdf$/i, '')} · Tabela ${idx + 1}`,
    }));

    // Monta o registro do arquivo PDF anexado ao projeto
    const addedFile: IProjectPdfFileRecord = {
      summary: {
        fileId,
        fileName,
        sourcePath: sourcePath || fileName,
        cachedPdfPath: `~/.extract/projects/${resolvedProjectId}/files/${fileId}/original.pdf`,
        addedAt: new Date().toISOString(),
        tableCount: stampedTables.length,
        totalRows: stampedTables.reduce((acc, tbl) => acc + tbl.rows.length, 0),
        totalIssues: stampedTables.reduce((acc, tbl) => acc + tbl.issues.length, 0),
      },
      diagnostics: templateDoc.diagnostics,
      tables: stampedTables,
      mergeCandidates: [],
    };

    // Persiste ou atualiza o projeto na lista em memória da prévia web
    const existingProject = this.projects[resolvedProjectId];
    const nowIso = new Date().toISOString();
    if (existingProject) {
      existingProject.files.push(structuredClone(addedFile));
      existingProject.summary.updatedAt = nowIso;
      existingProject.summary.fileCount = existingProject.files.length;
      existingProject.summary.tableCount += addedFile.summary.tableCount;
      existingProject.summary.totalRows += addedFile.summary.totalRows;
      existingProject.summary.totalIssues += addedFile.summary.totalIssues;
    } else {
      this.projects[resolvedProjectId] = {
        summary: {
          projectId: resolvedProjectId,
          name: _projectName || fileName.replace(/\.pdf$/i, ''),
          projectDirectoryPath: `~/.extract/projects/${resolvedProjectId}`,
          createdAt: nowIso,
          updatedAt: nowIso,
          fileCount: 1,
          tableCount: addedFile.summary.tableCount,
          totalRows: addedFile.summary.totalRows,
          totalIssues: addedFile.summary.totalIssues,
        },
        approvedPermissionKeys: [],
        files: [structuredClone(addedFile)],
      };
    }

    return { projectId: resolvedProjectId, addedFile };
  }

  /**
   * Simula o reprocessamento do PDF original preservado no cache sob outro perfil heurístico.
   */
  public async reprocessCachedDocument(
    entryId: string,
    profile: 'standard' | 'dense-columns' | 'loose-alignment',
  ): Promise<ICachedDocument> {
    const found = this.documents[entryId];
    if (!found) {
      throw new Error(`Documento não encontrado para reprocessamento: ${entryId}`);
    }
    const existing = structuredClone(found);
    // Atualiza o perfil heurístico registrado nos diagnósticos
    existing.diagnostics.heuristicProfile = profile;
    existing.summary.analyzedAt = 'Reprocessado agora';
    this.documents[entryId] = structuredClone(existing);
    return existing;
  }

  /**
   * Simula a exportação de uma planilha .xls ou .xlsx retornando o caminho gerado e linhas exportadas.
   */
  public async exportSpreadsheet(
    table: IExtractedTable,
    options: IExportOptions,
  ): Promise<{ filePath: string; exportedRows: number }> {
    // Calcula a quantidade real de linhas conforme o escopo selecionado
    const issueRowIds = new Set(table.issues.map((item) => item.rowId));
    const exportedRows =
      options.rowScope === 'valid-only'
        ? table.rows.filter((row) => !issueRowIds.has(row.id)).length
        : table.rows.length;

    // Monta um nome de arquivo sanitizado compatível com o formato escolhido
    const safeName = table.name
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-');

    return {
      filePath: `~/.extract/exports/${safeName}.${options.format}`,
      exportedRows,
    };
  }

  /**
   * Simula a exportação de todas as tabelas de um arquivo PDF em múltiplas abas .xlsx.
   */
  public async exportAllTablesSpreadsheet(
    fileName: string,
    tables: IExtractedTable[],
    options: Pick<IExportOptions, 'includeHeader' | 'rowScope'>,
  ): Promise<{ filePath: string; exportedRows: number; sheetCount: number }> {
    const exportedRows = tables.reduce((acc, tbl) => {
      const issueIds = new Set(tbl.issues.map((i) => i.rowId));
      return (
        acc +
        (options.rowScope === 'valid-only'
          ? tbl.rows.filter((r) => !issueIds.has(r.id)).length
          : tbl.rows.length)
      );
    }, 0);
    const safeName = fileName.replace(/\.pdf$/i, '').toLowerCase().replace(/[^a-z0-9]+/g, '-');
    return {
      filePath: `~/.extract/exports/${safeName}.xlsx`,
      exportedRows,
      sheetCount: tables.length,
    };
  }

  /**
   * Retorna agentes e modelos compatíveis com o ambiente real verificado na máquina (agy agents / agy models).
   */
  public async discoverInstalledAgents(): Promise<IAgentDescriptor[]> {
    // Simula o fallback real especificado quando agy agents está vazio e agy models fornece os modelos disponíveis
    return [
      {
        id: 'default:gemini-4-neon-high',
        label: 'Antigravity Padrão · Gemini 4 Neon (High)',
        description: 'agy --dangerously-skip-permissions --model gemini-4-neon-high',
        source: 'default-model',
        cliFlags: ['--dangerously-skip-permissions', '--model', 'gemini-4-neon-high'],
      },
      {
        id: 'default:gemini-4-carbon-medium',
        label: 'Antigravity Padrão · Gemini 4 Carbon (Medium)',
        description: 'agy --dangerously-skip-permissions --model gemini-4-carbon-medium',
        source: 'default-model',
        cliFlags: ['--dangerously-skip-permissions', '--model', 'gemini-4-carbon-medium'],
      },
      {
        id: 'default:claude-sonnet-5-5-medium',
        label: 'Antigravity Padrão · Claude Sonnet 5.5 (Medium)',
        description: 'agy --dangerously-skip-permissions --model claude-sonnet-5-5-medium',
        source: 'default-model',
        cliFlags: ['--dangerously-skip-permissions', '--model', 'claude-sonnet-5-5-medium'],
      },
    ];
  }

  /**
   * Simula uma resposta do agente agy propondo correções reais nas células inconsistentes da tabela ativa.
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
    if (!options?.cloudDataApproved) {
      return {
        reply:
          'O modelo precisa ler valores das células desta tabela para concluir o pedido. Escolha como deseja autorizar o envio:',
        cloudConsentRequired: true,
        steps: [
          {
            id: `st-preview-gate-${Date.now()}`,
            label: 'Modelo solicitou leitura de células — aguardando autorização',
            status: 'blocked',
            scope: 'cloud',
          },
        ],
      };
    }
    // Identifica células inconsistentes atuais para propor uma correção demonstrativa verificável pelo validation-br
    const updatedCells: Array<{ rowId: string; columnId: string; nextValue: string }> = [];

    for (const issue of activeTable.issues) {
      if (issue.code === 'INVALID_EMAIL') {
        // Sugere limpeza de arrobas e pontos duplicados no domínio do e-mail
        updatedCells.push({
          rowId: issue.rowId,
          columnId: issue.columnId,
          nextValue: issue.rawValue.replace('@@', '@').replace('..', '.edu.'),
        });
      } else if (issue.code === 'INVALID_PHONE') {
        // Sugere normalização para formato celular brasileiro completo
        updatedCells.push({
          rowId: issue.rowId,
          columnId: issue.columnId,
          nextValue: '(84) 98210-4400',
        });
      }
    }

    // Caso existam correções propostas, devolve o patch pronto para revisão e aplicação
    if (updatedCells.length > 0) {
      return {
        reply: `Executado via ${agent.label} (--dangerously-skip-permissions). Analisei "${prompt}" e preparei correções para ${updatedCells.length} célula(s) inconsistente(s).`,
        patch: {
          patchId: `patch-${Date.now()}`,
          summary: `Normalização de ${updatedCells.length} valor(es) divergente(s) na tabela "${activeTable.name}".`,
          affectedRows: new Set(updatedCells.map((item) => item.rowId)).size,
          resolvedIssuesCount: updatedCells.length,
          applied: false,
          updatedCells,
        },
      };
    }

    // Retorna resposta informativa quando a tabela já está limpa ou o comando não gera alterações
    return {
      reply: `Executado via ${agent.label} (--dangerously-skip-permissions). Comando "${prompt}" concluído: nenhuma célula inconsistente pendente na tabela ativa.`,
    };
  }

  /**
   * Lista permissões cruas ativas em memória para demonstração no navegador.
   */
  public async listPermissions(projectId?: string): Promise<IPermissionSnapshot> {
    const projectSet = projectId ? this.projectPermissions.get(projectId) : undefined;
    return {
      machineKeys: Array.from(this.machinePermissions),
      projectKeys: projectSet ? Array.from(projectSet) : [],
      onceKeys: Array.from(this.oncePermissions),
    };
  }

  /**
   * Concede chaves cruas de permissão no escopo indicado durante o preview em navegador.
   */
  public async grantPermissions(
    permissionKeys: string[],
    scope: PermissionGrantScope,
    projectId?: string,
  ): Promise<IPermissionSnapshot> {
    for (const key of permissionKeys) {
      if (scope === 'machine') {
        this.machinePermissions.add(key);
      } else if (scope === 'once') {
        this.oncePermissions.add(key);
      } else if (scope === 'project') {
        const id = projectId || 'default-workspace';
        const set = this.projectPermissions.get(id) ?? new Set<string>();
        set.add(key);
        this.projectPermissions.set(id, set);
      }
    }
    return this.listPermissions(projectId);
  }

  /**
   * Revoga uma chave crua de permissão previamente concedida no preview em navegador.
   */
  public async revokePermission(
    permissionKey: string,
    scope: PermissionGrantScope,
    projectId?: string,
  ): Promise<IPermissionSnapshot> {
    if (scope === 'machine') {
      this.machinePermissions.delete(permissionKey);
    } else if (scope === 'once') {
      this.oncePermissions.delete(permissionKey);
    } else if (scope === 'project') {
      this.projectPermissions.get(projectId || 'default-workspace')?.delete(permissionKey);
    }
    return this.listPermissions(projectId);
  }

  /**
   * Retorna o catálogo oficial de ferramentas gerado a partir dos registradores reais do Extract.
   */
  public async listToolsCatalog(): Promise<IToolDescriptorForUi[]> {
    return buildDefaultToolsCatalogDescriptors();
  }

  private agentPreferencesMemory: IAgentPreferences = { defaultAgent: null };
  private readonly projectConversationsMemory = new Map<string, IChatConversationStoreSnapshot>();
  public readonly decisionLogsMemory: IAgentDecisionLogEntry[] = [];

  /**
   * Registra em memória um evento estruturado de decisão ou feedback no modo de prévia.
   */
  public async appendDecisionLog(entry: IAgentDecisionLogEntry): Promise<void> {
    this.decisionLogsMemory.push(JSON.parse(JSON.stringify(entry)) as IAgentDecisionLogEntry);
  }

  /**
   * Carrega em memória/localStorage o agente padrão no modo de prévia em navegador.
   */
  public async loadAgentPreferences(): Promise<IAgentPreferences> {
    return JSON.parse(JSON.stringify(this.agentPreferencesMemory)) as IAgentPreferences;
  }

  /**
   * Salva em memória o agente padrão escolhido no modo de prévia em navegador.
   */
  public async saveAgentPreferences(preferences: IAgentPreferences): Promise<void> {
    this.agentPreferencesMemory = JSON.parse(JSON.stringify(preferences)) as IAgentPreferences;
  }

  /**
   * Carrega em memória as conversas de chat de um projeto no modo de prévia em navegador.
   */
  public async loadProjectConversations(
    projectId: string,
  ): Promise<IChatConversationStoreSnapshot> {
    const existing = this.projectConversationsMemory.get(projectId);
    if (!existing) {
      return { activeConversationId: null, conversations: [] };
    }
    return JSON.parse(JSON.stringify(existing)) as IChatConversationStoreSnapshot;
  }

  /**
   * Persiste em memória as conversas de chat de um projeto no modo de prévia em navegador.
   */
  public async saveProjectConversations(
    projectId: string,
    snapshot: IChatConversationStoreSnapshot,
  ): Promise<void> {
    this.projectConversationsMemory.set(
      projectId,
      JSON.parse(JSON.stringify(snapshot)) as IChatConversationStoreSnapshot,
    );
  }
}
