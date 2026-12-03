import { mkdtemp, readFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { HomeDirectoryChatStorageAdapter } from '../adapters/home-directory-chat-storage.adapter';
import type { IAgentDescriptor, IChatConversationStoreSnapshot } from '../domain/agent-chat.interface';

describe('HomeDirectoryChatStorageAdapter', () => {
  let tempRoot = '';

  beforeEach(async () => {
    tempRoot = await mkdtemp(path.join(os.tmpdir(), 'extract-chat-storage-'));
  });

  afterEach(async () => {
    await rm(tempRoot, { recursive: true, force: true });
  });

  it('persists and reloads the default selected agent across restarts', async () => {
    const adapter = new HomeDirectoryChatStorageAdapter(tempRoot);
    const initial = await adapter.loadAgentPreferences();
    expect(initial.defaultAgent).toBeNull();

    const chosenAgent: IAgentDescriptor = {
      id: 'default:gemini-4-hydrogen-high',
      label: 'Antigravity Padrão · Gemini 4 Hydrogen (High)',
      description: 'agy --dangerously-skip-permissions --model gemini-4-hydrogen-high',
      source: 'default-model',
      cliFlags: ['--dangerously-skip-permissions', '--model', 'gemini-4-hydrogen-high'],
    };

    await adapter.saveAgentPreferences({ defaultAgent: chosenAgent });

    // Simula reinício criando nova instância apontando para o mesmo diretório base
    const reloadedAdapter = new HomeDirectoryChatStorageAdapter(tempRoot);
    const reloaded = await reloadedAdapter.loadAgentPreferences();
    expect(reloaded.defaultAgent).toEqual(chosenAgent);
  });

  it('persists and reloads multiple conversations per project across restarts', async () => {
    const adapter = new HomeDirectoryChatStorageAdapter(tempRoot);
    const emptySnapshot = await adapter.loadProjectConversations('proj-freq-2026');
    expect(emptySnapshot.conversations).toEqual([]);
    expect(emptySnapshot.activeConversationId).toBeNull();

    const snapshot: IChatConversationStoreSnapshot = {
      activeConversationId: 'conv-2',
      conversations: [
        {
          id: 'conv-1',
          title: 'Formatar CPFs',
          projectId: 'proj-freq-2026',
          createdAt: '2026-12-03T14:00:00.000Z',
          updatedAt: '2026-12-03T14:05:00.000Z',
          messages: [
            { id: 'u1', role: 'user', content: 'Formatar CPFs', timestamp: '14:00' },
          ],
        },
        {
          id: 'conv-2',
          title: 'Status aprovação',
          projectId: 'proj-freq-2026',
          createdAt: '2026-12-03T14:10:00.000Z',
          updatedAt: '2026-12-03T14:12:00.000Z',
          messages: [
            { id: 'u2', role: 'user', content: 'Trocar frequência para aprovado', timestamp: '14:10' },
          ],
        },
      ],
    };

    await adapter.saveProjectConversations('proj-freq-2026', snapshot);

    const reloadedAdapter = new HomeDirectoryChatStorageAdapter(tempRoot);
    const reloaded = await reloadedAdapter.loadProjectConversations('proj-freq-2026');
    expect(reloaded.activeConversationId).toBe('conv-2');
    expect(reloaded.conversations).toHaveLength(2);
    expect(reloaded.conversations[1].messages[0].content).toBe('Trocar frequência para aprovado');
  });

  it('appends structured decision logs as JSONL for future ML training', async () => {
    const adapter = new HomeDirectoryChatStorageAdapter(tempRoot);
    await adapter.appendDecisionLog({
      entryId: 'dec-1',
      timestamp: '2026-12-03T15:50:00.000Z',
      projectId: 'proj-freq-2026',
      tableId: 'tbl-1',
      userPrompt: 'Aplicar aprovado se freq >= 75',
      agentId: 'default:gemini-4',
      sourceRoute: 'ai-tool-loop',
      schemaSummary: {
        tableName: 'Frequências',
        rowCount: 4,
        columnCount: 4,
        issueCount: 0,
        semanticTypeCounts: { numeric: 1, generic: 3 },
        columns: [{ id: 'col-4', header: 'Freq. (%)', semanticType: 'numeric' }],
      },
      calledToolIds: ['table.apply_computed_transform'],
      usedCloudRowData: false,
      resolutionTarget: 'local-only',
      outcomeStatus: 'completed',
      steps: [],
      finalReply: 'Regra aplicada localmente.',
      succeeded: true,
    });

    const raw = await readFile(path.join(tempRoot, 'logs', 'agent-decisions.jsonl'), 'utf-8');
    const lines = raw.trim().split('\n');
    expect(lines).toHaveLength(1);
    const parsed = JSON.parse(lines[0]) as {
      userPrompt: string;
      succeeded: boolean;
      resolutionTarget: string;
    };
    expect(parsed.userPrompt).toBe('Aplicar aprovado se freq >= 75');
    expect(parsed.succeeded).toBe(true);
    expect(parsed.resolutionTarget).toBe('local-only');
  });
});
