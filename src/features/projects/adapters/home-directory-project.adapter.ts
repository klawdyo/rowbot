import { createHash, randomUUID } from 'node:crypto';
import { access, copyFile, mkdir, readFile, rm } from 'node:fs/promises';
import path from 'node:path';
import { resolveDefaultExtractHomeDirectory } from '../../cache-storage/adapters/home-directory-cache.adapter';
import { writeJsonAtomically } from '../../../shared/adapters/atomic-json-file.helper';
import type { IExtractPdfTablesOutput } from '../../pdf-extraction/application/extract-pdf-tables.use-case';
import type {
  IExtractProject,
  IExtractProjectSummary,
  IProjectPdfFileRecord,
  IProjectPdfFileSummary,
} from '../domain/extract-project.interface';
import type { IProjectRepositoryPort } from '../ports/project-repository.port.interface';

interface IStoredProjectManifest {
  summary: IExtractProjectSummary;
  approvedPermissionKeys: string[];
  fileSummaries: IProjectPdfFileSummary[];
}

// Reutiliza o gravador atômico compartilhado mantendo compatibilidade nas chamadas internas
const writeJsonAtomic = writeJsonAtomically;

/**
 * Formata um slug limpo e curto para compor identificadores legíveis de projeto e arquivo.
 */
function toSlug(raw: string, fallback: string): string {
  const cleaned = raw
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\.pdf$/i, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 28);
  return cleaned || fallback;
}

/**
 * Adaptador de repositório para projetos multi-PDF em ~/.extract/projects/ (nunca em Documentos).
 */
export class HomeDirectoryProjectAdapter implements IProjectRepositoryPort {
  private readonly rootDir: string;

  /**
   * Inicializa o repositório apontando para ~/.extract/ ou um diretório isolado em testes TDD.
   */
  constructor(customRootDir?: string) {
    this.rootDir = customRootDir ?? resolveDefaultExtractHomeDirectory();
  }

  /**
   * Retorna o diretório raiz configurado (~/.extract).
   */
  public getRootDirectory(): string {
    return this.rootDir;
  }

  /**
   * Lista os resumos de todos os projetos multi-PDF salvos em ~/.extract/projects-index.json.
   */
  public async listProjects(): Promise<IExtractProjectSummary[]> {
    const indexPath = path.join(this.rootDir, 'projects-index.json');
    try {
      const raw = await readFile(indexPath, 'utf-8');
      const parsed = JSON.parse(raw) as IExtractProjectSummary[];
      if (!Array.isArray(parsed)) {
        return [];
      }

      // Filtra apenas projetos cujo manifesto project.json realmente existe no disco
      const checks = await Promise.all(
        parsed.map(async (item) => {
          try {
            await access(this.getProjectManifestPath(item.projectId));
            return item;
          } catch {
            return null;
          }
        }),
      );
      const validProjects = checks.filter((item): item is IExtractProjectSummary => item !== null);

      // Remove entradas órfãs do índice global para evitar erros em operações futuras
      if (validProjects.length !== parsed.length) {
        await writeJsonAtomic(indexPath, validProjects);
      }

      return validProjects;
    } catch {
      return [];
    }
  }

  /**
   * Cria um novo projeto vazio pronto para receber um ou múltiplos arquivos PDF.
   */
  public async createProject(name: string): Promise<IExtractProject> {
    const cleanName = name.trim() || 'Novo Projeto';
    const projectId = `${toSlug(cleanName, 'projeto')}-${randomUUID().slice(0, 8)}`;
    const projectDir = path.join(this.rootDir, 'projects', projectId);
    const nowIso = new Date().toISOString();

    const summary: IExtractProjectSummary = {
      projectId,
      name: cleanName,
      projectDirectoryPath: projectDir,
      createdAt: nowIso,
      updatedAt: nowIso,
      fileCount: 0,
      tableCount: 0,
      totalRows: 0,
      totalIssues: 0,
    };

    const manifest: IStoredProjectManifest = {
      summary,
      approvedPermissionKeys: [],
      fileSummaries: [],
    };

    await writeJsonAtomic(path.join(projectDir, 'project.json'), manifest);
    await this.upsertProjectIndex(summary);

    return {
      summary,
      approvedPermissionKeys: [],
      files: [],
    };
  }

  /**
   * Carrega um projeto completo com todos os seus arquivos PDF e estados editados de trabalho.
   */
  public async loadProject(projectId: string): Promise<IExtractProject> {
    const manifest = await this.readProjectManifest(projectId);
    const files: IProjectPdfFileRecord[] = [];

    for (const fileSummary of manifest.fileSummaries) {
      const fileDir = path.join(
        this.rootDir,
        'projects',
        projectId,
        'files',
        fileSummary.fileId,
      );
      const recordRaw = await readFile(path.join(fileDir, 'working-state.json'), 'utf-8');
      files.push(JSON.parse(recordRaw) as IProjectPdfFileRecord);
    }

    return {
      summary: manifest.summary,
      approvedPermissionKeys: manifest.approvedPermissionKeys,
      files,
    };
  }

  /**
   * Copia um arquivo PDF para dentro do projeto, salva extração/estado de trabalho e atualiza totalizadores.
   */
  public async addPdfFileToProject(
    projectId: string,
    sourcePdfPath: string,
    extraction: IExtractPdfTablesOutput,
  ): Promise<{ project: IExtractProject; addedFile: IProjectPdfFileRecord }> {
    const manifest = await this.readProjectManifest(projectId);
    const pdfBytes = await readFile(sourcePdfPath);
    const sha256 = createHash('sha256').update(pdfBytes).digest('hex');
    const fileName = path.basename(sourcePdfPath);
    const fileId = `${toSlug(fileName, 'arquivo')}-${sha256.slice(0, 8)}`;

    const fileDir = path.join(this.rootDir, 'projects', projectId, 'files', fileId);
    const cachedPdfPath = path.join(fileDir, 'original.pdf');
    await mkdir(fileDir, { recursive: true });
    await copyFile(sourcePdfPath, cachedPdfPath);

    const totalRows = extraction.tables.reduce((sum, tbl) => sum + tbl.rows.length, 0);
    const totalIssues = extraction.tables.reduce((sum, tbl) => sum + tbl.issues.length, 0);

    const fileSummary: IProjectPdfFileSummary = {
      fileId,
      fileName,
      sourcePath: sourcePdfPath,
      cachedPdfPath,
      addedAt: new Date().toISOString(),
      tableCount: extraction.tables.length,
      totalRows,
      totalIssues,
    };

    const fileRecord: IProjectPdfFileRecord = {
      summary: fileSummary,
      diagnostics: extraction.diagnostics,
      tables: extraction.tables,
      mergeCandidates: extraction.mergeCandidates,
    };

    // Grava metadados, extração bruta e estado de trabalho editável
    await writeJsonAtomic(path.join(fileDir, 'meta.json'), {
      ...fileSummary,
      sha256,
      fileSizeBytes: pdfBytes.byteLength,
    });
    await writeJsonAtomic(path.join(fileDir, 'extracted.json'), fileRecord);
    await writeJsonAtomic(path.join(fileDir, 'working-state.json'), fileRecord);

    // Atualiza o manifesto do projeto substituindo caso o mesmo arquivo já exista
    const otherFiles = manifest.fileSummaries.filter((f) => f.fileId !== fileId);
    manifest.fileSummaries = [...otherFiles, fileSummary];
    this.recomputeManifestTotals(manifest);

    await writeJsonAtomic(this.getProjectManifestPath(projectId), manifest);
    await this.upsertProjectIndex(manifest.summary);

    const project = await this.loadProject(projectId);
    return { project, addedFile: fileRecord };
  }

  /**
   * Salva alterações de trabalho de um arquivo específico dentro do projeto e recalcula os totais.
   */
  public async saveFileWorkingState(
    projectId: string,
    fileRecord: IProjectPdfFileRecord,
  ): Promise<IExtractProject> {
    const manifest = await this.readProjectManifest(projectId);
    const fileDir = path.join(
      this.rootDir,
      'projects',
      projectId,
      'files',
      fileRecord.summary.fileId,
    );

    fileRecord.summary.tableCount = fileRecord.tables.length;
    fileRecord.summary.totalRows = fileRecord.tables.reduce((acc, tbl) => acc + tbl.rows.length, 0);
    fileRecord.summary.totalIssues = fileRecord.tables.reduce(
      (acc, tbl) => acc + tbl.issues.length,
      0,
    );

    await writeJsonAtomic(path.join(fileDir, 'working-state.json'), fileRecord);

    manifest.fileSummaries = manifest.fileSummaries.map((item) =>
      item.fileId === fileRecord.summary.fileId ? fileRecord.summary : item,
    );
    this.recomputeManifestTotals(manifest);

    await writeJsonAtomic(this.getProjectManifestPath(projectId), manifest);
    await this.upsertProjectIndex(manifest.summary);
    return this.loadProject(projectId);
  }

  /**
   * Renomeia um projeto persistido atualizando o manifesto project.json e o índice global.
   */
  public async renameProject(projectId: string, newName: string): Promise<IExtractProjectSummary> {
    const cleanName = newName.trim();
    if (!cleanName) {
      throw new Error('O nome do projeto não pode ficar vazio.');
    }

    // Atualiza o nome e o timestamp no manifesto do projeto
    const manifest = await this.readProjectManifest(projectId);
    manifest.summary.name = cleanName;
    manifest.summary.updatedAt = new Date().toISOString();

    await writeJsonAtomic(this.getProjectManifestPath(projectId), manifest);
    await this.upsertProjectIndex(manifest.summary);
    return manifest.summary;
  }

  /**
   * Renomeia um arquivo pertencente a um projeto em project.json e working-state.json.
   */
  public async renameProjectFile(
    projectId: string,
    fileId: string,
    newFileName: string,
  ): Promise<IExtractProject> {
    const cleanFileName = newFileName.trim();
    if (!cleanFileName) {
      throw new Error('O nome do arquivo não pode ficar vazio.');
    }

    // Atualiza o nome exibido no manifesto e no estado de trabalho do arquivo
    const manifest = await this.readProjectManifest(projectId);
    const fileDir = path.join(this.rootDir, 'projects', projectId, 'files', fileId);
    const workingStatePath = path.join(fileDir, 'working-state.json');
    const rawWorking = await readFile(workingStatePath, 'utf-8');
    const fileRecord = JSON.parse(rawWorking) as IProjectPdfFileRecord;

    fileRecord.summary.fileName = cleanFileName;
    await writeJsonAtomic(workingStatePath, fileRecord);

    manifest.fileSummaries = manifest.fileSummaries.map((item) =>
      item.fileId === fileId ? { ...item, fileName: cleanFileName } : item,
    );
    manifest.summary.updatedAt = new Date().toISOString();

    await writeJsonAtomic(this.getProjectManifestPath(projectId), manifest);
    await this.upsertProjectIndex(manifest.summary);
    return this.loadProject(projectId);
  }

  /**
   * Remove um arquivo específico de um projeto, apagando seus dados em disco e recalculando os totais.
   */
  public async removeProjectFile(projectId: string, fileId: string): Promise<IExtractProject> {
    const manifest = await this.readProjectManifest(projectId);
    const remainingFiles = manifest.fileSummaries.filter((item) => item.fileId !== fileId);

    // Apaga o diretório isolado do arquivo dentro do projeto
    const fileDir = path.join(this.rootDir, 'projects', projectId, 'files', fileId);
    await rm(fileDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 });

    manifest.fileSummaries = remainingFiles;
    this.recomputeManifestTotals(manifest);

    await writeJsonAtomic(this.getProjectManifestPath(projectId), manifest);
    await this.upsertProjectIndex(manifest.summary);
    return this.loadProject(projectId);
  }

  /**
   * Remove permanentemente um projeto do disco (~/.extract/projects/<projectId>) e do índice.
   */
  public async deleteProject(projectId: string): Promise<void> {
    const projectDir = path.join(this.rootDir, 'projects', projectId);
    await rm(projectDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 });

    // Remove o projeto do índice global projects-index.json
    const existing = await this.listProjects();
    const filtered = existing.filter((item) => item.projectId !== projectId);
    await writeJsonAtomic(path.join(this.rootDir, 'projects-index.json'), filtered);
  }

  /**
   * Concede permissão persistente no escopo de um projeto para uma chave crua de ferramenta/comando.
   */
  public async grantProjectPermission(projectId: string, permissionKey: string): Promise<string[]> {
    const manifest = await this.readProjectManifest(projectId);
    if (!manifest.approvedPermissionKeys.includes(permissionKey)) {
      manifest.approvedPermissionKeys.push(permissionKey);
      manifest.summary.updatedAt = new Date().toISOString();
      await writeJsonAtomic(this.getProjectManifestPath(projectId), manifest);
    }
    return [...manifest.approvedPermissionKeys];
  }

  /**
   * Revoga uma permissão previamente concedida no escopo do projeto.
   */
  public async revokeProjectPermission(projectId: string, permissionKey: string): Promise<string[]> {
    const manifest = await this.readProjectManifest(projectId);
    manifest.approvedPermissionKeys = manifest.approvedPermissionKeys.filter(
      (key) => key !== permissionKey,
    );
    manifest.summary.updatedAt = new Date().toISOString();
    await writeJsonAtomic(this.getProjectManifestPath(projectId), manifest);
    return [...manifest.approvedPermissionKeys];
  }

  /**
   * Lista todas as chaves de permissão aprovadas no escopo do projeto informado.
   */
  public async getProjectPermissions(projectId: string): Promise<string[]> {
    try {
      const manifest = await this.readProjectManifest(projectId);
      return [...manifest.approvedPermissionKeys];
    } catch {
      return [];
    }
  }

  /**
   * Resolve o caminho do arquivo project.json de um projeto.
   */
  private getProjectManifestPath(projectId: string): string {
    return path.join(this.rootDir, 'projects', projectId, 'project.json');
  }

  /**
   * Lê o manifesto estrutural project.json do disco, limpando entradas órfãs caso não exista.
   */
  private async readProjectManifest(projectId: string): Promise<IStoredProjectManifest> {
    const manifestPath = this.getProjectManifestPath(projectId);
    try {
      // Lê e desserializa o manifesto principal do projeto
      const raw = await readFile(manifestPath, 'utf-8');
      return JSON.parse(raw) as IStoredProjectManifest;
    } catch (error) {
      const errCode = (error as NodeJS.ErrnoException)?.code;
      // Quando o manifesto não existe no disco, remove eventual registro órfão do índice e informa erro claro
      if (errCode === 'ENOENT') {
        await this.removeProjectFromIndex(projectId);
        throw new Error(`Projeto "${projectId}" não encontrado no disco (project.json ausente).`);
      }
      throw error;
    }
  }

  /**
   * Remove um projeto do arquivo projects-index.json sem exigir que sua pasta exista no disco.
   */
  private async removeProjectFromIndex(projectId: string): Promise<void> {
    const indexPath = path.join(this.rootDir, 'projects-index.json');
    try {
      // Lê o índice atual e grava novamente sem o identificador informado
      const raw = await readFile(indexPath, 'utf-8');
      const parsed = JSON.parse(raw) as IExtractProjectSummary[];
      if (!Array.isArray(parsed)) {
        return;
      }
      const filtered = parsed.filter((item) => item.projectId !== projectId);
      if (filtered.length !== parsed.length) {
        await writeJsonAtomic(indexPath, filtered);
      }
    } catch {
      // Ignora caso o índice ainda não exista
    }
  }

  /**
   * Recalcula contadores agregados de arquivos, tabelas, linhas e inconsistências no resumo do projeto.
   */
  private recomputeManifestTotals(manifest: IStoredProjectManifest): void {
    manifest.summary.fileCount = manifest.fileSummaries.length;
    manifest.summary.tableCount = manifest.fileSummaries.reduce((acc, f) => acc + f.tableCount, 0);
    manifest.summary.totalRows = manifest.fileSummaries.reduce((acc, f) => acc + f.totalRows, 0);
    manifest.summary.totalIssues = manifest.fileSummaries.reduce(
      (acc, f) => acc + f.totalIssues,
      0,
    );
    manifest.summary.updatedAt = new Date().toISOString();
  }

  /**
   * Insere ou atualiza o resumo do projeto no índice global ~/.extract/projects-index.json.
   */
  private async upsertProjectIndex(summary: IExtractProjectSummary): Promise<void> {
    const existing = await this.listProjects();
    const filtered = existing.filter((item) => item.projectId !== summary.projectId);
    const updated = [summary, ...filtered].slice(0, 100);
    await writeJsonAtomic(path.join(this.rootDir, 'projects-index.json'), updated);
  }
}
