import { access, mkdtemp, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  HomeDirectoryCacheAdapter,
  resolveDefaultExtractHomeDirectory,
} from '../adapters/home-directory-cache.adapter';

describe('HomeDirectoryCacheAdapter (~/.extract/)', () => {
  it('resolves the default root directory directly under user home and never inside Documents', () => {
    // Valida a regra pétrea de armazenamento exclusivo em ~/.extract/ fora da pasta Documentos
    const resolved = resolveDefaultExtractHomeDirectory();
    expect(resolved).toBe(path.join(os.homedir(), '.extract'));
    expect(resolved.toLowerCase()).not.toContain('documents');
    expect(resolved.toLowerCase()).not.toContain('documentos');
  });

  it('copies original PDF to cache, persists extracted JSON and reloads recent entries', async () => {
    // Cria um diretório isolado para simular ~/.extract/ e um PDF de origem temporário
    const sandboxRoot = await mkdtemp(path.join(os.tmpdir(), 'extract-cache-test-'));
    const sourcePdf = path.join(sandboxRoot, 'lista-cadastro.pdf');
    await writeFile(sourcePdf, Buffer.from('%PDF-1.4\n%fake-pdf-content\n'));

    try {
      const cacheRoot = path.join(sandboxRoot, '.extract');
      const adapter = new HomeDirectoryCacheAdapter(cacheRoot);

      // Persiste a extração e valida cópia integral de original.pdf + index.json
      const saved = await adapter.saveExtractionFromPdfPath(sourcePdf, {
        tables: [
          {
            id: 'tbl-1',
            name: 'Tabela 1',
            pageRange: { start: 1, end: 2 },
            columns: [{ id: 'col-1', header: 'Nome', semanticType: 'generic', confidence: 0 }],
            rows: [{ id: 'r-1', sourcePage: 1, cells: { 'col-1': 'Maria' } }],
            issues: [],
          },
        ],
        diagnostics: {
          totalPages: 2,
          repeatedHeadersRemoved: 1,
          discardedTextBlocks: 3,
          heuristicProfile: 'standard',
        },
        mergeCandidates: [],
      });

      // Garante que original.pdf foi copiado para o cache para permitir conferência e reprocessamento
      const cachedPdfPath = adapter.getCachedPdfPath(saved.summary.id);
      await expect(access(cachedPdfPath)).resolves.toBeUndefined();

      // Verifica listagem de recentes e recarga completa do documento salvo
      const recent = await adapter.listRecentEntries();
      expect(recent).toHaveLength(1);
      expect(recent[0].fileName).toBe('lista-cadastro.pdf');

      const reloaded = await adapter.loadDocument(saved.summary.id);
      expect(reloaded.tables[0].rows[0].cells['col-1']).toBe('Maria');
    } finally {
      await rm(sandboxRoot, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 });
    }
  });
});
