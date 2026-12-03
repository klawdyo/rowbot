import type { SemanticColumnType } from './cell-validation-issue.interface';
import { auditTableColumns } from './validation-br.service';
import type { IExtractedTable, ITableColumn } from '../../pdf-extraction/domain/extracted-table.interface';

/**
 * Define as posições suportadas para inserção determinística de uma nova coluna na tabela.
 */
export type ColumnInsertPosition = 'start' | 'end' | 'before' | 'after' | 'index';

/**
 * Parâmetros para criação determinística de uma nova coluna em uma tabela extraída.
 */
export interface IAddColumnOptions {
  header: string;
  position: ColumnInsertPosition;
  referenceColumnId?: string;
  index?: number;
  semanticType?: SemanticColumnType;
  defaultValue?: string;
}

/**
 * Insere uma nova coluna na posição solicitada (início, fim, antes, depois ou índice),
 * inicializando as células das linhas existentes e reauditando a tabela.
 */
export function addColumnToTable(
  table: IExtractedTable,
  options: IAddColumnOptions,
): ITableColumn {
  const cleanHeader = options.header.trim() || `Coluna ${table.columns.length + 1}`;
  const existingIds = new Set(table.columns.map((c) => c.id));

  // Gera identificador único no padrão col-N sem colidir com colunas já existentes
  let counter = table.columns.length + 1;
  let newColId = `col-${counter}`;
  while (existingIds.has(newColId)) {
    counter += 1;
    newColId = `col-${counter}`;
  }

  const newColumn: ITableColumn = {
    id: newColId,
    header: cleanHeader,
    semanticType: options.semanticType ?? 'generic',
    confidence: options.semanticType && options.semanticType !== 'generic' ? 1 : 0,
  };

  let insertIndex = table.columns.length;
  if (options.position === 'start') {
    insertIndex = 0;
  } else if (options.position === 'end') {
    insertIndex = table.columns.length;
  } else if (options.position === 'index' && typeof options.index === 'number') {
    insertIndex = Math.max(0, Math.min(table.columns.length, Math.trunc(options.index)));
  } else if (
    (options.position === 'before' || options.position === 'after') &&
    options.referenceColumnId
  ) {
    const refSelector = options.referenceColumnId.trim().toLowerCase();
    const refIdx = table.columns.findIndex(
      (c) => c.id === options.referenceColumnId || c.header.trim().toLowerCase() === refSelector,
    );
    if (refIdx >= 0) {
      insertIndex = options.position === 'before' ? refIdx : refIdx + 1;
    }
  }

  table.columns.splice(insertIndex, 0, newColumn);

  const initialCellValue = options.defaultValue ?? '';
  for (const row of table.rows) {
    row.cells[newColId] = initialCellValue;
  }

  table.issues = auditTableColumns(table.columns, table.rows);
  return newColumn;
}
