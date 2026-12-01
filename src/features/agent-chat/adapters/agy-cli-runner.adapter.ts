import { spawn } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import type { IExtractedTable } from '../../pdf-extraction/domain/extracted-table.interface';
import type {
  IAgentDescriptor,
  IAgentTablePatchSummary,
} from '../domain/agent-chat.interface';
import type { IAgentRunnerPort } from '../ports/agent-runner.port.interface';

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
): string[] {
  // Garante presença obrigatória da flag de permissão configurada nas regras pétreas
  const flags = agent.cliFlags.includes('--dangerously-skip-permissions')
    ? [...agent.cliFlags]
    : ['--dangerously-skip-permissions', ...agent.cliFlags];

  const args = [...flags, '--print', '--output-format', 'text'];
  if (workDir) {
    args.push('--add-dir', workDir);
  }
  args.push(prompt);
  return args;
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
 * Executa um comando da CLI `agy` via spawn sem shell inseguro, capturando stdout/stderr com timeout.
 */
function execAgyProcess(
  executable: string,
  args: string[],
  cwd: string,
  timeoutMs: number,
): Promise<{ stdout: string; stderr: string; exitCode: number }> {
  return new Promise((resolve, reject) => {
    const child = spawn(executable, args, {
      cwd,
      windowsHide: true,
      shell: false,
    });

    let stdout = '';
    let stderr = '';

    const timer = setTimeout(() => {
      child.kill();
      reject(new Error(`Tempo limite excedido ao executar ${executable} (${timeoutMs}ms).`));
    }, timeoutMs);

    child.stdout.on('data', (chunk: Buffer) => {
      stdout += chunk.toString('utf-8');
    });
    child.stderr.on('data', (chunk: Buffer) => {
      stderr += chunk.toString('utf-8');
    });
    child.on('error', (error) => {
      clearTimeout(timer);
      reject(error);
    });
    child.on('close', (code) => {
      clearTimeout(timer);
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
}
