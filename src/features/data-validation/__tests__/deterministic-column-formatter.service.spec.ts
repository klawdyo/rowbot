import { describe, expect, it } from 'vitest';
import type { IExtractedTable } from '../../pdf-extraction/domain/extracted-table.interface';
import {
  applyDeterministicFormatToColumn,
  formatBrazilianPersonName,
  formatCellDeterministically,
  formatCellForDisplay,
  getColumnFormatOptions,
  matchDeterministicLocalTool,
  redactTextValue,
} from '../domain/deterministic-column-formatter.service';

describe('deterministic-column-formatter.service (Immutable Internal Value + Display Projection)', () => {
  it('capitalizes Brazilian names keeping prepositions lowercase except when first word', () => {
    expect(formatBrazilianPersonName('MARIA DA SILVA E SOUZA DOS SANTOS')).toBe(
      'Maria da Silva e Souza dos Santos',
    );
    expect(formatBrazilianPersonName('  de lucas   do nascimento  ')).toBe(
      'De Lucas do Nascimento',
    );
  });

  it('formats CPF, Email and Phone deterministically using validation-br Value Objects (mask, raw, redact)', () => {
    expect(formatCellDeterministically('cpf', 'mask', '52998224725').formatted).toBe(
      '529.982.247-25',
    );
    expect(formatCellDeterministically('cpf', 'raw', '529.982.247-25').formatted).toBe(
      '52998224725',
    );
    expect(formatCellDeterministically('cpf', 'redact', '52998224725').formatted).toBe(
      '***.982.247-**',
    );

    expect(formatCellDeterministically('email', 'normalize', 'ANA.SILVA@IFRN.EDU.BR').formatted).toBe(
      'ana.silva@ifrn.edu.br',
    );
    expect(formatCellDeterministically('email', 'redact', 'ana.silva@ifrn.edu.br').formatted).toContain(
      '***',
    );

    expect(formatCellDeterministically('phone', 'raw', '(84) 99812-4410').formatted).toBe(
      '84998124410',
    );
    expect(formatCellDeterministically('phone', 'redact', '(84) 99812-4410').formatted).toContain(
      '****',
    );
  });

  it('keeps internal cell values immutable when switching between redact, mask, raw and original without breaking validation', () => {
    // Monta tabela com 1 CPF válido e 1 CPF inválido para garantir que redact() nunca corrompa o dado interno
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

    // Comandos de formatação e restauração devem ser resolvidos 100% localmente
    expect(matchDeterministicLocalTool('Formatar os CPFs com pontos e traço', table)?.mode).toBe(
      'mask',
    );
    expect(matchDeterministicLocalTool('Voltar CPFs ao original', table)?.mode).toBe('original');
    expect(matchDeterministicLocalTool('Padronizar nomes próprios', table)?.mode).toBe(
      'title-case-ptbr',
    );
    expect(matchDeterministicLocalTool('Corrigir e-mails inválidos com @@', table)).toBeNull();

    // Aplica redact() (LGPD) -> o valor interno DEVE permanecer '52998224725' e apenas o CPF realmente inválido continua como erro
    const redactRes = applyDeterministicFormatToColumn(table, 'c-cpf', 'redact');
    expect(redactRes.formattedRows).toBe(1);
    expect(redactRes.skippedInvalidRows).toBe(1);
    expect(table.rows[0].cells['c-cpf']).toBe('52998224725');
    expect(table.columns[1].displayFormat).toBe('redact');
    expect(formatCellForDisplay('cpf', table.columns[1].displayFormat, table.rows[0].cells['c-cpf'])).toBe(
      '***.982.247-**',
    );
    // Garante que r1 (CPF válido) NÃO virou erro de validação após aplicar redact()
    expect(table.issues.filter((issue) => issue.columnId === 'c-cpf')).toHaveLength(1);
    expect(table.issues.find((issue) => issue.columnId === 'c-cpf')?.rowId).toBe('r2');

    // Alterna de volta para mask() e depois original — 100% reversível sem perda de dados
    applyDeterministicFormatToColumn(table, 'c-cpf', 'mask');
    expect(formatCellForDisplay('cpf', table.columns[1].displayFormat, table.rows[0].cells['c-cpf'])).toBe(
      '529.982.247-25',
    );
    applyDeterministicFormatToColumn(table, 'c-cpf', 'original');
    expect(formatCellForDisplay('cpf', table.columns[1].displayFormat, table.rows[0].cells['c-cpf'])).toBe(
      '52998224725',
    );
  });

  it('supports title-case-ptbr and redact (LGPD) options for generic text columns as well as legacy name columns', () => {
    // Ofuscação genérica de texto preserva a inicial de cada palavra e mascara o restante
    expect(redactTextValue('Maria da Silva')).toBe('M**** d* S****');
    expect(redactTextValue('Feminino')).toBe('F*******');
    expect(redactTextValue('   ')).toBe('');

    // Coluna generic (Texto) deve oferecer Original, Iniciais maiúsculas e Ofuscado (LGPD)
    const textOptions = getColumnFormatOptions('generic').map((o) => o.mode);
    expect(textOptions).toEqual(['original', 'title-case-ptbr', 'redact']);

    expect(formatCellDeterministically('generic', 'title-case-ptbr', 'JOAO DA SILVA').formatted).toBe(
      'Joao da Silva',
    );
    expect(formatCellDeterministically('generic', 'redact', 'Alexsandra Pereira').formatted).toBe(
      'A********* P******',
    );
    expect(formatCellDeterministically('name', 'redact', 'Leticia Melo').formatted).toBe(
      'L****** M***',
    );
  });
});
