import { access, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import {
  HomeDirectoryCacheAdapter,
  resolveDefaultExtractHomeDirectory,
} from '../adapters/home-directory-cache.adapter';
import { DeleteCachedEntryUseCase } from '../application/delete-cached-entry.use-case';
import { ListRecentExtractionsUseCase } from '../application/list-recent-extractions.use-case';
import { ReprocessCachedPdfUseCase } from '../application/reprocess-cached-pdf.use-case';
import { SaveExtractionCacheUseCase } from '../application/save-extraction-cache.use-case';

describe('HomeDirectoryCacheAdapter (~/.extract/)', () => {
  it('resolves the default root directory inside user AppData/app data and never inside Documents', () => {
    // Valida armazenamento exclusivo em AppData do usuário (nunca na pasta Documentos)
    const resolved = resolveDefaultExtractHomeDirectory();
    if (process.platform === 'win32') {
      const expectedAppData = process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming');
      expect(resolved).toBe(path.join(expectedAppData, 'Rowbot'));
    } else {
      expect(resolved.endsWith('Rowbot')).toBe(true);
    }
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

      // Verifica meta.json com SHA-256 e imutabilidade do original.pdf após edição em working-state.json
      const metaRaw = await readFile(path.join(saved.summary.cacheDirectoryPath, 'meta.json'), 'utf-8');
      const meta = JSON.parse(metaRaw) as { sha256: string };
      expect(meta.sha256).toMatch(/^[a-f0-9]{64}$/);

      reloaded.tables[0].rows[0].cells['col-1'] = 'Maria Editada';
      await adapter.saveWorkingState(reloaded);
      const originalAfterEdit = await readFile(cachedPdfPath, 'utf-8');
      expect(originalAfterEdit).toBe('%PDF-1.4\n%fake-pdf-content\n');

      // Exclui a entrada do cache e confirma remoção da pasta e do index.json
      await adapter.deleteEntry(saved.summary.id);
      await expect(access(saved.summary.cacheDirectoryPath)).rejects.toThrow();
      expect(await adapter.listRecentEntries()).toHaveLength(0);
    } finally {
      await rm(sandboxRoot, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 });
    }
  });

  it('executa os casos de uso dedicados Save, List, Reprocess e Delete do cache', async () => {
    const sandboxRoot = await mkdtemp(path.join(os.tmpdir(), 'extract-cache-uc-'));
    const sourcePdf = path.join(sandboxRoot, 'edital.pdf');
    await writeFile(sourcePdf, Buffer.from('%PDF-1.4\n%edital\n'));

    try {
      const adapter = new HomeDirectoryCacheAdapter(path.join(sandboxRoot, '.extract'));
      const saveUc = new SaveExtractionCacheUseCase(adapter);
      const listUc = new ListRecentExtractionsUseCase(adapter);
      const deleteUc = new DeleteCachedEntryUseCase(adapter);
      const extractMock = vi.fn(async (_pdfPath: string, profile: 'standard' | 'dense-columns' | 'loose-alignment') => ({
        tables: [],
        diagnostics: {
          totalPages: 1,
          repeatedHeadersRemoved: 0,
          discardedTextBlocks: 0,
          heuristicProfile: profile,
        },
        mergeCandidates: [],
      }));
      const reprocessUc = new ReprocessCachedPdfUseCase(adapter, { executeFromPath: extractMock });

      const saved = await saveUc.execute(sourcePdf, {
        tables: [],
        diagnostics: {
          totalPages: 1,
          repeatedHeadersRemoved: 0,
          discardedTextBlocks: 0,
          heuristicProfile: 'standard',
        },
        mergeCandidates: [],
      });
      expect(await listUc.execute()).toHaveLength(1);

      const reprocessed = await reprocessUc.execute(saved.summary.id, 'dense-columns');
      expect(reprocessed.diagnostics.heuristicProfile).toBe('dense-columns');
      expect(extractMock).toHaveBeenCalledWith(adapter.getCachedPdfPath(saved.summary.id), 'dense-columns');

      await deleteUc.execute(saved.summary.id);
      expect(await listUc.execute()).toHaveLength(0);
    } finally {
      await rm(sandboxRoot, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 });
    }
  });

  it('resolve original.xlsx no cache e reprocessa planilha sem exigir original.pdf', async () => {
    const sandboxRoot = await mkdtemp(path.join(os.tmpdir(), 'extract-cache-xlsx-'));
    const sourceXlsx = path.join(sandboxRoot, 'frequencias_2026-11.xlsx');
    await writeFile(sourceXlsx, Buffer.from('fake-xlsx-binary-content'));

    try {
      const adapter = new HomeDirectoryCacheAdapter(path.join(sandboxRoot, '.extract'));
      const extractMock = vi.fn(async (_filePath: string, profile: 'standard' | 'dense-columns' | 'loose-alignment') => ({
        tables: [],
        diagnostics: {
          totalPages: 1,
          repeatedHeadersRemoved: 0,
          discardedTextBlocks: 0,
          heuristicProfile: profile,
        },
        mergeCandidates: [],
      }));
      const reprocessUc = new ReprocessCachedPdfUseCase(adapter, { executeFromPath: extractMock });

      const saved = await adapter.saveExtractionFromPdfPath(sourceXlsx, {
        tables: [],
        diagnostics: {
          totalPages: 1,
          repeatedHeadersRemoved: 0,
          discardedTextBlocks: 0,
          heuristicProfile: 'standard',
        },
        mergeCandidates: [],
      });

      // Deve resolver para original.xlsx em vez de original.pdf
      const cachedOriginalPath = adapter.getCachedPdfPath(saved.summary.id);
      expect(cachedOriginalPath).toBe(path.join(saved.summary.cacheDirectoryPath, 'original.xlsx'));
      await expect(access(cachedOriginalPath)).resolves.toBeUndefined();

      // Reprocessamento deve passar o caminho original.xlsx e manter o mesmo ID sem duplicar
      const reprocessed = await reprocessUc.execute(saved.summary.id, 'loose-alignment');
      expect(reprocessed.summary.id).toBe(saved.summary.id);
      expect(reprocessed.summary.fileName).toBe('frequencias_2026-11.xlsx');
      expect(reprocessed.diagnostics.heuristicProfile).toBe('loose-alignment');
      expect(extractMock).toHaveBeenCalledWith(cachedOriginalPath, 'loose-alignment');
    } finally {
      await rm(sandboxRoot, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 });
    }
  });

  it('ignores documents with projectId on saveWorkingState so projects never leak into legacy index.json', async () => {
    const sandboxRoot = await mkdtemp(path.join(os.tmpdir(), 'extract-cache-proj-guard-'));
    try {
      const adapter = new HomeDirectoryCacheAdapter(path.join(sandboxRoot, '.extract'));
      await adapter.saveWorkingState({
        projectId: 'estagiarios-122026-99f7feb0',
        summary: {
          id: 'estagiarios-122026-99f7feb0',
          fileName: 'Estagiarios 122026',
          sourcePath: path.join(sandboxRoot, 'projects', 'estagiarios-122026-99f7feb0'),
          cacheDirectoryPath: path.join(sandboxRoot, 'projects', 'estagiarios-122026-99f7feb0'),
          analyzedAt: new Date().toISOString(),
          tableCount: 1,
          totalRows: 3,
          totalIssues: 0,
        },
        diagnostics: {
          totalPages: 1,
          repeatedHeadersRemoved: 0,
          discardedTextBlocks: 0,
          heuristicProfile: 'standard',
        },
        tables: [],
        mergeCandidates: [],
      });

      expect(await adapter.listRecentEntries()).toHaveLength(0);
    } finally {
      await rm(sandboxRoot, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 });
    }
  });
});
