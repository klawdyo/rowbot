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

/**
 * Remove determinística e completamente uma coluna da tabela por ID ou cabeçalho,
 * limpando células, exibições computadas, preferências de exportação e reauditando a tabela.
 */
export function removeColumnFromTable(
  table: IExtractedTable,
  columnSelector: string,
): ITableColumn {
  // Normaliza o seletor para busca por ID exato ou cabeçalho insensível a maiúsculas
  const rawSelector = columnSelector.trim();
  const normalizedSelector = rawSelector.toLowerCase();

  // Localiza o índice da coluna alvo priorizando correspondência exata de ID
  let targetIndex = table.columns.findIndex((col) => col.id === rawSelector);
  if (targetIndex < 0) {
    targetIndex = table.columns.findIndex(
      (col) => col.header.trim().toLowerCase() === normalizedSelector,
    );
  }

  // Falha explicitamente caso a coluna solicitada não exista na tabela
  if (targetIndex < 0) {
    throw new Error(`Coluna "${columnSelector}" não encontrada na tabela "${table.name}".`);
  }

  // Impede remoção da última coluna restante para evitar tabela estruturalmente vazia
  if (table.columns.length <= 1) {
    throw new Error('Não é possível remover a última coluna restante da tabela.');
  }

  // Remove a definição da coluna da lista principal
  const [removedColumn] = table.columns.splice(targetIndex, 1);

  // Remove células brutas e valores computados associados à coluna em todas as linhas
  for (const row of table.rows) {
    delete row.cells[removedColumn.id];
    if (row.computedDisplayCells && removedColumn.id in row.computedDisplayCells) {
      delete row.computedDisplayCells[removedColumn.id];
    }
  }

  // Sincroniza preferências salvas de exportação removendo referência à coluna excluída
  if (table.exportPreferences) {
    table.exportPreferences.columns = table.exportPreferences.columns.filter(
      (pref) => pref.columnId !== removedColumn.id,
    );
  }

  // Recalcula inconsistências de validação sobre as colunas remanescentes
  table.issues = auditTableColumns(table.columns, table.rows);
  return removedColumn;
}
