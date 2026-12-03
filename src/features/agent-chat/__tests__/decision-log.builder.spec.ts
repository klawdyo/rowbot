import { describe, expect, it } from 'vitest';
import type { IExtractedTable } from '../../pdf-extraction/domain/extracted-table.interface';
import {
  buildDecisionLogEntry,
  buildTableSchemaSummaryForMl,
  isUserCorrectionFeedback,
} from '../domain/decision-log.builder';

describe('decision-log.builder (ML Training Dataset & Feedback)', () => {
  const sampleTable: IExtractedTable = {
    id: 'tbl-1',
    name: 'Frequências',
    pageRange: { start: 1, end: 1 },
    columns: [
      { id: 'col-1', header: 'Nome', semanticType: 'name', confidence: 1 },
      { id: 'col-2', header: 'Freq. (%)', semanticType: 'numeric', confidence: 1 },
    ],
    rows: [{ id: 'r1', sourcePage: 1, cells: { 'col-1': 'Ana', 'col-2': '96.46' } }],
    issues: [
      {
        rowId: 'r1',
        columnId: 'col-2',
        columnType: 'numeric',
        code: 'INVALID_NUMBER',
        message: 'Exemplo',
        rawValue: 'abc',
      },
    ],
  };

  it('builds schema summary with semanticTypeCounts and issueCount without leaking row values', () => {
    const summary = buildTableSchemaSummaryForMl(sampleTable);
    expect(summary.rowCount).toBe(1);
    expect(summary.columnCount).toBe(2);
    expect(summary.issueCount).toBe(1);
    expect(summary.semanticTypeCounts).toEqual({ name: 1, numeric: 1 });
    expect(JSON.stringify(summary)).not.toContain('96.46');
  });

  it('detects user correction phrases and assigns binary resolutionTarget accurately', () => {
    expect(isUserCorrectionFeedback('Você errou, não fez o que pedi')).toBe(true);
    expect(isUserCorrectionFeedback('Corrija a coluna por favor')).toBe(true);
    expect(isUserCorrectionFeedback('Mude o nome da coluna para Frequência')).toBe(false);

    const localEntry = buildDecisionLogEntry({
      table: sampleTable,
      userPrompt: 'Mude o nome da coluna',
      agentId: 'default:gemini',
      sourceRoute: 'ai-tool-loop',
      calledToolIds: ['table.rename_column'],
      outcomeStatus: 'completed',
      steps: [],
      finalReply: 'Renomeada.',
      succeeded: true,
    });
    expect(localEntry.usedCloudRowData).toBe(false);
    expect(localEntry.resolutionTarget).toBe('local-only');

    const cloudEntry = buildDecisionLogEntry({
      table: sampleTable,
      userPrompt: 'Corrija o valor inválido',
      agentId: 'default:gemini',
      sourceRoute: 'ai-tool-loop',
      calledToolIds: ['table.get_rows', 'table.update_cells'],
      outcomeStatus: 'completed',
      steps: [],
      finalReply: 'Corrigida.',
      succeeded: true,
    });
    expect(cloudEntry.usedCloudRowData).toBe(true);
    expect(cloudEntry.resolutionTarget).toBe('needs-cloud-data');
  });
});
