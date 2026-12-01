import { describe, expect, it } from 'vitest';
import type { IExtractedTable } from '../../pdf-extraction/domain/extracted-table.interface';
import {
  applyDeterministicFormatToColumn,
  formatBrazilianPersonName,
  formatCellDeterministically,
  matchDeterministicLocalTool,
} from '../domain/deterministic-column-formatter.service';

describe('deterministic-column-formatter.service (validation-br VOs + PT-BR names)', () => {
  it('capitalizes Brazilian names keeping prepositions lowercase except when first word', () => {
    // Valida regra PT-BR para de, da, do, das, dos, e
    expect(formatBrazilianPersonName('MARIA DA SILVA E SOUZA DOS SANTOS')).toBe(
      'Maria da Silva e Souza dos Santos',
    );
    expect(formatBrazilianPersonName('  de lucas   do nascimento  ')).toBe(
      'De Lucas do Nascimento',
    );
  });

  it('formats CPF, Email and Phone deterministically using validation-br Value Objects (mask, raw, redact)', () => {
    // Testa os 3 modos do Value-Object CPF
    expect(formatCellDeterministically('cpf', 'mask', '52998224725').formatted).toBe(
      '529.982.247-25',
    );
    expect(formatCellDeterministically('cpf', 'raw', '529.982.247-25').formatted).toBe(
      '52998224725',
    );
    expect(formatCellDeterministically('cpf', 'redact', '52998224725').formatted).toBe(
      '***.982.247-**',
    );

    // Testa normalização e ofuscação do Value-Object Email
    expect(formatCellDeterministically('email', 'normalize', 'ANA.SILVA@IFRN.EDU.BR').formatted).toBe(
      'ana.silva@ifrn.edu.br',
    );
    expect(formatCellDeterministically('email', 'redact', 'ana.silva@ifrn.edu.br').formatted).toContain(
      '***',
    );

    // Testa máscara, dígitos puros e ofuscação do Value-Object Phone
    expect(formatCellDeterministically('phone', 'raw', '(84) 99812-4410').formatted).toBe(
      '84998124410',
    );
    expect(formatCellDeterministically('phone', 'redact', '(84) 99812-4410').formatted).toContain(
      '****',
    );
  });

  it('matches deterministic chat commands locally while escalating corrupted-data fixes to cloud consent', () => {
    // Monta tabela de exemplo com colunas semânticas
    const table: IExtractedTable = {
      id: 't1',
      name: 'Tabela 1',
      pageRange: { start: 1, end: 1 },
      columns: [
        { id: 'c-name', header: 'Nome', semanticType: 'name', confidence: 0.9 },
        { id: 'c-cpf', header: 'CPF', semanticType: 'cpf', confidence: 1 },
        { id: 'c-email', header: 'E-mail', semanticType: 'email', confidence: 1 },
      ],
      rows: [
        {
          id: 'r1',
          sourcePage: 1,
          cells: {
            'c-name': 'JOAO DA COSTA',
            'c-cpf': '52998224725',
            'c-email': 'JOAO@IFRN.EDU.BR',
          },
        },
        {
          id: 'r2',
          sourcePage: 1,
          cells: {
            'c-name': 'MARIA DE SOUZA',
            'c-cpf': '12345678900',
            'c-email': 'maria@@invalido',
          },
        },
      ],
      issues: [],
    };

    // Comandos de formatação devem ser resolvidos 100% localmente
    expect(matchDeterministicLocalTool('Formatar os CPFs com pontos e traço', table)?.mode).toBe(
      'mask',
    );
    expect(matchDeterministicLocalTool('Padronizar nomes próprios', table)?.mode).toBe(
      'title-case-ptbr',
    );
    // Pedidos para corrigir erros corrompidos retornam null para exigir consentimento de nuvem
    expect(matchDeterministicLocalTool('Corrigir e-mails inválidos com @@', table)).toBeNull();

    // Executa formatação local em lote e garante que o CPF inválido não foi corrompido
    const res = applyDeterministicFormatToColumn(table, 'c-cpf', 'mask');
    expect(res.updatedRows).toBe(1);
    expect(res.skippedInvalidRows).toBe(1);
    expect(table.rows[0].cells['c-cpf']).toBe('529.982.247-25');
    expect(table.rows[1].cells['c-cpf']).toBe('12345678900');
  });
});
