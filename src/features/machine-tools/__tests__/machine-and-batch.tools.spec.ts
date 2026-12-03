import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { PDFDocument, StandardFonts } from 'pdf-lib';
import { afterEach, describe, expect, it } from 'vitest';
import { ExecuteAgentToolUseCase } from '../../agent-tools/application/execute-agent-tool.use-case';
import { ToolRegistryService } from '../../agent-tools/application/tool-registry.service';
import { PdfjsReaderAdapter } from '../../pdf-extraction/adapters/pdfjs-reader.adapter';
import { ExtractPdfTablesUseCase } from '../../pdf-extraction/application/extract-pdf-tables.use-case';
import { HomeDirectoryPermissionAdapter } from '../../permissions/adapters/home-directory-permission.adapter';
import { PermissionPolicyService } from '../../permissions/application/permission-policy.service';
import { HomeDirectoryProjectAdapter } from '../../projects/adapters/home-directory-project.adapter';
import { NodeFilesystemAdapter } from '../adapters/node-filesystem.adapter';
import { SafeShellCommandAdapter } from '../adapters/safe-shell-command.adapter';
import { registerMachineAndBatchTools } from '../tools/machine-and-batch.tools';

/**
 * Gera um PDF binário real com uma tabela tabular simples para validar extração em lote de diretórios.
 */
async function createSampleTabularPdf(filePath: string, personName: string, cpf: string): Promise<void> {
  const pdfDoc = await PDFDocument.create();
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const page = pdfDoc.addPage([595, 842]);

  page.drawText('Nome', { x: 50, y: 740, size: 11, font });
  page.drawText('CPF', { x: 240, y: 740, size: 11, font });
  page.drawText('E-mail', { x: 380, y: 740, size: 11, font });

  page.drawText(personName, { x: 50, y: 715, size: 10, font });
  page.drawText(cpf, { x: 240, y: 715, size: 10, font });
  page.drawText('contato@ifrn.edu.br', { x: 380, y: 715, size: 10, font });

  await writeFile(filePath, await pdfDoc.save());
}

describe('Machine FS, Coarse Shell & Batch Folder PDF Extraction Tools (T15)', () => {
  const tempDirs: string[] = [];

  afterEach(async () => {
    for (const dir of tempDirs.splice(0)) {
      await rm(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 });
    }
  });

  it('enforces coarse base-command permission on shell.run_command and batch-extracts PDFs in separate or single projects', async () => {
    const rootTmp = await mkdtemp(path.join(os.tmpdir(), 'extract-t15-'));
    const homeDir = path.join(rootTmp, 'extract-home');
    const sourceFolder = path.join(rootTmp, 'pdfs-lote');
    tempDirs.push(rootTmp);

    // Cria dois PDFs tabulares reais dentro de uma pasta de origem
    const fsAdapter = new NodeFilesystemAdapter();
    const projectRepo = new HomeDirectoryProjectAdapter(homeDir);
    const permissionPolicy = new PermissionPolicyService(
      new HomeDirectoryPermissionAdapter(homeDir),
      projectRepo,
    );
    const registry = new ToolRegistryService();

    registerMachineAndBatchTools(registry, {
      filesystem: fsAdapter,
      shell: new SafeShellCommandAdapter(),
      pdfExtractUseCase: new ExtractPdfTablesUseCase(new PdfjsReaderAdapter()),
      projectRepository: projectRepo,
    });

    const executor = new ExecuteAgentToolUseCase(registry, permissionPolicy);

    // Prepara a pasta com 2 PDFs reais e 1 arquivo .txt ignorado pelo filtro
    await import('node:fs/promises').then((fs) => fs.mkdir(sourceFolder, { recursive: true }));
    await createSampleTabularPdf(path.join(sourceFolder, 'turma-a.pdf'), 'Ana Beatriz', '529.982.247-25');
    await createSampleTabularPdf(path.join(sourceFolder, 'turma-b.pdf'), 'Bruno Medeiros', '111.444.777-35');
    await writeFile(path.join(sourceFolder, 'notas.txt'), 'Arquivo auxiliar fora da extração PDF', 'utf-8');

    // 1. Shell exige permissão crua shell:echo antes de rodar
    const blockedShell = await executor.execute('shell.run_command', { command: 'echo extract-ok' });
    expect(blockedShell.status).toBe('permission-required');
    expect(blockedShell.permissionRequest?.permissionKeys).toEqual(['shell:echo']);

    // Concede shell:echo na máquina -> variações com outros argumentos rodam sem pedir permissão novamente
    await permissionPolicy.grantPermissions(['shell:echo'], 'machine');
    const allowedEcho1 = await executor.execute<{ stdout: string }>('shell.run_command', {
      command: 'echo extract-ok',
    });
    expect(allowedEcho1.ok).toBe(true);
    expect(allowedEcho1.data?.stdout).toContain('extract-ok');

    const allowedEcho2 = await executor.execute<{ stdout: string }>('shell.run_command', {
      command: 'echo outro argumento livre',
    });
    expect(allowedEcho2.ok).toBe(true);

    // Encadeamento com outro comando base (whoami) ainda é bloqueado
    const chainedBlocked = await executor.execute('shell.run_command', {
      command: 'echo ok && whoami',
    });
    expect(chainedBlocked.status).toBe('permission-required');
    expect(chainedBlocked.permissionRequest?.permissionKeys).toEqual(['shell:whoami']);

    // 2. Extração em lote exige permissão project.batch_extract_folder; após aprovação cria 2 projetos separados
    const blockedBatch = await executor.execute('project.batch_extract_folder', {
      directoryPath: sourceFolder,
      mode: 'separate-projects',
    });
    expect(blockedBatch.status).toBe('permission-required');
    expect(blockedBatch.permissionRequest?.permissionKeys).toEqual(['project.batch_extract_folder']);

    await permissionPolicy.grantPermissions(['project.batch_extract_folder'], 'machine');
    const separateResult = await executor.execute<{
      extractedPdfCount: number;
      projects: Array<{ name: string; fileCount: number }>;
    }>('project.batch_extract_folder', {
      directoryPath: sourceFolder,
      mode: 'separate-projects',
    });
    expect(separateResult.ok).toBe(true);
    expect(separateResult.data?.extractedPdfCount).toBe(2);
    expect(separateResult.data?.projects).toHaveLength(2);

    // 3. Mesmo lote no modo single-project agrupa os 2 PDFs dentro de um único projeto multi-arquivo
    const singleResult = await executor.execute<{
      extractedPdfCount: number;
      projects: Array<{ name: string; fileCount: number }>;
    }>('project.batch_extract_folder', {
      directoryPath: sourceFolder,
      mode: 'single-project',
      projectName: 'Consolidado Turmas',
    });
    expect(singleResult.ok).toBe(true);
    expect(singleResult.data?.projects).toHaveLength(1);
    expect(singleResult.data?.projects[0].name).toBe('Consolidado Turmas');
    expect(singleResult.data?.projects[0].fileCount).toBe(2);
  });

  it('cobre fs.list_directory, fs.find_files recursivo com filtro, fs.search_in_files e fs.stat_file sob permissão', async () => {
    const rootTmp = await mkdtemp(path.join(os.tmpdir(), 'extract-fs-'));
    const homeDir = path.join(rootTmp, 'extract-home');
    const nestedDir = path.join(rootTmp, 'docs', '2026');
    tempDirs.push(rootTmp);

    const { mkdir } = await import('node:fs/promises');
    await mkdir(nestedDir, { recursive: true });
    await writeFile(path.join(rootTmp, 'readme.txt'), 'Resumo geral', 'utf-8');
    await writeFile(path.join(nestedDir, 'relatorio-ifrn.txt'), 'Turma de Sistemas 2026', 'utf-8');
    await writeFile(path.join(nestedDir, 'planilha.csv'), 'Nome;CPF\nAna;52998224725', 'utf-8');

    const projectRepo = new HomeDirectoryProjectAdapter(homeDir);
    const permissionPolicy = new PermissionPolicyService(
      new HomeDirectoryPermissionAdapter(homeDir),
      projectRepo,
    );
    const registry = new ToolRegistryService();
    registerMachineAndBatchTools(registry, {
      filesystem: new NodeFilesystemAdapter(),
      shell: new SafeShellCommandAdapter(),
      pdfExtractUseCase: new ExtractPdfTablesUseCase(new PdfjsReaderAdapter()),
      projectRepository: projectRepo,
    });
    const executor = new ExecuteAgentToolUseCase(registry, permissionPolicy);

    // Exige permissão para fs.list_directory antes da execução
    const blockedList = await executor.execute('fs.list_directory', { directoryPath: rootTmp });
    expect(blockedList.status).toBe('permission-required');

    await permissionPolicy.grantPermissions(
      ['fs.list_directory', 'fs.find_files', 'fs.search_in_files', 'fs.stat_file'],
      'machine',
    );

    const listRes = await executor.execute<Array<{ name: string; isDirectory: boolean }>>(
      'fs.list_directory',
      { directoryPath: rootTmp },
    );
    expect(listRes.ok).toBe(true);
    expect(listRes.data?.some((e) => e.name === 'docs' && e.isDirectory)).toBe(true);
    expect(listRes.data?.some((e) => e.name === 'readme.txt' && !e.isDirectory)).toBe(true);

    // Busca recursiva filtrando por extensão .txt e trecho de nome
    const findRes = await executor.execute<string[]>('fs.find_files', {
      directoryPath: rootTmp,
      recursive: true,
      extension: 'txt',
      nameContains: 'ifrn',
    });
    expect(findRes.ok).toBe(true);
    expect(findRes.data).toHaveLength(1);
    expect(findRes.data?.[0]).toContain('relatorio-ifrn.txt');

    // Pesquisa textual em arquivos
    const searchRes = await executor.execute<Array<{ filePath: string; lineNumber: number }>>(
      'fs.search_in_files',
      { directoryPath: rootTmp, query: 'Sistemas 2026', extension: 'txt' },
    );
    expect(searchRes.ok).toBe(true);
    expect(searchRes.data).toHaveLength(1);
    expect(searchRes.data?.[0].lineNumber).toBe(1);

    // Consulta metadados via fs.stat_file
    const statRes = await executor.execute<{ exists: boolean; sizeBytes: number; isDirectory: boolean }>(
      'fs.stat_file',
      { targetPath: path.join(nestedDir, 'planilha.csv') },
    );
    expect(statRes.ok).toBe(true);
    expect(statRes.data?.exists).toBe(true);
    expect(statRes.data?.isDirectory).toBe(false);
    expect((statRes.data?.sizeBytes ?? 0) > 0).toBe(true);
  });
});
