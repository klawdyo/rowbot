import { createHash } from 'node:crypto';
import { readdirSync } from 'node:fs';
import { copyFile, mkdir, readFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import type { IExtractPdfTablesOutput } from '../../pdf-extraction/application/extract-pdf-tables.use-case';
import type {
  ICacheEntrySummary,
  ICachedDocument,
} from '../domain/cache-entry.interface';
import type { ICacheRepositoryPort } from '../ports/cache-repository.port.interface';
import { writeJsonAtomically } from '../../../shared/adapters/atomic-json-file.helper';

/**
 * Formata uma data ISO em rótulo compacto legível para a lista de recentes.
 */
function formatTimestampLabel(date: Date): string {
  // Constrói data e hora no formato DD/MM/AAAA HH:mm
  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const year = date.getFullYear();
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${day}/${month}/${year} ${hours}:${minutes}`;
}

/**
 * Resolve o diretório padrão de dados do Rowbot em AppData do usuário (nunca em Documentos).
 */
export function resolveDefaultExtractHomeDirectory(): string {
  // No Windows, persiste em %APPDATA%\Rowbot dentro da pasta do usuário (nunca em Documentos)
  if (process.platform === 'win32') {
    const appDataDir = process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming');
    return path.join(appDataDir, 'Rowbot');
  }

  // No macOS, segue o padrão ~/Library/Application Support/Rowbot
  if (process.platform === 'darwin') {
    return path.join(os.homedir(), 'Library', 'Application Support', 'Rowbot');
  }

  // No Linux/outros Unix, utiliza XDG_CONFIG_HOME ou ~/.config/Rowbot
  const configDir = process.env.XDG_CONFIG_HOME || path.join(os.homedir(), '.config');
  return path.join(configDir, 'Rowbot');
}

/**
 * Adaptador de cache em sistema de arquivos que persiste PDFs copiados e extrações em ~/.extract/.
 */
export class HomeDirectoryCacheAdapter implements ICacheRepositoryPort {
  private readonly rootDir: string;

  /**
   * Inicializa o repositório de cache com base em ~/.extract/ ou em um diretório injetado para testes TDD.
   */
  constructor(customRootDir?: string) {
    // Define o diretório raiz respeitando injeção de dependência em testes isolados
    this.rootDir = customRootDir ?? resolveDefaultExtractHomeDirectory();
  }

  /**
   * Retorna o caminho absoluto do diretório raiz de cache ativo.
   */
  public getRootDirectory(): string {
    // Expõe a raiz configurada para diagnóstico e exibição na interface
    return this.rootDir;
  }

  /**
   * Retorna o caminho absoluto da cópia preservada do arquivo original (.pdf, .xlsx, .xls, .csv) no cache.
   */
  public getCachedPdfPath(entryId: string): string {
    const entryDir = path.join(this.rootDir, 'cache', entryId);

    // Procura o arquivo original preservado independente da extensão (original.pdf, original.xlsx, etc.)
    try {
      const files = readdirSync(entryDir);
      const originalFile = files.find((name) => /^original\.[^.]+$/i.test(name));
      if (originalFile) {
        return path.join(entryDir, originalFile);
      }
    } catch {
      // Ignora erro de leitura quando o diretório ainda não existe e usa o fallback padrão
    }

    // Fallback padrão para entradas legadas ou ainda não gravadas
    return path.join(entryDir, 'original.pdf');
  }

  /**
   * Lista todas as entradas recentes registradas em ~/.extract/index.json da mais nova para a mais antiga.
   */
  public async listRecentEntries(): Promise<ICacheEntrySummary[]> {
    // Tenta ler o índice rápido e devolve lista vazia quando ainda não foi inicializado
    const indexPath = path.join(this.rootDir, 'index.json');
    try {
      const raw = await readFile(indexPath, 'utf-8');
      const parsed = JSON.parse(raw) as ICacheEntrySummary[];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  /**
   * Copia o PDF original para ~/.extract/cache/<entry-id>/original.pdf e salva metadados e dados extraídos.
   */
  public async saveExtractionFromPdfPath(
    sourcePdfPath: string,
    extraction: IExtractPdfTablesOutput,
  ): Promise<ICachedDocument> {
    // Calcula hash SHA-256 do conteúdo do PDF para rastreabilidade e geração de ID estável
    const fileBytes = await readFile(sourcePdfPath);
    const sha256 = createHash('sha256').update(fileBytes).digest('hex');
    const fileName = path.basename(sourcePdfPath);
    const ext = path.extname(fileName).toLowerCase() || '.pdf';
    const slug = fileName
      .toLowerCase()
      .replace(/\.(pdf|xlsx|xls|csv|tsv)$/i, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 28);
    const entryId = `${slug || 'arquivo'}-${sha256.slice(0, 8)}`;

    // Prepara o diretório dedicado da entrada e copia o arquivo original de forma imutável
    const entryDir = path.join(this.rootDir, 'cache', entryId);
    await mkdir(entryDir, { recursive: true });
    await copyFile(sourcePdfPath, path.join(entryDir, `original${ext}`));

    // Calcula totalizadores da extração para o resumo e índice de recentes
    const totalRows = extraction.tables.reduce((sum, table) => sum + table.rows.length, 0);
    const totalIssues = extraction.tables.reduce((sum, table) => sum + table.issues.length, 0);

    const summary: ICacheEntrySummary = {
      id: entryId,
      fileName,
      sourcePath: sourcePdfPath,
      cacheDirectoryPath: entryDir,
      analyzedAt: formatTimestampLabel(new Date()),
      tableCount: extraction.tables.length,
      totalRows,
      totalIssues,
    };

    const cachedDocument: ICachedDocument = {
      summary,
      diagnostics: extraction.diagnostics,
      tables: extraction.tables,
      mergeCandidates: extraction.mergeCandidates,
    };

    // Grava atomicamente meta.json, extracted.json, working-state.json e atualiza index.json
    await writeJsonAtomically(path.join(entryDir, 'meta.json'), {
      ...summary,
      sha256,
      fileSizeBytes: fileBytes.byteLength,
      updatedAtIso: new Date().toISOString(),
    });
    await writeJsonAtomically(path.join(entryDir, 'extracted.json'), cachedDocument);
    await writeJsonAtomically(path.join(entryDir, 'working-state.json'), cachedDocument);
    await this.upsertIndexSummary(summary);

    return cachedDocument;
  }

  /**
   * Atualiza o working-state.json e o índice de recentes após edições ou unificações feitas pelo usuário.
   */
  public async saveWorkingState(document: ICachedDocument): Promise<void> {
    // Impede que documentos pertencentes a projetos multi-PDF vazem para o cache legado (index.json)
    if (document.projectId) {
      return;
    }

    // Persiste o estado de trabalho atualizado e sincroniza os contadores do índice
    const entryDir = path.join(this.rootDir, 'cache', document.summary.id);
    await writeJsonAtomically(path.join(entryDir, 'working-state.json'), document);
    await this.upsertIndexSummary(document.summary);
  }

  /**
   * Carrega um documento completo salvo anteriormente em ~/.extract/cache/<entry-id>/.
   */
  public async loadDocument(entryId: string): Promise<ICachedDocument> {
    // Lê preferencialmente working-state.json com fallback para extracted.json
    const entryDir = path.join(this.rootDir, 'cache', entryId);
    try {
      const workingRaw = await readFile(path.join(entryDir, 'working-state.json'), 'utf-8');
      return JSON.parse(workingRaw) as ICachedDocument;
    } catch {
      const extractedRaw = await readFile(path.join(entryDir, 'extracted.json'), 'utf-8');
      return JSON.parse(extractedRaw) as ICachedDocument;
    }
  }

  /**
   * Remove com segurança a pasta da entrada em ~/.extract/cache/<entry-id>/ e atualiza index.json.
   */
  public async deleteEntry(entryId: string): Promise<void> {
    // Valida identificador para impedir path traversal fora de cache/
    const safeId = path.basename(entryId.trim());
    if (!safeId || safeId === '.' || safeId === '..') {
      return;
    }

    // Remove o diretório da entrada no cache com retries para estabilidade no Windows e atualiza index.json
    const entryDir = path.join(this.rootDir, 'cache', safeId);
    await rm(entryDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 });

    const existing = await this.listRecentEntries();
    const filtered = existing.filter((item) => item.id !== safeId);
    await writeJsonAtomically(path.join(this.rootDir, 'index.json'), filtered);
  }

  /**
   * Insere ou move para o topo um resumo de entrada no arquivo index.json de recentes.
   */
  private async upsertIndexSummary(summary: ICacheEntrySummary): Promise<void> {
    // Remove eventual registro anterior com mesmo ID e insere o mais recente no topo
    const existing = await this.listRecentEntries();
    const filtered = existing.filter((item) => item.id !== summary.id);
    const updated = [summary, ...filtered].slice(0, 50);
    await writeJsonAtomically(path.join(this.rootDir, 'index.json'), updated);
  }
}
