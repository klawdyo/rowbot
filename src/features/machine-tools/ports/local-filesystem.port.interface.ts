/**
 * Descreve um item (arquivo ou pasta) retornado ao listar um diretório local da máquina.
 */
export interface ILocalDirectoryEntry {
  name: string;
  fullPath: string;
  isDirectory: boolean;
  extension: string;
  sizeBytes: number;
}

/**
 * Descreve uma correspondência textual encontrada dentro de um arquivo local.
 */
export interface IFileSearchHit {
  filePath: string;
  lineNumber: number;
  linePreview: string;
}

/**
 * Descreve metadados básicos de um arquivo ou pasta na máquina local.
 */
export interface IFileStatInfo {
  fullPath: string;
  exists: boolean;
  isDirectory: boolean;
  sizeBytes: number;
  modifiedAt: string;
}

/**
 * Define a porta hexagonal de leitura e pesquisa no sistema de arquivos local.
 */
export interface ILocalFilesystemPort {
  listDirectory(directoryPath: string): Promise<ILocalDirectoryEntry[]>;
  findFiles(
    directoryPath: string,
    options?: { extension?: string; nameContains?: string; recursive?: boolean; maxDepth?: number },
  ): Promise<string[]>;
  searchInFiles(
    directoryPath: string,
    query: string,
    options?: { extension?: string; maxMatches?: number },
  ): Promise<IFileSearchHit[]>;
  statFile(targetPath: string): Promise<IFileStatInfo>;
}
