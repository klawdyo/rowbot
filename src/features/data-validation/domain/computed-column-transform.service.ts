import type { IExtractedTable } from '../../pdf-extraction/domain/extracted-table.interface';
import type { ICellValidationIssue } from './cell-validation-issue.interface';
import { NumericBr } from './numeric-br.value-object';
import { auditTableColumns } from './validation-br.service';

/**
 * Descreve uma linha que falhou ao avaliar a expressão determinística gerada pelo modelo.
 */
export interface IComputedTransformFailure {
  rowId: string;
  rawValue: string;
  error: string;
}

/**
 * Resultado da aplicação de uma função determinística de exibição sobre uma coluna (Value Object).
 */
export interface IComputedTransformResult {
  appliedCount: number;
  failedRows: IComputedTransformFailure[];
}

const FORBIDDEN_EXPRESSION_PATTERN =
  /\b(process|require|globalThis|window|document|fetch|XMLHttpRequest|eval|Function|import|child_process)\b/;

/**
 * Converte texto numérico usando o Value Object NumericBr, devolvendo NaN quando inválido.
 */
export function parseBrazilianNumber(rawValue: unknown): number {
  try {
    return new NumericBr(typeof rawValue === 'number' ? rawValue : String(rawValue ?? '')).toNumber();
  } catch {
    return Number.NaN;
  }
}

/**
 * Aplica uma expressão determinística de exibição em uma coluna preservando o valor original em row.cells (Value Object).
 */
export function applyComputedColumnTransform(
  table: IExtractedTable,
  targetColumnId: string,
  expression: string,
  description?: string,
): IComputedTransformResult {
  const targetColumn = table.columns.find((col) => col.id === targetColumnId);
  if (!targetColumn) {
    throw new Error(`Coluna "${targetColumnId}" não encontrada na tabela ativa.`);
  }
  if (FORBIDDEN_EXPRESSION_PATTERN.test(expression)) {
    throw new Error('Expressão rejeitada por conter identificador não permitido.');
  }

  // Compila função isolada recebendo apenas o dicionário de células e helpers puros
  const evaluator = new Function(
    'row',
    'num',
    'str',
    `"use strict"; return (${expression});`,
  ) as (
    row: Record<string, string>,
    num: (v: unknown) => number,
    str: (v: unknown) => string,
  ) => unknown;

  targetColumn.computedDisplayExpression = expression;
  targetColumn.computedDisplayDescription = description;

  let appliedCount = 0;
  const failedRows: IComputedTransformFailure[] = [];
  const computedIssues: ICellValidationIssue[] = [];

  for (const row of table.rows) {
    // Expõe as células tanto por columnId quanto por header para tolerar referências do modelo
    const rowContext: Record<string, string> = { ...row.cells };
    for (const col of table.columns) {
      rowContext[col.header] = row.cells[col.id] ?? '';
    }

    try {
      const evaluated = evaluator(rowContext, parseBrazilianNumber, (v) => String(v ?? ''));
      if (evaluated === null || evaluated === undefined || Number.isNaN(evaluated)) {
        throw new Error('Resultado vazio ou numérico inválido (NaN).');
      }
      row.computedDisplayCells = {
        ...(row.computedDisplayCells ?? {}),
        [targetColumnId]: String(evaluated),
      };
      appliedCount += 1;
    } catch (error) {
      const reason = error instanceof Error ? error.message : 'Falha ao avaliar expressão.';
      const rawValue = row.cells[targetColumnId] ?? '';
      failedRows.push({ rowId: row.id, rawValue, error: reason });
      computedIssues.push({
        rowId: row.id,
        columnId: targetColumnId,
        columnType: targetColumn.semanticType,
        code: 'COMPUTED_RULE_ERROR',
        message: `Regra computada: ${reason}`,
        rawValue,
      });
    }
  }

  // Reaudita colunas padrão preservando também as falhas da regra computada
  const baseIssues = auditTableColumns(table.columns, table.rows).filter(
    (issue) =>
      !computedIssues.some(
        (ci) => ci.rowId === issue.rowId && ci.columnId === issue.columnId,
      ),
  );
  table.issues = [...baseIssues, ...computedIssues];

  return { appliedCount, failedRows };
}

/**
 * Avalia uma expressão de fórmula em uma única linha de amostra para preview ao vivo sem mutar a tabela.
 */
export function evaluateFormulaPreviewForRow(
  table: IExtractedTable,
  expression: string,
  rowId?: string,
): { ok: true; value: string } | { ok: false; error: string } {
  // Valida expressão vazia ou contendo identificadores bloqueados antes de compilar
  const trimmed = expression.trim();
  if (!trimmed) {
    return { ok: false, error: 'Digite uma expressão JavaScript/TypeScript válida.' };
  }
  if (FORBIDDEN_EXPRESSION_PATTERN.test(trimmed)) {
    return { ok: false, error: 'Expressão rejeitada por conter identificador não permitido.' };
  }

  // Seleciona a linha solicitada ou a primeira linha disponível como amostra
  const sampleRow = (rowId ? table.rows.find((r) => r.id === rowId) : undefined) ?? table.rows[0];
  if (!sampleRow) {
    return { ok: false, error: 'A tabela não possui linhas para pré-visualização.' };
  }

  try {
    // Compila a expressão pura isolada com acesso apenas a row, num e str
    const evaluator = new Function(
      'row',
      'num',
      'str',
      `"use strict"; return (${trimmed});`,
    ) as (
      row: Record<string, string>,
      num: (v: unknown) => number,
      str: (v: unknown) => string,
    ) => unknown;

    // Monta dicionário de contexto acessível tanto por ID quanto por cabeçalho
    const rowContext: Record<string, string> = { ...sampleRow.cells };
    for (const col of table.columns) {
      rowContext[col.header] = sampleRow.cells[col.id] ?? '';
    }

    const evaluated = evaluator(rowContext, parseBrazilianNumber, (v) => String(v ?? ''));
    if (evaluated === null || evaluated === undefined || Number.isNaN(evaluated)) {
      return { ok: false, error: 'Resultado vazio ou numérico inválido (NaN).' };
    }
    return { ok: true, value: String(evaluated) };
  } catch (error) {
    const reason = error instanceof Error ? error.message : 'Erro ao avaliar expressão.';
    return { ok: false, error: reason };
  }
}

/**
 * Recalcula manualmente uma coluna que já possui fórmula salva usando os valores atuais das células.
 */
export function recalculateComputedColumn(
  table: IExtractedTable,
  targetColumnId: string,
): IComputedTransformResult {
  // Localiza a coluna alvo e valida se há fórmula configurada
  const targetColumn = table.columns.find((col) => col.id === targetColumnId);
  if (!targetColumn) {
    throw new Error(`Coluna "${targetColumnId}" não encontrada na tabela ativa.`);
  }
  if (!targetColumn.computedDisplayExpression?.trim()) {
    throw new Error(`A coluna "${targetColumn.header}" não possui fórmula configurada.`);
  }

  // Reexecuta a expressão determinística preservando a descrição legível existente
  return applyComputedColumnTransform(
    table,
    targetColumn.id,
    targetColumn.computedDisplayExpression,
    targetColumn.computedDisplayDescription,
  );
}

/**
 * Converte uma coluna computada em coluna de texto fixa, gravando os valores calculados em row.cells e removendo a fórmula.
 */
export function convertComputedColumnToText(
  table: IExtractedTable,
  targetColumnId: string,
): void {
  // Localiza a coluna alvo dentro da tabela
  const targetColumn = table.columns.find((col) => col.id === targetColumnId);
  if (!targetColumn) {
    throw new Error(`Coluna "${targetColumnId}" não encontrada na tabela ativa.`);
  }

  // Materializa o valor calculado atual em row.cells e limpa a projeção computada de cada linha
  for (const row of table.rows) {
    const computedValue = row.computedDisplayCells?.[targetColumnId];
    if (computedValue !== undefined) {
      row.cells[targetColumnId] = computedValue;
      delete row.computedDisplayCells![targetColumnId];
    }
  }

  // Remove os metadados de fórmula da coluna e reaudita a tabela
  delete targetColumn.computedDisplayExpression;
  delete targetColumn.computedDisplayDescription;
  table.issues = auditTableColumns(table.columns, table.rows);
}
