import { access, mkdtemp, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { HomeDirectoryProjectAdapter } from '../adapters/home-directory-project.adapter';

describe('HomeDirectoryProjectAdapter (Multi-PDF Projects in ~/.extract/projects/)', () => {
  it('stores multiple PDF files inside a single project, tracks per-project permissions and persists working edits', async () => {
    const tempDir = await mkdtemp(path.join(os.tmpdir(), 'extract-projects-test-'));
    try {
      const pdfA = path.join(tempDir, 'turma-a.pdf');
      const pdfB = path.join(tempDir, 'turma-b.pdf');
      await writeFile(pdfA, Buffer.from('%PDF-1.4\n%turma-a'));
      await writeFile(pdfB, Buffer.from('%PDF-1.4\n%turma-b'));

      const repo = new HomeDirectoryProjectAdapter(path.join(tempDir, '.extract'));
      const project = await repo.createProject('Matrículas 2026');

      // Adiciona dois PDFs diferentes dentro do mesmo projeto
      await repo.addPdfFileToProject(project.summary.projectId, pdfA, {
        tables: [
          {
            id: 't1',
            name: 'Tabela 1',
            pageRange: { start: 1, end: 1 },
            columns: [{ id: 'c1', header: 'Nome', semanticType: 'name', confidence: 0.9 }],
            rows: [{ id: 'r1', sourcePage: 1, cells: { c1: 'Ana' } }],
            issues: [],
          },
        ],
        diagnostics: {
          totalPages: 1,
          repeatedHeadersRemoved: 0,
          discardedTextBlocks: 0,
          heuristicProfile: 'standard',
        },
        mergeCandidates: [],
      });

      const { project: updated } = await repo.addPdfFileToProject(project.summary.projectId, pdfB, {
        tables: [
          {
            id: 't2',
            name: 'Tabela 1',
            pageRange: { start: 1, end: 2 },
            columns: [{ id: 'c1', header: 'Nome', semanticType: 'name', confidence: 0.9 }],
            rows: [
              { id: 'r2', sourcePage: 1, cells: { c1: 'Bruno' } },
              { id: 'r3', sourcePage: 2, cells: { c1: 'Carla' } },
            ],
            issues: [],
          },
        ],
        diagnostics: {
          totalPages: 2,
          repeatedHeadersRemoved: 1,
          discardedTextBlocks: 2,
          heuristicProfile: 'standard',
        },
        mergeCandidates: [],
      });

      expect(updated.summary.fileCount).toBe(2);
      expect(updated.summary.tableCount).toBe(2);
      expect(updated.summary.totalRows).toBe(3);

      // Verifica cópia física dos 2 PDFs preservados em ~/.extract/projects/<id>/files/<fileId>/original.pdf
      await expect(access(updated.files[0].summary.cachedPdfPath)).resolves.toBeUndefined();
      await expect(access(updated.files[1].summary.cachedPdfPath)).resolves.toBeUndefined();

      // Testa permissão no escopo do projeto e revogação
      await repo.grantProjectPermission(project.summary.projectId, 'shell:ls');
      expect(await repo.getProjectPermissions(project.summary.projectId)).toContain('shell:ls');
      await repo.revokeProjectPermission(project.summary.projectId, 'shell:ls');
      expect(await repo.getProjectPermissions(project.summary.projectId)).not.toContain('shell:ls');

      // Testa renomeação do projeto e do arquivo no manifesto e índice
      const renamedSummary = await repo.renameProject(project.summary.projectId, 'Matrículas Revisadas');
      expect(renamedSummary.name).toBe('Matrículas Revisadas');
      const listedAfterRename = await repo.listProjects();
      expect(listedAfterRename.find((p) => p.projectId === project.summary.projectId)?.name).toBe(
        'Matrículas Revisadas',
      );

      const firstFileId = updated.files[0].summary.fileId;
      const projectAfterFileRename = await repo.renameProjectFile(
        project.summary.projectId,
        firstFileId,
        'turma-a-revisada.pdf',
      );
      expect(
        projectAfterFileRename.files.find((f) => f.summary.fileId === firstFileId)?.summary.fileName,
      ).toBe('turma-a-revisada.pdf');

      // Testa remoção de um arquivo individual mantendo o projeto e os totais consistentes
      const projectAfterFileRemove = await repo.removeProjectFile(
        project.summary.projectId,
        firstFileId,
      );
      expect(projectAfterFileRemove.files.some((f) => f.summary.fileId === firstFileId)).toBe(false);
      expect(projectAfterFileRemove.summary.fileCount).toBe(projectAfterFileRename.files.length - 1);

      // Testa exclusão completa do projeto
      await repo.deleteProject(project.summary.projectId);
      const listedAfterDelete = await repo.listProjects();
      expect(listedAfterDelete.find((p) => p.projectId === project.summary.projectId)).toBeUndefined();
    } finally {
      await rm(tempDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 });
    }
  });

  it('ignores orphan index entries in listProjects and handles missing project.json cleanly on renameProject', async () => {
    const tempDir = await mkdtemp(path.join(os.tmpdir(), 'extract-projects-orphan-'));
    try {
      const extractRoot = path.join(tempDir, '.extract');
      const repo = new HomeDirectoryProjectAdapter(extractRoot);
      const created = await repo.createProject('Projeto Temporário');

      // Simula remoção manual da pasta do projeto no disco mantendo o índice desatualizado
      await rm(created.summary.projectDirectoryPath, { recursive: true, force: true });

      const listed = await repo.listProjects();
      expect(listed.find((p) => p.projectId === created.summary.projectId)).toBeUndefined();

      await expect(
        repo.renameProject(created.summary.projectId, 'Novo Nome'),
      ).rejects.toThrow(/não encontrado/i);
    } finally {
      await rm(tempDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 });
    }
  });
});
