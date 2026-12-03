import { describe, expect, it } from 'vitest';
import type { IExtractedTable } from '../../pdf-extraction/domain/extracted-table.interface';
import {
  buildAgyCliArgs,
  extractPatchFromAgentReply,
  parseAgyAgentsOutput,
  parseAgyModelsOutput,
  parseAgyStreamJsonLine,
} from '../adapters/agy-cli-runner.adapter';

describe('AgyCliRunnerAdapter (agy --dangerously-skip-permissions)', () => {
  it('parses custom agents from `agy agents` and falls back to `agy models` output cleanly', () => {
    // Testa parsing de agentes customizados
    const customAgents = parseAgyAgentsOutput('auditor-br\tAuditor Cadastral BR\n');
    expect(customAgents).toHaveLength(1);
    expect(customAgents[0].source).toBe('custom-agent');
    expect(customAgents[0].cliFlags).toEqual([
      '--dangerously-skip-permissions',
      '--agent',
      'auditor-br',
    ]);

    // Testa parsing da saída real de `agy models`
    const models = parseAgyModelsOutput(
      'Fetching available models...\ngemini-4-neon-high\tGemini 4 Neon (High)\nclaude-sonnet-5-5-medium\tClaude Sonnet 5.5 (Medium)\n',
    );
    expect(models).toHaveLength(2);
    expect(models[0].id).toBe('default:gemini-4-neon-high');
    expect(models[0].cliFlags).toContain('--dangerously-skip-permissions');
  });

  it('builds safe CLI arguments always enforcing --dangerously-skip-permissions and extracts valid JSON patches', () => {
    const models = parseAgyModelsOutput('gemini-4-neon-high\tGemini 4 Neon (High)');
    const args = buildAgyCliArgs(models[0], 'Corrigir e-mails inválidos', 'C:\\Users\\demo\\.extract');
    expect(args).toContain('--dangerously-skip-permissions');
    expect(args).toContain('--model');
    expect(args).toContain('gemini-4-neon-high');
    expect(args).toContain('--add-dir');

    // Testa extração de patch validando contra linhas e colunas reais
    const table: IExtractedTable = {
      id: 't1',
      name: 'Tabela 1',
      pageRange: { start: 1, end: 1 },
      columns: [{ id: 'c1', header: 'E-mail', semanticType: 'email', confidence: 1 }],
      rows: [{ id: 'r1', sourcePage: 1, cells: { c1: 'ana@@ifrn..br' } }],
      issues: [],
    };
    const reply = [
      'Corrigi o domínio do e-mail inválido.',
      '```json',
      '{"summary":"Correção de 1 e-mail","updatedCells":[{"rowId":"r1","columnId":"c1","nextValue":"ana@ifrn.edu.br"},{"rowId":"inexistente","columnId":"c1","nextValue":"ignorado"}]}',
      '```',
    ].join('\n');

    const patch = extractPatchFromAgentReply(reply, table);
    expect(patch?.updatedCells).toHaveLength(1);
    expect(patch?.updatedCells[0].nextValue).toBe('ana@ifrn.edu.br');
  });

  it('monta argumentos com stream-json quando solicitado e extrai texto de eventos stream-json', () => {
    const models = parseAgyModelsOutput('gemini-4-neon-high\tGemini 4 Neon (High)');
    const args = buildAgyCliArgs(
      models[0],
      'Analisar',
      'C:\\Users\\demo\\.extract',
      'stream-json',
    );
    expect(args).toContain('--output-format');
    expect(args).toContain('stream-json');
    expect(args).toContain('--print=Analisar');
    // Garante que --print não capture --output-format como valor de prompt
    expect(args.indexOf('--output-format')).toBeLessThan(args.indexOf('--print=Analisar'));

    // Testa parsing de eventos JSON por linha emitidos em streaming
    expect(parseAgyStreamJsonLine('{"type":"delta","text":"Olá "}')).toBe('Olá ');
    expect(parseAgyStreamJsonLine('{"type":"result","content":"mundo"}')).toBe('mundo');
    expect(parseAgyStreamJsonLine('texto simples sem json')).toBe('texto simples sem json');
  });
});
