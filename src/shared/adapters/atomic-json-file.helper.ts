import { mkdir, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';

/**
 * Grava um arquivo JSON de forma atômica (arquivo temporário + rename) evitando corrupção em disco.
 */
export async function writeJsonAtomically(filePath: string, data: unknown): Promise<void> {
  // Garante existência da pasta pai antes de gravar o arquivo temporário
  await mkdir(path.dirname(filePath), { recursive: true });
  const tempPath = `${filePath}.${Date.now()}.${Math.random().toString(16).slice(2, 6)}.tmp`;
  await writeFile(tempPath, `${JSON.stringify(data, null, 2)}\n`, 'utf-8');
  await rename(tempPath, filePath);
}
