import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { HomeDirectoryProjectAdapter } from '../../projects/adapters/home-directory-project.adapter';
import { HomeDirectoryPermissionAdapter } from '../adapters/home-directory-permission.adapter';
import { PermissionPolicyService } from '../application/permission-policy.service';
import {
  extractBasePermissionKeys,
  extractShellPermissionKeys,
  isSensitiveShellKey,
} from '../domain/permission-key.extractor';

describe('PermissionPolicyService & Coarse Permission Keys (T13)', () => {
  const tempDirs: string[] = [];

  afterEach(async () => {
    for (const dir of tempDirs.splice(0)) {
      await rm(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 });
    }
  });

  it('normalizes ls, ls -l and ls "asd" to the exact same coarse key shell:ls while blocking chained bypasses', () => {
    // Todas as variações de argumentos do comando ls devem produzir apenas shell:ls
    expect(extractShellPermissionKeys('ls')).toEqual(['shell:ls']);
    expect(extractShellPermissionKeys('ls -l')).toEqual(['shell:ls']);
    expect(extractShellPermissionKeys("ls 'asd'")).toEqual(['shell:ls']);
    expect(extractBasePermissionKeys('shell.run_command', { command: 'ls -la "/pasta com espaco"' })).toEqual([
      'shell:ls',
    ]);

    // Comandos encadeados devem exigir aprovação de TODOS os comandos base distintos
    expect(extractShellPermissionKeys('ls -l && rm -rf ./tmp')).toEqual(['shell:ls', 'shell:rm']);
    expect(extractShellPermissionKeys('dir | findstr pdf')).toEqual(['shell:dir', 'shell:findstr']);

    // Ferramentas nativas usam seu próprio ID como chave crua
    expect(extractBasePermissionKeys('fs.list_directory', { directoryPath: 'C:\\Temp' })).toEqual([
      'fs.list_directory',
    ]);
  });

  it('decomposes command substitutions ($(...), backticks, %VAR%, $env:) and flags sensitive root commands (Q03)', () => {
    expect(extractShellPermissionKeys('ls $(rm -rf x)')).toEqual(['shell:ls', 'shell:rm']);
    expect(extractShellPermissionKeys('echo `whoami`')).toEqual(['shell:echo', 'shell:whoami']);
    expect(extractShellPermissionKeys('%COMSPEC% /c dir')).toContain('shell:env-expansion');
    expect(extractShellPermissionKeys('$env:ComSpec /c dir')).toContain('shell:env-expansion');

    expect(isSensitiveShellKey('shell:powershell')).toBe(true);
    expect(isSensitiveShellKey('shell:rm')).toBe(true);
    expect(isSensitiveShellKey('shell:ls')).toBe(false);
  });

  it('persists machine and project scopes in ~/.extract/ and consumes once-only grants immediately', async () => {
    const tempHome = await mkdtemp(path.join(os.tmpdir(), 'extract-perm-t13-'));
    tempDirs.push(tempHome);

    const machineRepo = new HomeDirectoryPermissionAdapter(tempHome);
    const projectRepo = new HomeDirectoryProjectAdapter(tempHome);
    const project = await projectRepo.createProject('Projeto Teste Permissões');
    const policy = new PermissionPolicyService(machineRepo, projectRepo);

    // 1. Inicialmente shell:ls é bloqueado
    expect((await policy.checkPermissions(['shell:ls'], project.summary.projectId)).allowed).toBe(false);

    // 2. Escopo "once" aprova uma única execução e expira ao ser consumido
    await policy.grantPermissions(['shell:ls'], 'once', project.summary.projectId);
    expect((await policy.checkPermissions(['shell:ls'], project.summary.projectId)).allowed).toBe(true);
    policy.consumeOnceGrants(['shell:ls']);
    expect((await policy.checkPermissions(['shell:ls'], project.summary.projectId)).allowed).toBe(false);

    // 3. Escopo "project" persiste no project.json e vale apenas para esse projeto
    await policy.grantPermissions(['shell:ls'], 'project', project.summary.projectId);
    expect((await policy.checkPermissions(['shell:ls'], project.summary.projectId)).allowed).toBe(true);
    expect((await policy.checkPermissions(['shell:ls'], 'outro-projeto')).allowed).toBe(false);

    // Mesmo com shell:ls aprovado no projeto, um comando encadeado com rm ainda exige aprovação de shell:rm
    const chainedCheck = await policy.checkPermissions(
      extractShellPermissionKeys('ls -l && rm arquivo.txt'),
      project.summary.projectId,
    );
    expect(chainedCheck.allowed).toBe(false);
    expect(chainedCheck.missingKeys).toEqual(['shell:rm']);

    // 4. Escopo "machine" persiste em permissions.json e sobrevive a uma nova instância do serviço
    await policy.grantPermissions(['fs.list_directory'], 'machine');
    const reloadedPolicy = new PermissionPolicyService(
      new HomeDirectoryPermissionAdapter(tempHome),
      new HomeDirectoryProjectAdapter(tempHome),
    );
    expect((await reloadedPolicy.checkPermissions(['fs.list_directory'], 'qualquer-proj')).allowed).toBe(true);

    // 5. Revogação remove a permissão imediatamente do disco
    await reloadedPolicy.revokePermission('fs.list_directory', 'machine');
    expect((await reloadedPolicy.checkPermissions(['fs.list_directory'])).allowed).toBe(false);
  });
});
