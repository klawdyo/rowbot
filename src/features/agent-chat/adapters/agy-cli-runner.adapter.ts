import { spawn } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import type { IExtractedTable } from '../../pdf-extraction/domain/extracted-table.interface';
import type {
  IAgentDescriptor,
  IAgentTablePatchSummary,
} from '../domain/agent-chat.interface';
import { buildTableSchemaSummaryForMl } from '../domain/decision-log.builder';
import type { IAgentPromptTurnOptions, IAgentRunnerPort } from '../ports/agent-runner.port.interface';

/**
 * Faz o parsing da saída de `agy agents` convertendo cada linha válida em um descritor de agente customizado.
 */
export function parseAgyAgentsOutput(stdout: string): IAgentDescriptor[] {
  // Divide em linhas descartando cabeçalhos vazios e mensagens informativas de status
  const lines = stdout
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(
      (line) =>
        line.length > 0 &&
        !/^(fetching|available|no agents|nenhum)/i.test(line),
    );

  const descriptors: IAgentDescriptor[] = [];
  for (const line of lines) {
    // Suporta formato "id\tNome" ou nome simples
    const [rawId, rawLabel] = line.split(/\t+/).map((part) => part.trim());
    if (!rawId) {
      continue;
    }
    descriptors.push({
      id: `agent:${rawId}`,
      label: rawLabel || rawId,
      description: `agy --dangerously-skip-permissions --agent ${rawId}`,
      source: 'custom-agent',
      cliFlags: ['--dangerously-skip-permissions', '--agent', rawId],
    });
  }

  return descriptors;
}

/**
 * Faz o parsing da saída de `agy models` para fallback quando nenhum agente customizado está instalado.
 */
export function parseAgyModelsOutput(stdout: string): IAgentDescriptor[] {
  const lines = stdout
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !/^fetching/i.test(line));

  const descriptors: IAgentDescriptor[] = [];
  for (const line of lines) {
    // Separa identificador do modelo e nome legível separados por tabulação
    const parts = line.split(/\t+/).map((part) => part.trim());
    const modelId = parts[0];
    const modelName = parts[1] || modelId;
    if (!modelId || /\s/.test(modelId)) {
      continue;
    }

    descriptors.push({
      id: `default:${modelId}`,
      label: `Antigravity Padrão · ${modelName}`,
      description: `agy --dangerously-skip-permissions --model ${modelId}`,
      source: 'default-model',
      cliFlags: ['--dangerously-skip-permissions', '--model', modelId],
    });
  }

  return descriptors;
}

/**
 * Monta com segurança a lista de argumentos da CLI `agy` sempre com `--dangerously-skip-permissions`.
 */
export function buildAgyCliArgs(
  agent: IAgentDescriptor,
  prompt: string,
  workDir?: string,
  outputFormat: 'text' | 'stream-json' = 'text',
): string[] {
  // Garante presença obrigatória da flag de permissão configurada nas regras pétreas
  const flags = agent.cliFlags.includes('--dangerously-skip-permissions')
    ? [...agent.cliFlags]
    : ['--dangerously-skip-permissions', ...agent.cliFlags];

  // Define formato de saída antes do prompt para que --print não capture --output-format como valor
  const args = [...flags, '--output-format', outputFormat];
  if (workDir) {
    // Adiciona diretório de trabalho autorizado quando informado
    args.push('--add-dir', workDir);
  }
  // Anexa o prompt diretamente à flag --print para evitar ambiguidade no parser da CLI
  args.push(`--print=${prompt}`);
  return args;
}

/**
 * Extrai texto útil de uma linha emitida pelo `agy --output-format stream-json` com fallback para texto puro.
 */
export function parseAgyStreamJsonLine(line: string): string {
  const trimmed = line.trim();
  if (!trimmed) {
    return '';
  }

  // Tenta interpretar evento JSON linha a linha buscando campos usuais de streaming
  try {
    const parsed = JSON.parse(trimmed) as {
      text?: unknown;
      content?: unknown;
      delta?: { text?: unknown; content?: unknown } | string;
    };
    if (typeof parsed.text === 'string') {
      return parsed.text;
    }
    if (typeof parsed.content === 'string') {
      return parsed.content;
    }
    if (typeof parsed.delta === 'string') {
      return parsed.delta;
    }
    if (parsed.delta && typeof parsed.delta === 'object') {
      if (typeof parsed.delta.text === 'string') {
        return parsed.delta.text;
      }
      if (typeof parsed.delta.content === 'string') {
        return parsed.delta.content;
      }
    }
    return '';
  } catch {
    // Quando a linha não é JSON, preserva o texto original
    return trimmed;
  }
}

/**
 * Extrai um bloco JSON estruturado de alterações de células (patch) retornado na resposta do modelo.
 */
export function extractPatchFromAgentReply(
  replyText: string,
  activeTable: IExtractedTable,
): IAgentTablePatchSummary | undefined {
  // Localiza eventual bloco ```json ... ``` na saída do modelo
  const jsonMatch = replyText.match(/```json\s*([\s\S]*?)```/i);
  if (!jsonMatch?.[1]) {
    return undefined;
  }

  try {
    const parsed = JSON.parse(jsonMatch[1]) as {
      summary?: string;
      updatedCells?: Array<{ rowId?: string; columnId?: string; nextValue?: string }>;
    };
    if (!Array.isArray(parsed.updatedCells) || parsed.updatedCells.length === 0) {
      return undefined;
    }

    // Valida contra IDs reais de linhas e colunas da tabela ativa para rejeitar referências inexistentes
    const validRowIds = new Set(activeTable.rows.map((r) => r.id));
    const validColIds = new Set(activeTable.columns.map((c) => c.id));
    const safeUpdates = parsed.updatedCells
      .filter(
        (item): item is { rowId: string; columnId: string; nextValue: string } =>
          typeof item.rowId === 'string' &&
          typeof item.columnId === 'string' &&
          typeof item.nextValue === 'string' &&
          validRowIds.has(item.rowId) &&
          validColIds.has(item.columnId),
      );

    if (safeUpdates.length === 0) {
      return undefined;
    }

    return {
      patchId: `patch-${Date.now()}`,
      summary: parsed.summary || `Sugestão de ajuste para ${safeUpdates.length} célula(s).`,
      affectedRows: new Set(safeUpdates.map((item) => item.rowId)).size,
      resolvedIssuesCount: safeUpdates.length,
      applied: false,
      updatedCells: safeUpdates,
    };
  } catch {
    return undefined;
  }
}

/**
 * Executa um comando da CLI `agy` via spawn sem shell inseguro, capturando stdout/stderr com timeout e cancelamento.
 */
function execAgyProcess(
  executable: string,
  args: string[],
  cwd: string,
  timeoutMs: number,
  options?: { onChunk?: (chunk: string) => void; signal?: AbortSignal },
): Promise<{ stdout: string; stderr: string; exitCode: number }> {
  return new Promise((resolve, reject) => {
    // Rejeita imediatamente se o chamador já tiver cancelado a execução
    if (options?.signal?.aborted) {
      reject(new Error('Execução cancelada pelo usuário.'));
      return;
    }

    const child = spawn(executable, args, {
      cwd,
      windowsHide: true,
      shell: false,
    });

    let stdout = '';
    let stderr = '';
    let settled = false;

    const cleanupSignal = (): void => {
      options?.signal?.removeEventListener('abort', onAbort);
    };

    const onAbort = (): void => {
      if (settled) {
        return;
      }
      settled = true;
      clearTimeout(timer);
      child.kill();
      cleanupSignal();
      reject(new Error('Execução cancelada pelo usuário.'));
    };

    options?.signal?.addEventListener('abort', onAbort, { once: true });

    const timer = setTimeout(() => {
      if (settled) {
        return;
      }
      settled = true;
      child.kill();
      cleanupSignal();
      reject(new Error(`Tempo limite excedido ao executar ${executable} (${timeoutMs}ms).`));
    }, timeoutMs);

    child.stdout.on('data', (chunk: Buffer) => {
      const text = chunk.toString('utf-8');
      stdout += text;
      options?.onChunk?.(text);
    });
    child.stderr.on('data', (chunk: Buffer) => {
      stderr += chunk.toString('utf-8');
    });
    child.on('error', (error: NodeJS.ErrnoException) => {
      if (settled) {
        return;
      }
      settled = true;
      clearTimeout(timer);
      cleanupSignal();
      // Fornece mensagem amigável quando o binário agy não está instalado no PATH
      if (error.code === 'ENOENT') {
        reject(
          new Error(
            `CLI '${executable}' não encontrada no PATH da máquina. Instale o Antigravity CLI ou ajuste o PATH.`,
          ),
        );
        return;
      }
      reject(error);
    });
    child.on('close', (code) => {
      if (settled) {
        return;
      }
      settled = true;
      clearTimeout(timer);
      cleanupSignal();
      resolve({ stdout, stderr, exitCode: code ?? 0 });
    });
  });
}

/**
 * Adaptador real de infraestrutura para descoberta e execução do Antigravity CLI (`agy --dangerously-skip-permissions`).
 */
export class AgyCliRunnerAdapter implements IAgentRunnerPort {
  private readonly executable: string;

  /**
   * Inicializa o adaptador permitindo customizar o binário do agy em testes.
   */
  constructor(executable = 'agy') {
    this.executable = executable;
  }

  /**
   * Lista agentes customizados instalados via `agy agents` com fallback automático para `agy models`.
   */
  public async discoverInstalledAgents(): Promise<IAgentDescriptor[]> {
    try {
      // Consulta primeiro agentes customizados instalados na máquina
      const agentsOutput = await execAgyProcess(this.executable, ['agents'], os.homedir(), 15000);
      const customAgents = parseAgyAgentsOutput(agentsOutput.stdout);
      if (customAgents.length > 0) {
        return customAgents;
      }

      // Fallback especificado: consulta modelos disponíveis via `agy models`
      const modelsOutput = await execAgyProcess(this.executable, ['models'], os.homedir(), 20000);
      return parseAgyModelsOutput(modelsOutput.stdout);
    } catch {
      // Devolve lista vazia de forma resiliente caso `agy` não esteja acessível no PATH
      return [];
    }
  }

  /**
   * Executa um comando do usuário via `agy --dangerously-skip-permissions` sobre um snapshot JSON da tabela ativa.
   */
  public async runTableCommand(
    agent: IAgentDescriptor,
    prompt: string,
    activeTable: IExtractedTable,
    workDir?: string,
  ): Promise<{ reply: string; patch?: IAgentTablePatchSummary }> {
    // Prepara diretório temporário isolado dentro de ~/.extract/agent-workdir se não informado
    const targetDir =
      workDir ?? path.join(os.homedir(), '.extract', 'agent-workdir', activeTable.id);
    await mkdir(targetDir, { recursive: true });

    // Salva snapshot da tabela autorizada pelo usuário para consulta pelo agente
    const snapshotPath = path.join(targetDir, 'table-input.json');
    await writeFile(snapshotPath, JSON.stringify(activeTable, null, 2), 'utf-8');

    // Constrói prompt estruturado orientando o modelo a retornar JSON de patch quando sugerir correções
    const structuredPrompt = [
      `Você está auxiliando o aplicativo Extract na tabela "${activeTable.name}".`,
      `O arquivo "${snapshotPath}" contém as colunas, linhas e inconsistências atuais.`,
      `Solicitação do usuário: ${prompt}`,
      'Responda em português do Brasil de forma concisa. Se sugerir alterações de células, inclua um bloco ```json com {"summary": "...", "updatedCells": [{"rowId": "...", "columnId": "...", "nextValue": "..."}]}.',
    ].join('\n');

    const args = buildAgyCliArgs(agent, structuredPrompt, targetDir);
    const result = await execAgyProcess(this.executable, args, targetDir, 120000);
    const reply = (result.stdout || result.stderr).trim() || 'Comando concluído pelo agente.';
    const patch = extractPatchFromAgentReply(reply, activeTable);

    return { reply, patch };
  }

  /**
   * Executa um turno arbitrário do protocolo estruturado via `agy` com suporte a streaming e cancelamento.
   */
  public async runPromptTurn(
    agent: IAgentDescriptor,
    prompt: string,
    activeTable: IExtractedTable,
    options: IAgentPromptTurnOptions = {},
  ): Promise<string> {
    // Prepara diretório isolado e grava apenas os metadados de esquema (sem vazar linhas sensíveis por padrão)
    const targetDir =
      options.workDir ?? path.join(os.homedir(), '.extract', 'agent-workdir', activeTable.id);
    await mkdir(targetDir, { recursive: true });
    const schemaPath = path.join(targetDir, 'table-schema.json');
    const schemaSummary = {
      id: activeTable.id,
      ...buildTableSchemaSummaryForMl(activeTable),
    };
    await writeFile(schemaPath, JSON.stringify(schemaSummary, null, 2), 'utf-8');

    const format = options.outputFormat ?? 'text';
    const args = buildAgyCliArgs(agent, prompt, targetDir, format);
    let streamedText = '';

    // Executa o processo filho repassando chunks parciais quando streaming estiver habilitado
    const result = await execAgyProcess(this.executable, args, targetDir, 120000, {
      signal: options.signal,
      onChunk: (rawChunk) => {
        if (format === 'stream-json') {
          const parsedPieces = rawChunk
            .split(/\r?\n/)
            .map((line) => parseAgyStreamJsonLine(line))
            .filter(Boolean);
          const joined = parsedPieces.join('');
          if (joined) {
            streamedText += joined;
            options.onChunk?.(joined);
          }
          return;
        }
        options.onChunk?.(rawChunk);
      },
    });

    if (format === 'stream-json' && streamedText.trim()) {
      return streamedText.trim();
    }
    return (result.stdout || result.stderr).trim() || 'Comando concluído pelo agente.';
  }
}
