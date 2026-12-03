import { readdir, readFile, realpath, stat } from 'node:fs/promises';
import path from 'node:path';
import type {
  IFileSearchHit,
  IFileStatInfo,
  ILocalDirectoryEntry,
  ILocalFilesystemPort,
} from '../ports/local-filesystem.port.interface';

/**
 * Implementa a porta ILocalFilesystemPort usando fs/promises do Node.js com limites seguros de profundidade e tamanho.
 */
export class NodeFilesystemAdapter implements ILocalFilesystemPort {
  /**
   * Lista arquivos e subdiretórios imediatos de um caminho na máquina.
   */
  public async listDirectory(directoryPath: string): Promise<ILocalDirectoryEntry[]> {
    // Resolve o diretório alvo e enumera entradas com tipos
    const resolvedDir = path.resolve(directoryPath);
    const entries = await readdir(resolvedDir, { withFileTypes: true });
    const items: ILocalDirectoryEntry[] = [];

    for (const entry of entries) {
      const fullPath = path.join(resolvedDir, entry.name);
      let sizeBytes = 0;
      if (!entry.isDirectory()) {
        try {
          const info = await stat(fullPath);
          sizeBytes = info.size;
        } catch {
          sizeBytes = 0;
        }
      }

      items.push({
        name: entry.name,
        fullPath,
        isDirectory: entry.isDirectory(),
        extension: entry.isDirectory() ? '' : path.extname(entry.name).toLowerCase(),
        sizeBytes,
      });
    }

    // Ordena pastas primeiro e depois arquivos em ordem natural PT-BR
    return items.sort((a, b) => {
      if (a.isDirectory !== b.isDirectory) {
        return a.isDirectory ? -1 : 1;
      }
      return a.name.localeCompare(b.name, 'pt-BR', { numeric: true, sensitivity: 'base' });
    });
  }

  /**
   * Localiza arquivos em uma pasta (opcionalmente recursivo) filtrando por extensão e trecho do nome.
   */
  public async findFiles(
    directoryPath: string,
    options?: { extension?: string; nameContains?: string; recursive?: boolean; maxDepth?: number },
  ): Promise<string[]> {
    const resolvedDir = path.resolve(directoryPath);
    const recursive = options?.recursive ?? false;
    const maxDepth = options?.maxDepth ?? 4;
    const extFilter = options?.extension
      ? options.extension.startsWith('.')
        ? options.extension.toLowerCase()
        : `.${options.extension.toLowerCase()}`
      : '';
    const nameNeedle = (options?.nameContains ?? '').trim().toLowerCase();
    const collected: string[] = [];
    const visitedDirs = new Set<string>();

    /**
     * Percorre diretórios respeitando profundidade máxima e evitando ciclos de links simbólicos.
     */
    async function walk(currentDir: string, depth: number): Promise<void> {
      const canonicalDir = await realpath(currentDir).catch(() => currentDir);
      if (visitedDirs.has(canonicalDir)) {
        return;
      }
      visitedDirs.add(canonicalDir);

      const dirEntries = await readdir(currentDir, { withFileTypes: true });
      for (const entry of dirEntries) {
        if (entry.isSymbolicLink()) {
          continue;
        }
        const fullPath = path.join(currentDir, entry.name);
        if (entry.isDirectory()) {
          if (recursive && depth < maxDepth && !entry.name.startsWith('.')) {
            await walk(fullPath, depth + 1);
          }
          continue;
        }

        const lowerName = entry.name.toLowerCase();
        if (extFilter && !lowerName.endsWith(extFilter)) {
          continue;
        }
        if (nameNeedle && !lowerName.includes(nameNeedle)) {
          continue;
        }
        collected.push(fullPath);
      }
    }

    await walk(resolvedDir, 0);
    return collected.sort((a, b) => a.localeCompare(b, 'pt-BR', { numeric: true }));
  }

  /**
   * Procura um termo textual dentro de arquivos de texto de um diretório respeitando limite de ocorrências.
   */
  public async searchInFiles(
    directoryPath: string,
    query: string,
    options?: { extension?: string; maxMatches?: number },
  ): Promise<IFileSearchHit[]> {
    const files = await this.findFiles(directoryPath, {
      extension: options?.extension,
      recursive: true,
      maxDepth: 3,
    });
    const needle = query.trim().toLowerCase();
    const maxMatches = options?.maxMatches ?? 50;
    const hits: IFileSearchHit[] = [];

    for (const filePath of files) {
      if (hits.length >= maxMatches) {
        break;
      }

      // Ignora arquivos binários muito grandes (> 2 MB) para manter a busca responsiva
      try {
        const info = await stat(filePath);
        if (info.size > 2 * 1024 * 1024) {
          continue;
        }
        const content = await readFile(filePath, 'utf-8');
        const lines = content.split(/\r?\n/);
        for (let idx = 0; idx < lines.length; idx += 1) {
          if (lines[idx].toLowerCase().includes(needle)) {
            hits.push({
              filePath,
              lineNumber: idx + 1,
              linePreview: lines[idx].trim().slice(0, 180),
            });
            if (hits.length >= maxMatches) {
              break;
            }
          }
        }
      } catch {
        // Ignora arquivos ilegíveis ou sem permissão do sistema operacional
      }
    }

    return hits;
  }

  /**
   * Consulta metadados de existência, tipo, tamanho e data de modificação de um caminho local.
   */
  public async statFile(targetPath: string): Promise<IFileStatInfo> {
    const resolved = path.resolve(targetPath);
    try {
      const info = await stat(resolved);
      return {
        fullPath: resolved,
        exists: true,
        isDirectory: info.isDirectory(),
        sizeBytes: info.size,
        modifiedAt: info.mtime.toISOString(),
      };
    } catch {
      return {
        fullPath: resolved,
        exists: false,
        isDirectory: false,
        sizeBytes: 0,
        modifiedAt: '',
      };
    }
  }
}
