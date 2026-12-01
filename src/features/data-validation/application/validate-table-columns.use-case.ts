import type { IExtractedTable } from '../../pdf-extraction/domain/extracted-table.interface';
import { auditTableColumns, classifyColumnSemanticType } from '../domain/validation-br.service';

/**
 * Caso de uso desacoplado para classificar semanticamente colunas e auditar células via validation-br,
 * reutilizável após extração no Main Process e após edições inline no Renderer.
 */
export class ValidateTableColumnsUseCase {
  /**
   * Classifica colunas ainda genéricas analisando toda a coluna e executa a auditoria completa de células.
   */
  public classifyAndAuditTable(table: IExtractedTable): IExtractedTable {
    // Recalcula o tipo semântico apenas das colunas sem classificação explícita prévia
    const classifiedColumns = table.columns.map((column) => {
      if (column.semanticType !== 'generic' && column.confidence > 0) {
        return column;
      }

      // Coleta todos os valores da coluna para análise global (regra D06)
      const columnValues = table.rows.map((row) => row.cells[column.id] ?? '');
      const detected = classifyColumnSemanticType(column.header, columnValues);

      return {
        ...column,
        semanticType: detected.semanticType,
        confidence: detected.confidence,
      };
    });

    // Audita todas as células com os tipos semânticos consolidados
    const issues = auditTableColumns(classifiedColumns, table.rows);

    return {
      ...table,
      columns: classifiedColumns,
      issues,
    };
  }

  /**
   * Reaudita todas as células da tabela preservando os tipos semânticos atuais das colunas.
   */
  public reauditTable(table: IExtractedTable): IExtractedTable {
    // Executa novamente a validação célula a célula após edição ou reclassificação manual
    const issues = auditTableColumns(table.columns, table.rows);
    return {
      ...table,
      issues,
    };
  }
}
