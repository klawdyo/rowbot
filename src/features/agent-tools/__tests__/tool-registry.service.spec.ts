import { describe, expect, it, vi } from 'vitest';
import { ExecuteAgentToolUseCase } from '../application/execute-agent-tool.use-case';
import { ToolRegistryService } from '../application/tool-registry.service';
import type { IToolPermissionGuardPort } from '../domain/tool-definition.interface';

describe('ToolRegistryService & ExecuteAgentToolUseCase (T12)', () => {
  it('registers tools, filters by category/query and builds a model prompt catalog', () => {
    const registry = new ToolRegistryService();

    // Registra uma ferramenta local e uma ferramenta de máquina
    registry.register({
      id: 'table.sort_rows',
      title: 'Ordenar linhas da tabela',
      category: 'table',
      privacy: 'local-only',
      description: 'Ordena linhas da tabela ativa por coluna em ordem crescente ou decrescente.',
      requiresPermission: false,
      permissionKeyHint: 'Execução local automática',
      parameters: [
        { name: 'columnId', type: 'string', required: true, description: 'Coluna alvo' },
      ],
      examplePrompts: ['Ordenar a tabela por Nome em ordem alfabética'],
      execute: async () => ({
        ok: true,
        status: 'executed',
        summary: 'Linhas ordenadas.',
        stepLabel: 'Ordenação concluída',
      }),
    });

    registry.register({
      id: 'fs.list_directory',
      title: 'Listar arquivos de pasta',
      category: 'machine-fs',
      privacy: 'machine-action',
      description: 'Lista arquivos e subpastas em um diretório local da máquina.',
      requiresPermission: true,
      permissionKeyHint: 'fs.list_directory',
      parameters: [
        { name: 'directoryPath', type: 'string', required: true, description: 'Caminho da pasta' },
      ],
      examplePrompts: ['Listar PDFs na pasta Downloads'],
      execute: async () => ({
        ok: true,
        status: 'executed',
        summary: 'Pasta listada.',
        stepLabel: 'Diretório lido',
      }),
    });

    // Impede registro duplicado do mesmo identificador
    expect(() =>
      registry.register({
        id: 'table.sort_rows',
        title: 'Duplicada',
        category: 'table',
        privacy: 'local-only',
        description: 'Duplicada',
        requiresPermission: false,
        permissionKeyHint: 'Local',
        parameters: [],
        examplePrompts: [],
        execute: async () => ({ ok: true, status: 'executed', summary: '', stepLabel: '' }),
      }),
    ).toThrow(/já registrada/i);

    // Valida filtros por categoria, busca textual e geração do catálogo para o modelo
    expect(registry.listDescriptors()).toHaveLength(2);
    expect(registry.listByCategory('machine-fs')).toHaveLength(1);
    expect(registry.searchDescriptors('alfabética')[0]?.id).toBe('table.sort_rows');

    const promptCatalog = registry.buildModelSystemPromptCatalog();
    expect(promptCatalog).toContain('table.sort_rows');
    expect(promptCatalog).toContain('fs.list_directory');
  });

  it('validates required parameters and gates permissioned tools until guard approves', async () => {
    const registry = new ToolRegistryService();
    const executeSpy = vi.fn(async () => ({
      ok: true,
      status: 'executed' as const,
      summary: 'Comando executado com sucesso.',
      stepLabel: 'shell:ls concluído',
    }));

    registry.register({
      id: 'shell.run_command',
      title: 'Executar comando no terminal',
      category: 'machine-fs',
      privacy: 'machine-action',
      description: 'Executa um comando de terminal aprovado por chave base.',
      requiresPermission: true,
      permissionKeyHint: 'shell:<comando>',
      parameters: [
        { name: 'command', type: 'string', required: true, description: 'Comando completo' },
      ],
      examplePrompts: ['Listar os arquivos com ls -l'],
      resolvePermissionKeys: () => ['shell:ls'],
      formatActionPreview: (args) => String(args.command),
      execute: executeSpy,
    });

    // Cria uma guarda de permissão inicialmente negando e depois aprovando
    let allowed = false;
    const consumeSpy = vi.fn();
    const guard: IToolPermissionGuardPort = {
      checkPermissions: async (keys) => ({
        allowed,
        missingKeys: allowed ? [] : keys,
        matchedScope: allowed ? 'once' : undefined,
      }),
      consumeOnceGrants: consumeSpy,
    };

    const useCase = new ExecuteAgentToolUseCase(registry, guard);

    // Sem parâmetro obrigatório deve falhar antes da execução
    const invalidResult = await useCase.execute('shell.run_command', {});
    expect(invalidResult.ok).toBe(false);
    expect(invalidResult.status).toBe('error');
    expect(executeSpy).not.toHaveBeenCalled();

    // Com parâmetro válido porém sem permissão deve retornar permission-required com chave crua
    const gatedResult = await useCase.execute(
      'shell.run_command',
      { command: 'ls -l' },
      { projectId: 'proj-1' },
    );
    expect(gatedResult.ok).toBe(false);
    expect(gatedResult.status).toBe('permission-required');
    expect(gatedResult.permissionRequest?.permissionKeys).toEqual(['shell:ls']);
    expect(executeSpy).not.toHaveBeenCalled();

    // Após aprovação da guarda deve executar e consumir grant "once"
    allowed = true;
    const okResult = await useCase.execute(
      'shell.run_command',
      { command: 'ls -l' },
      { projectId: 'proj-1' },
    );
    expect(okResult.ok).toBe(true);
    expect(okResult.status).toBe('executed');
    expect(executeSpy).toHaveBeenCalledTimes(1);
    expect(consumeSpy).toHaveBeenCalledWith(['shell:ls']);
  });
});
