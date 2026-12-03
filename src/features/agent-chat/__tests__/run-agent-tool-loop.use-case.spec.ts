import { describe, expect, it, vi } from 'vitest';
import { ExecuteAgentToolUseCase } from '../../agent-tools/application/execute-agent-tool.use-case';
import { ToolRegistryService } from '../../agent-tools/application/tool-registry.service';
import type { IExtractedTable } from '../../pdf-extraction/domain/extracted-table.interface';
import { extractShellPermissionKeys } from '../../permissions/domain/permission-key.extractor';
import type { IToolPermissionGuardPort } from '../../agent-tools/domain/tool-definition.interface';
import type { IAgentDescriptor } from '../domain/agent-chat.interface';
import type { IAgentRunnerPort } from '../ports/agent-runner.port.interface';
import { parseAgentTurnOutput, RunAgentToolLoopUseCase } from '../application/run-agent-tool-loop.use-case';

/**
 * Cria uma tabela mínima para os testes do loop de ferramentas com o modelo.
 */
function createSampleTable(): IExtractedTable {
  // Retorna tabela com uma coluna de CPF e uma linha para validação de patch
  return {
    id: 'tbl-1',
    name: 'Participantes',
    pageRange: { start: 1, end: 1 },
    columns: [{ id: 'c1', header: 'CPF', semanticType: 'cpf', confidence: 1 }],
    rows: [{ id: 'r1', sourcePage: 1, cells: { c1: '12345678909' } }],
    issues: [],
  };
}

/**
 * Cria um descritor de agente padrão para os testes unitários.
 */
function createSampleAgent(): IAgentDescriptor {
  // Retorna modelo padrão simulado sem depender de binário externo
  return {
    id: 'default:gemini-4-neon-high',
    label: 'Gemini 4 Neon',
    description: 'agy --dangerously-skip-permissions --model gemini-4-neon-high',
    source: 'default-model',
    cliFlags: ['--dangerously-skip-permissions', '--model', 'gemini-4-neon-high'],
  };
}

describe('RunAgentToolLoopUseCase (Protocolo JSON Estruturado T12/T13)', () => {
  it('injeta o catálogo de ferramentas no prompt, executa tool_call local e devolve resposta final com etapas', async () => {
    // Registra uma ferramenta local determinística no catálogo
    const registry = new ToolRegistryService();
    const executeSpy = vi.fn().mockResolvedValue({
      ok: true,
      status: 'success',
      summary: 'Coluna CPF formatada.',
      stepLabel: 'Formatação local concluída',
      data: { updated: 1 },
    });

    registry.register({
      id: 'table.format_column',
      title: 'Formatar coluna',
      category: 'table',
      privacy: 'local-only',
      description: 'Formata coluna localmente.',
      requiresPermission: false,
      permissionKeyHint: 'table.format_column',
      parameters: [{ name: 'columnId', type: 'string', required: true, description: 'ID da coluna' }],
      examplePrompts: ['Formatar CPF'],
      execute: executeSpy,
    });

    const executeToolUseCase = new ExecuteAgentToolUseCase(registry);
    const runPromptTurn = vi
      .fn()
      .mockResolvedValueOnce(
        '```json\n{"type":"tool_call","toolId":"table.format_column","args":{"columnId":"c1"},"thought":"Padronizar CPF localmente"}\n```',
      )
      .mockResolvedValueOnce(
        '```json\n{"type":"final","reply":"CPFs padronizados com sucesso.","patch":{"summary":"1 célula ajustada","updatedCells":[{"rowId":"r1","columnId":"c1","nextValue":"123.456.789-09"}]}}\n```',
      );

    const runner: IAgentRunnerPort = {
      discoverInstalledAgents: vi.fn().mockResolvedValue([]),
      runTableCommand: vi.fn(),
      runPromptTurn,
    };

    const useCase = new RunAgentToolLoopUseCase(registry, executeToolUseCase, runner);
    const result = await useCase.execute({
      agent: createSampleAgent(),
      prompt: 'Formate os CPFs',
      activeTable: createSampleTable(),
      projectId: 'proj-1',
    });

    // Verifica injeção do catálogo no primeiro turno e execução da ferramenta
    expect(runPromptTurn).toHaveBeenCalledTimes(2);
    expect(runPromptTurn.mock.calls[0][1]).toContain('table.format_column');
    expect(executeSpy).toHaveBeenCalledWith({ columnId: 'c1' }, expect.objectContaining({ projectId: 'proj-1' }));
    expect(result.reply).toBe('CPFs padronizados com sucesso.');
    expect(result.patch?.updatedCells).toHaveLength(1);
    expect(result.steps?.some((s) => s.scope === 'local' && s.status === 'done')).toBe(true);
  });

  it('pausa o loop quando falta permissão crua, sinaliza comando sensível e retoma após aprovação', async () => {
    // Configura guarda de permissão que nega na primeira chamada e libera após grant simulado
    let granted = false;
    const permissionGuard: IToolPermissionGuardPort = {
      checkPermissions: vi.fn(async (keys: string[]) => ({
        allowed: granted,
        missingKeys: granted ? [] : keys,
      })),
      consumeOnceGrants: vi.fn(),
    };

    const registry = new ToolRegistryService();
    const shellExecSpy = vi.fn().mockResolvedValue({
      ok: true,
      status: 'success',
      summary: 'Comando executado.',
      stepLabel: 'PowerShell executado',
      data: { stdout: 'ok' },
    });

    registry.register({
      id: 'shell.run_command',
      title: 'Executar comando no terminal',
      category: 'machine-fs',
      privacy: 'machine-action',
      description: 'Executa comando shell.',
      requiresPermission: true,
      permissionKeyHint: 'shell:<comando>',
      parameters: [{ name: 'command', type: 'string', required: true, description: 'Comando' }],
      examplePrompts: ['powershell -Command Get-Date'],
      resolvePermissionKeys: (args) => extractShellPermissionKeys(String(args.command ?? '')),
      formatActionPreview: (args) => String(args.command ?? ''),
      execute: shellExecSpy,
    });

    const executeToolUseCase = new ExecuteAgentToolUseCase(registry, permissionGuard);
    const runPromptTurn = vi
      .fn()
      .mockResolvedValueOnce(
        '{"type":"tool_call","toolId":"shell.run_command","args":{"command":"powershell -Command Get-Date"}}',
      )
      .mockResolvedValueOnce('{"type":"final","reply":"Data obtida com sucesso."}');

    const runner: IAgentRunnerPort = {
      discoverInstalledAgents: vi.fn().mockResolvedValue([]),
      runTableCommand: vi.fn(),
      runPromptTurn,
    };

    const useCase = new RunAgentToolLoopUseCase(registry, executeToolUseCase, runner);
    const firstPass = await useCase.execute({
      agent: createSampleAgent(),
      prompt: 'Veja a data no powershell',
      activeTable: createSampleTable(),
      projectId: 'proj-1',
    });

    // Verifica pausa com pedido de permissão crua e sinalização de confirmação reforçada
    expect(firstPass.permissionRequest).toBeDefined();
    expect(firstPass.permissionRequest?.permissionKeys).toEqual(['shell:powershell']);
    expect(firstPass.permissionRequest?.requiresReinforcedConfirmation).toBe(true);
    expect(firstPass.continuation).toBeDefined();
    expect(shellExecSpy).not.toHaveBeenCalled();

    // Simula aprovação pelo usuário e retomada com continuation
    granted = true;
    const resumed = await useCase.execute({
      agent: createSampleAgent(),
      prompt: 'Veja a data no powershell',
      activeTable: createSampleTable(),
      projectId: 'proj-1',
      continuation: firstPass.continuation,
    });

    expect(shellExecSpy).toHaveBeenCalledTimes(1);
    expect(resumed.permissionRequest).toBeUndefined();
    expect(resumed.reply).toBe('Data obtida com sucesso.');
  });

  it('interpreta resposta final mesmo com códigos ANSI, quebras de linha literais ou chaves fora do JSON', () => {
    const table = createSampleTable();
    // Simula saída com código ANSI, texto introdutório contendo chaves e quebra de linha literal dentro de string JSON
    const messyRaw =
      '\u001b[32mLog {ignored}\u001b[0m\n{"type":"final","reply":"Linha 1\nLinha 2","patch":{"summary":"Ajuste","updatedCells":[{"rowId":"r1","columnId":"c1","nextValue":"123.456.789-09"}]}}';

    const parsed = parseAgentTurnOutput(messyRaw, table);
    expect(parsed.kind).toBe('final');
    if (parsed.kind === 'final') {
      expect(parsed.reply).toBe('Linha 1\nLinha 2');
      expect(parsed.patch?.updatedCells).toHaveLength(1);
    }
  });

  it('pausa apenas quando o modelo solicita leitura de dados (table.get_rows) sem aprovação prévia', async () => {
    const registry = new ToolRegistryService();
    const getRowsSpy = vi.fn().mockResolvedValue({
      ok: true,
      status: 'executed',
      summary: '1 linha lida.',
      stepLabel: 'table.get_rows (1 linha(s))',
      data: { rows: [{ id: 'r1', cells: { c1: '12345678909' } }] },
    });
    registry.register({
      id: 'table.get_rows',
      title: 'Ler linhas',
      category: 'table',
      privacy: 'local-only',
      description: 'Lê linhas da tabela.',
      requiresPermission: false,
      permissionKeyHint: 'local',
      parameters: [],
      examplePrompts: ['Ler linhas'],
      execute: getRowsSpy,
    });

    const executeToolUseCase = new ExecuteAgentToolUseCase(registry);
    const runPromptTurn = vi
      .fn()
      .mockResolvedValueOnce('{"type":"tool_call","toolId":"table.get_rows","args":{"limit":10}}')
      .mockResolvedValueOnce('{"type":"final","reply":"Linhas analisadas."}');

    const runner: IAgentRunnerPort = {
      discoverInstalledAgents: vi.fn().mockResolvedValue([]),
      runTableCommand: vi.fn(),
      runPromptTurn,
    };

    const useCase = new RunAgentToolLoopUseCase(registry, executeToolUseCase, runner);
    const paused = await useCase.execute({
      agent: createSampleAgent(),
      prompt: 'Veja os valores da tabela',
      activeTable: createSampleTable(),
      cloudDataApproved: false,
    });

    expect(paused.cloudConsentRequired).toBe(true);
    expect(getRowsSpy).not.toHaveBeenCalled();

    const resumed = await useCase.execute({
      agent: createSampleAgent(),
      prompt: 'Veja os valores da tabela',
      activeTable: createSampleTable(),
      cloudDataApproved: true,
      continuation: paused.continuation,
    });

    expect(getRowsSpy).toHaveBeenCalledTimes(1);
    expect(resumed.cloudConsentRequired).toBeUndefined();
    expect(resumed.reply).toBe('Linhas analisadas.');
  });
});
