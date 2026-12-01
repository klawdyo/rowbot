import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { resolveDefaultExtractHomeDirectory } from '../../cache-storage/adapters/home-directory-cache.adapter';
import type { IStoredPermissionEntry } from '../domain/permission-rule.interface';
import type { IPermissionRepositoryPort } from '../ports/permission-repository.port.interface';

/**
 * Grava um arquivo JSON de forma atômica em ~/.extract/ evitando arquivos truncados.
 */
async function writeJsonAtomic(filePath: string, data: unknown): Promise<void> {
  // Garante existência da pasta pai e usa escrita temporária seguida de rename
  await mkdir(path.dirname(filePath), { recursive: true });
  const tempPath = `${filePath}.${Date.now()}.${Math.random().toString(16).slice(2, 6)}.tmp`;
  await writeFile(tempPath, `${JSON.stringify(data, null, 2)}\n`, 'utf-8');
  await rename(tempPath, filePath);
}

/**
 * Persiste permissões aprovadas no escopo da máquina em ~/.extract/permissions.json (nunca em Documentos).
 */
export class HomeDirectoryPermissionAdapter implements IPermissionRepositoryPort {
  private readonly permissionsFilePath: string;

  /**
   * Inicializa o adaptador usando ~/.extract/permissions.json ou um diretório isolado em testes TDD.
   */
  constructor(customRootDir?: string) {
    // Define o caminho absoluto do arquivo de permissões globais do usuário
    const rootDir = customRootDir ?? resolveDefaultExtractHomeDirectory();
    this.permissionsFilePath = path.join(rootDir, 'permissions.json');
  }

  /**
   * Lista todas as chaves de permissão aprovadas permanentemente para esta máquina.
   */
  public async listMachinePermissions(): Promise<IStoredPermissionEntry[]> {
    // Retorna lista vazia caso o arquivo ainda não tenha sido criado
    try {
      const raw = await readFile(this.permissionsFilePath, 'utf-8');
      const parsed = JSON.parse(raw) as IStoredPermissionEntry[];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  /**
   * Registra uma chave crua de permissão no escopo da máquina sem duplicar entradas existentes.
   */
  public async grantMachinePermission(permissionKey: string): Promise<IStoredPermissionEntry[]> {
    // Carrega permissões atuais e insere a chave se ainda não estiver autorizada
    const normalized = permissionKey.trim();
    const existing = await this.listMachinePermissions();
    if (!existing.some((entry) => entry.permissionKey === normalized)) {
      existing.push({
        permissionKey: normalized,
        grantedAt: new Date().toISOString(),
      });
      await writeJsonAtomic(this.permissionsFilePath, existing);
    }
    return existing;
  }

  /**
   * Revoga uma permissão previamente salva no escopo da máquina.
   */
  public async revokeMachinePermission(permissionKey: string): Promise<IStoredPermissionEntry[]> {
    // Filtra a chave removida e persiste o arquivo atualizado de forma atômica
    const normalized = permissionKey.trim();
    const existing = await this.listMachinePermissions();
    const filtered = existing.filter((entry) => entry.permissionKey !== normalized);
    await writeJsonAtomic(this.permissionsFilePath, filtered);
    return filtered;
  }
}
