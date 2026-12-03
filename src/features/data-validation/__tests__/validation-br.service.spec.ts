import { describe, expect, it } from 'vitest';
import { ValidateTableColumnsUseCase } from '../application/validate-table-columns.use-case';
import {
  auditTableColumns,
  classifyColumnSemanticType,
  validateCellValue,
} from '../domain/validation-br.service';
import type {
  IExtractedTable,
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

  it('classifies headerless columns, handles leading-zero CPFs, +55 phones and empty tables', () => {
    // Colunas sem cabeçalho explícito ("Coluna 1", "Coluna 2")
    expect(
      classifyColumnSemanticType('Coluna 1', ['01234567890', '52998224725', '11144477735']).semanticType,
    ).toBe('cpf');
    expect(
      classifyColumnSemanticType('Coluna 2', ['+55 (84) 99912-3456', '+55 11 98765-4321']).semanticType,
    ).toBe('phone');
    expect(classifyColumnSemanticType('Coluna 3', ['', '   ', '']).semanticType).toBe('generic');

    // Telefone com DDI +55 deve ser aceito na validação
    expect(validateCellValue('r1', 'c1', 'phone', '+55 (84) 99912-3456')).toBeNull();
  });

  it('prefers Phone when almost the whole column is valid phones even if some collide with CPF mod-11 (D06)', () => {
    // 4 telefones válidos de 11 dígitos onde 2 coincidem com DV de CPF (84991234573, 11987654374)
    // e 2 não são CPFs válidos (84999123456, 84988776655) -> 100% telefone vs 50% CPF
    const result = classifyColumnSemanticType('Coluna 1', [
      '84999123456',
      '84988776655',
      '84991234573',
      '11987654374',
    ]);
    expect(result.semanticType).toBe('phone');
  });

  it('runs ValidateTableColumnsUseCase on extracted and edited tables', () => {
    const useCase = new ValidateTableColumnsUseCase();
    const emptyTable: IExtractedTable = {
      id: 't-empty',
      name: 'Vazia',
      pageRange: { start: 1, end: 1 },
      columns: [{ id: 'c1', header: 'Coluna 1', semanticType: 'generic', confidence: 0 }],
      rows: [],
      issues: [],
    };
    const auditedEmpty = useCase.classifyAndAuditTable(emptyTable);
    expect(auditedEmpty.issues).toEqual([]);
    expect(auditedEmpty.columns[0].semanticType).toBe('generic');

    const table: IExtractedTable = {
      id: 't-1',
      name: 'Contatos',
      pageRange: { start: 1, end: 1 },
      columns: [{ id: 'c1', header: 'Coluna 1', semanticType: 'generic', confidence: 0 }],
      rows: [
        { id: 'r1', sourcePage: 1, cells: { c1: '52998224725' } },
        { id: 'r2', sourcePage: 1, cells: { c1: '12345678900' } },
      ],
      issues: [],
    };
    const classified = useCase.classifyAndAuditTable(table);
    expect(classified.columns[0].semanticType).toBe('cpf');
    expect(classified.issues).toHaveLength(1);

    // Simula edição inline corrigindo a célula inválida e reauditando
    classified.rows[1].cells.c1 = '11144477735';
    const reaudited = useCase.reauditTable(classified);
    expect(reaudited.issues).toHaveLength(0);
  });

  it('detects PT-BR numeric columns (e.g. Freq. %), normalizes internal dot and displays comma', () => {
    const freqClassification = classifyColumnSemanticType('Freq. (%)', [
      '96,46',
      '86,76',
      '93,13',
      '79,03',
    ]);
    expect(freqClassification.semanticType).toBe('numeric');

    // Matrículas longas não devem ser confundidas com números decimais
    const matriculaClassification = classifyColumnSemanticType('Matrícula', [
      '20231053050004',
      '20231053050012',
    ]);
    expect(matriculaClassification.semanticType).toBe('generic');

    expect(validateCellValue('r1', 'c1', 'numeric', '96.46')).toBeNull();
    expect(validateCellValue('r1', 'c1', 'numeric', 'abc')?.code).toBe('INVALID_NUMBER');
  });
});
