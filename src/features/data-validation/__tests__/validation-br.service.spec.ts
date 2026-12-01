import { describe, expect, it } from 'vitest';
import {
  auditTableColumns,
  classifyColumnSemanticType,
  validateCellValue,
} from '../domain/validation-br.service';
import type {
  ITableColumn,
  ITableRow,
} from '../../pdf-extraction/domain/extracted-table.interface';

describe('validation-br.service', () => {
  it('identifies CPF, Email and Phone columns even when some rows contain invalid entries', () => {
    // Prepara amostras contendo registros válidos e inconsistentes para testar a classificação
    const cpfClassification = classifyColumnSemanticType('CPF', [
      '52998224725',
      '111.444.777-35',
      '123.456.789-00',
    ]);
    const emailClassification = classifyColumnSemanticType('E-mail', [
      'ana.silva@ifrn.edu.br',
      'bruno@empresa.com.br',
      'carlos@@invalido',
    ]);
    const phoneClassification = classifyColumnSemanticType('Telefone', [
      '(84) 99912-3456',
      '(11) 98765-4321',
      '84999',
    ]);

    // Garante que todas as três colunas semânticas foram corretamente reconhecidas
    expect(cpfClassification.semanticType).toBe('cpf');
    expect(emailClassification.semanticType).toBe('email');
    expect(phoneClassification.semanticType).toBe('phone');
  });

  it('flags mismatched cells inside classified columns and clears them when valid', () => {
    // Define colunas já classificadas e duas linhas com inconsistências propositais
    const columns: ITableColumn[] = [
      { id: 'name', header: 'Nome', semanticType: 'generic', confidence: 0 },
      { id: 'cpf', header: 'CPF', semanticType: 'cpf', confidence: 0.95 },
      { id: 'email', header: 'E-mail', semanticType: 'email', confidence: 0.95 },
      { id: 'phone', header: 'Telefone', semanticType: 'phone', confidence: 0.95 },
    ];
    const rows: ITableRow[] = [
      {
        id: 'row-1',
        sourcePage: 1,
        cells: {
          name: 'Ana Beatriz Costa',
          cpf: '529.982.247-25',
          email: 'ana.costa@instituicao.org.br',
          phone: '(84) 99811-2233',
        },
      },
      {
        id: 'row-2',
        sourcePage: 2,
        cells: {
          name: 'Marcos Vinícius Lima',
          cpf: '123.456.789-00',
          email: 'marcos.lima@dominio_invalido',
          phone: '(84) 912',
        },
      },
    ];

    // Executa a auditoria completa e valida o total e os códigos de erro
    const issues = auditTableColumns(columns, rows);
    expect(issues).toHaveLength(3);
    expect(issues.map((item) => item.code)).toEqual([
      'INVALID_CPF',
      'INVALID_EMAIL',
      'INVALID_PHONE',
    ]);

    // Verifica que um valor válido de CPF não gera inconsistência
    expect(validateCellValue('row-1', 'cpf', 'cpf', '529.982.247-25')).toBeNull();
  });
});
