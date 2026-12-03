import { appendFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import type {
  IAgentDecisionLogEntry,
  IAgentPreferences,
  IChatConversationStoreSnapshot,
} from '../domain/agent-chat.interface';

/**
 * Persiste preferências globais de modelo/agente e múltiplas conversas por projeto em ~/.extract/.
 */
export class HomeDirectoryChatStorageAdapter {
  private readonly baseDir: string;

  /**
   * Inicializa o adaptador apontando por padrão para ~/.extract/ na pasta do usuário.
   */
  constructor(baseDir = path.join(os.homedir(), '.extract')) {
    this.baseDir = baseDir;
  }

  /**
   * Carrega as preferências globais do agente padrão salvo em ~/.extract/preferences.json.
   */
  public async loadAgentPreferences(): Promise<IAgentPreferences> {
    const filePath = path.join(this.baseDir, 'preferences.json');
    try {
      // Lê e valida o JSON salvo; devolve nulo caso ainda não exista
      const raw = await readFile(filePath, 'utf-8');
      const parsed = JSON.parse(raw) as Partial<IAgentPreferences>;
      return {
        defaultAgent: parsed.defaultAgent ?? null,
      };
    } catch {
      return { defaultAgent: null };
    }
  }

  /**
   * Salva o último agente/modelo escolhido como padrão global em ~/.extract/preferences.json.
   */
  public async saveAgentPreferences(preferences: IAgentPreferences): Promise<void> {
    await mkdir(this.baseDir, { recursive: true });
    const filePath = path.join(this.baseDir, 'preferences.json');
    // Serializa o agente padrão de forma legível para sobreviver a reinícios
    await writeFile(filePath, JSON.stringify(preferences, null, 2), 'utf-8');
  }

  /**
   * Carrega todas as conversas e o ponteiro de conversa ativa de um projeto em ~/.extract/conversations/.
   */
  public async loadProjectConversations(
    projectId: string,
  ): Promise<IChatConversationStoreSnapshot> {
    const filePath = this.resolveProjectConversationsPath(projectId);
    try {
      // Lê o snapshot salvo do projeto e garante estrutura válida mesmo em arquivos parciais
      const raw = await readFile(filePath, 'utf-8');
      const parsed = JSON.parse(raw) as Partial<IChatConversationStoreSnapshot>;
      const conversations = Array.isArray(parsed.conversations) ? parsed.conversations : [];
      const activeConversationId =
        typeof parsed.activeConversationId === 'string' ? parsed.activeConversationId : null;
      return { activeConversationId, conversations };
    } catch {
      return { activeConversationId: null, conversations: [] };
    }
  }

  /**
   * Persiste as conversas de um projeto em ~/.extract/conversations/<projectId>.json.
   */
  public async saveProjectConversations(
    projectId: string,
    snapshot: IChatConversationStoreSnapshot,
  ): Promise<void> {
    const conversationsDir = path.join(this.baseDir, 'conversations');
    await mkdir(conversationsDir, { recursive: true });
    const filePath = this.resolveProjectConversationsPath(projectId);
    // Grava o histórico completo das sessões para restaurar após fechar o app
    await writeFile(filePath, JSON.stringify(snapshot, null, 2), 'utf-8');
  }

  /**
   * Acrescenta um registro estruturado de decisão e execução em ~/.extract/logs/agent-decisions.jsonl.
   */
  public async appendDecisionLog(entry: IAgentDecisionLogEntry): Promise<void> {
    const logsDir = path.join(this.baseDir, 'logs');
    await mkdir(logsDir, { recursive: true });
    const logPath = path.join(logsDir, 'agent-decisions.jsonl');
    // Grava uma linha JSON por turno para permitir auditoria e treino futuro de ML clássico
    await appendFile(logPath, `${JSON.stringify(entry)}\n`, 'utf-8');
  }

  /**
   * Resolve o caminho seguro do arquivo JSON de conversas para um identificador de projeto.
   */
  private resolveProjectConversationsPath(projectId: string): string {
    // Sanitiza o ID para evitar caracteres inválidos ou travessia de diretório
    const safeId = projectId.replace(/[^a-zA-Z0-9._-]+/g, '_') || 'default';
    return path.join(this.baseDir, 'conversations', `${safeId}.json`);
  }
}
