import { CPF } from 'validation-br/cpf';
import { Email } from 'validation-br/email';
import { Phone } from 'validation-br/phone';
import type { IExtractedTable } from '../../pdf-extraction/domain/extracted-table.interface';
import type { SemanticColumnType } from './cell-validation-issue.interface';
import type {
  ColumnFormatMode,
  IColumnFormatExecutionResult,
  IColumnFormatOption,
  IDeterministicLocalToolPlan,
} from './column-format-mode.interface';
import { DateBr, DateTimeBr, type DateFormatMode } from './date-br.value-object';
import { NumericBr, type NumericFormatMode } from './numeric-br.value-object';
import { auditTableColumns } from './validation-br.service';

// Partículas e preposições brasileiras preservadas em minúsculas na capitalização de nomes próprios
const PTBR_LOWERCASE_PARTICLES = new Set([
  'de',
  'da',
  'do',
  'das',
  'dos',
  'e',
  'o',
  'a',
  'os',
  'as',
  'em',
  'para',
  'por',
  'com',
  'di',
  'du',
  'del',
  'della',
]);

/**
 * Padroniza um nome próprio em português deixando iniciais em maiúsculas e mantendo preposições em minúsculas.
 */
export function formatBrazilianPersonName(rawValue: string): string {
  // Remove espaços duplicados e normaliza tudo para minúsculas antes de capitalizar
  const normalized = rawValue.trim().replace(/\s+/g, ' ').toLowerCase();
  if (!normalized) {
    return '';
  }

  // Capitaliza cada palavra exceto partículas/preposições que não estejam na primeira posição
  return normalized
    .split(' ')
    .map((word, index) => {
      if (index > 0 && PTBR_LOWERCASE_PARTICLES.has(word)) {
        return word;
      }
      return word.charAt(0).toUpperCase() + word.slice(1);
    })
    .join(' ');
}

/**
 * Ofusca um texto genérico no padrão LGPD preservando apenas a primeira letra de cada palavra e mascarando o restante com asteriscos.
 */
export function redactTextValue(rawValue: string): string {
  // Remove espaços excedentes e retorna vazio se não houver conteúdo visível
  const normalized = rawValue.trim().replace(/\s+/g, ' ');
  if (!normalized) {
    return '';
  }

  // Preserva o primeiro caractere de cada palavra e substitui os demais por '*'
  return normalized
    .split(' ')
    .map((word) => {
      if (word.length <= 1) {
        return '*';
      }
      return `${word.charAt(0)}${'*'.repeat(word.length - 1)}`;
    })
    .join(' ');
}

/**
 * Formata uma célula individual de forma 100% determinística usando os Value-Objects do validation-br ou regra PT-BR.
 */
export function formatCellDeterministically(
  columnType: SemanticColumnType,
  mode: ColumnFormatMode,
  rawValue: string,
): { formatted: string; changed: boolean; valid: boolean } {
  // Modo original devolve o valor interno exatamente como armazenado
  if (mode === 'original') {
    return { formatted: rawValue, changed: false, valid: rawValue.trim().length > 0 };
  }

  // Normaliza extremidades preservando vazio sem lançar exceção
  const trimmed = rawValue.trim();
  if (!trimmed) {
    return { formatted: rawValue, changed: false, valid: false };
  }

  // Executa formatação determinística para colunas de texto (generic e legado name)
  if (columnType === 'generic' || columnType === 'name') {
    if (mode === 'title-case-ptbr') {
      const formatted = formatBrazilianPersonName(trimmed);
      return { formatted, changed: formatted !== rawValue, valid: true };
    }
    if (mode === 'redact') {
      const formatted = redactTextValue(trimmed);
      return { formatted, changed: formatted !== rawValue, valid: true };
    }
  }

  // Usa o Value-Object CPF de validation-br/cpf para mask(), value (só dígitos) e redact() (LGPD)
  if (columnType === 'cpf') {
    try {
      const cpfObject = new CPF(trimmed);
      const formatted =
        mode === 'mask'
          ? cpfObject.mask()
          : mode === 'raw'
            ? cpfObject.value
            : mode === 'redact'
              ? cpfObject.redact()
              : cpfObject.mask();
      return { formatted, changed: formatted !== rawValue, valid: true };
    } catch {
      // Mantém o valor original intacto quando o CPF é inválido para não mascarar erro de validação
      return { formatted: rawValue, changed: false, valid: false };
    }
  }

  // Usa o Value-Object Email de validation-br/email para normalização (minúsculas) e redact()
  if (columnType === 'email') {
    try {
      const emailObject = new Email(trimmed);
      const formatted = mode === 'redact' ? emailObject.redact() : emailObject.value;
      return { formatted, changed: formatted !== rawValue, valid: true };
    } catch {
      // Preserva e-mail corrompido intacto para revisão manual ou correção autorizada
      return { formatted: rawValue, changed: false, valid: false };
    }
  }

  // Usa o Value-Object Phone de validation-br/phone para mask(), mask com DDI, dígitos nacionais e redact()
  if (columnType === 'phone') {
    try {
      const phoneObject = new Phone(trimmed);
      const formatted =
        mode === 'mask'
          ? phoneObject.mask({ withCountry: false })
          : mode === 'mask-country'
            ? phoneObject.mask({ withCountry: true })
            : mode === 'raw'
              ? `${phoneObject.ddd}${phoneObject.phone}`
              : mode === 'redact'
                ? phoneObject.redact()
                : phoneObject.mask({ withCountry: false });
      return { formatted, changed: formatted !== rawValue, valid: true };
    } catch {
      // Preserva telefone inválido intacto para revisão
      return { formatted: rawValue, changed: false, valid: false };
    }
  }

  // Usa o Value-Object NumericBr para projetar números no padrão PT-BR ou ISO
  if (columnType === 'numeric') {
    try {
      const numericObject = new NumericBr(trimmed);
      const numericMode: NumericFormatMode =
        mode === 'numeric-ptbr-2' ||
        mode === 'numeric-percent-br' ||
        mode === 'numeric-integer' ||
        mode === 'numeric-iso'
          ? mode
          : 'numeric-ptbr';
      const formatted = numericObject.format(numericMode);
      return { formatted, changed: formatted !== rawValue, valid: true };
    } catch {
      return { formatted: rawValue, changed: false, valid: false };
    }
  }

  // Usa o Value-Object DateBr (klawdyo/date-br + fallback inglês/ISO) para datas
  if (columnType === 'date') {
    try {
      const dateObject = new DateBr(trimmed);
      const dateMode: DateFormatMode =
        mode === 'date-full-br' || mode === 'date-iso' ? mode : 'date-numeric-br';
      const formatted = dateObject.format(dateMode);
      return { formatted, changed: formatted !== rawValue, valid: true };
    } catch {
      return { formatted: rawValue, changed: false, valid: false };
    }
  }

  // Usa o Value-Object DateTimeBr para datas com hora (completa, sem hora, só hora ou ISO)
  if (columnType === 'datetime') {
    try {
      const dateTimeObject = new DateTimeBr(trimmed);
      const dtMode: DateFormatMode =
        mode === 'datetime-full-br' ||
        mode === 'date-only-br' ||
        mode === 'time-only' ||
        mode === 'datetime-iso'
          ? mode
          : 'datetime-br';
      const formatted = dateTimeObject.format(dtMode);
      return { formatted, changed: formatted !== rawValue, valid: true };
    } catch {
      return { formatted: rawValue, changed: false, valid: false };
    }
  }

  // Para colunas genéricas, apenas normaliza espaços extras se solicitado
  if (mode === 'normalize') {
    const formatted = trimmed.replace(/\s+/g, ' ');
    return { formatted, changed: formatted !== rawValue, valid: true };
  }

  return { formatted: rawValue, changed: false, valid: true };
}

/**
 * Projeta o valor interno imutável de uma célula para exibição ou exportação conforme o displayFormat ativo da coluna.
 */
export function formatCellForDisplay(
  columnType: SemanticColumnType,
  displayFormat: ColumnFormatMode | undefined,
  rawInternalValue: string,
): string {
  // Para colunas numéricas, data e data/hora em modo original, projeta pelo Value-Object padrão PT-BR
  if (!displayFormat || displayFormat === 'original') {
    if (columnType === 'numeric') {
      return formatCellDeterministically('numeric', 'numeric-ptbr', rawInternalValue).formatted;
    }
    if (columnType === 'date') {
      return formatCellDeterministically('date', 'date-numeric-br', rawInternalValue).formatted;
    }
    if (columnType === 'datetime') {
      return formatCellDeterministically('datetime', 'datetime-br', rawInternalValue).formatted;
    }
    return rawInternalValue;
  }

  // Aplica a projeção não-destrutiva do Value-Object preservando o valor original caso seja inválido
  return formatCellDeterministically(columnType, displayFormat, rawInternalValue).formatted;
}

/**
 * Lista os modos determinísticos de exibição/formatação disponíveis para um tipo semântico de coluna.
 */
export function getColumnFormatOptions(columnType: SemanticColumnType): IColumnFormatOption[] {
  // Inclui sempre 'Original' como opção reversível junto aos modos nativos do Value-Object
  switch (columnType) {
    case 'cpf':
      return [
        { mode: 'original', label: 'Original', example: 'Valor extraído' },
        { mode: 'mask', label: 'Com pontos e traço', example: '000.000.000-00' },
        { mode: 'raw', label: 'Apenas números', example: '00000000000' },
        { mode: 'redact', label: 'Ofuscado (LGPD)', example: '***.782.710-**' },
      ];
    case 'phone':
      return [
        { mode: 'original', label: 'Original', example: 'Valor extraído' },
        { mode: 'mask', label: 'Nacional formatado', example: '(84) 99999-8888' },
        { mode: 'mask-country', label: 'Com DDI (+55)', example: '+55 (84) 99999-8888' },
        { mode: 'raw', label: 'Apenas números', example: '84999998888' },
        { mode: 'redact', label: 'Ofuscado (LGPD)', example: '+55 84 9****-**56' },
      ];
    case 'email':
      return [
        { mode: 'original', label: 'Original', example: 'Valor extraído' },
        { mode: 'normalize', label: 'Minúsculas limpas', example: 'nome@dominio.br' },
        { mode: 'redact', label: 'Ofuscado (LGPD)', example: 'no***e@dominio.br' },
      ];
    case 'generic':
    case 'name':
      return [
        { mode: 'original', label: 'Original', example: 'Valor extraído' },
        { mode: 'title-case-ptbr', label: 'Iniciais maiúsculas', example: 'Maria da Silva' },
        { mode: 'redact', label: 'Ofuscado (LGPD)', example: 'M**** d* S****' },
      ];
    case 'numeric':
      return [
        { mode: 'original', label: 'Padrão PT-BR', example: '96,46' },
        { mode: 'numeric-ptbr-2', label: '2 casas decimais', example: '96,46' },
        { mode: 'numeric-percent-br', label: 'Percentual (%)', example: '96,46%' },
        { mode: 'numeric-integer', label: 'Inteiro arredondado', example: '96' },
        { mode: 'numeric-iso', label: 'Ponto decimal (ISO)', example: '96.46' },
      ];
    case 'date':
      return [
        { mode: 'original', label: 'Numérica (PT-BR)', example: '03/12/2026' },
        { mode: 'date-full-br', label: 'Data por extenso', example: '3 de dezembro de 2026' },
        { mode: 'date-iso', label: 'ISO (YYYY-MM-DD)', example: '2026-12-03' },
      ];
    case 'datetime':
      return [
        { mode: 'original', label: 'Data e hora (PT-BR)', example: '03/12/2026 14:30' },
        { mode: 'datetime-full-br', label: 'Completa por extenso', example: '3 de dezembro de 2026, 14:30' },
        { mode: 'date-only-br', label: 'Somente data (sem hora)', example: '03/12/2026' },
        { mode: 'time-only', label: 'Somente hora', example: '14:30' },
        { mode: 'datetime-iso', label: 'ISO (YYYY-MM-DDTHH:mm)', example: '2026-12-03T14:30:00' },
      ];
    default:
      return [];
  }
}

/**
 * Define o modo de exibição determinístico de uma coluna mantendo 100% dos valores internos imutáveis e auditáveis.
 */
export function applyDeterministicFormatToColumn(
  table: IExtractedTable,
  columnId: string,
  mode: ColumnFormatMode,
): IColumnFormatExecutionResult {
  // Localiza a coluna alvo dentro da tabela
  const column = table.columns.find((col) => col.id === columnId);
  if (!column) {
    throw new Error(`Coluna não encontrada: ${columnId}`);
  }

  // Atualiza exclusivamente o modo de exibição/projeção da coluna (NUNCA sobrescreve row.cells)
  column.displayFormat = mode;

  let formattedRows = 0;
  let skippedInvalidRows = 0;

  // Simula a projeção sobre cada valor interno imutável apenas para reportar estatísticas precisas
  for (const row of table.rows) {
    const internalValue = row.cells[columnId] ?? '';
    if (!internalValue.trim()) {
      continue;
    }

    const outcome = formatCellDeterministically(column.semanticType, mode, internalValue);
    if (!outcome.valid) {
      skippedInvalidRows += 1;
    } else {
      formattedRows += 1;
    }
  }

  // Mantém a auditoria sempre baseada nos valores internos imutáveis da tabela
  table.issues = auditTableColumns(table.columns, table.rows);

  return {
    columnId: column.id,
    columnHeader: column.header,
    mode,
    formattedRows,
    skippedInvalidRows,
  };
}

/**
 * Identifica se um pedido do chat corresponde a uma ferramenta determinística local que dispensa envio de PII à nuvem.
 */
export function matchDeterministicLocalTool(
  prompt: string,
  table: IExtractedTable | null,
): IDeterministicLocalToolPlan | null {
  if (!table) {
    return null;
  }

  const normalized = prompt
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  const asksToFixCorruptedValues =
    /(corrig|consert|arrum|resolver erro|inconsist|invalid|@@|\.\.)/.test(normalized);
  if (asksToFixCorruptedValues) {
    return null;
  }

  // Detecta comando determinístico para colunas de CPF
  if (normalized.includes('cpf') && table.columns.some((col) => col.semanticType === 'cpf')) {
    if (/(original|desfazer|restaurar|reverter|sem formatacao)/.test(normalized)) {
      return {
        toolName: 'table.format_column(type="cpf", mode="original")',
        targetType: 'cpf',
        mode: 'original',
        description: 'Restaura a exibição original dos CPFs (valor interno preservado).',
      };
    }
    if (/(ofusc|redact|ocult|lgpd|mascarar privac|escond)/.test(normalized)) {
      return {
        toolName: 'table.format_column(type="cpf", mode="redact")',
        targetType: 'cpf',
        mode: 'redact',
        description: 'Exibe CPFs válidos ofuscados no padrão LGPD (***.000.000-**) preservando o valor interno.',
      };
    }
    if (/(so numero|apenas numero|sem ponto|somente digito|puro|unmask|limpar mascara)/.test(normalized)) {
      return {
        toolName: 'table.format_column(type="cpf", mode="raw")',
        targetType: 'cpf',
        mode: 'raw',
        description: 'Exibe CPFs válidos apenas com 11 dígitos preservando o valor interno.',
      };
    }
    if (/(format|padron|ponto|traco|mascara)/.test(normalized)) {
      return {
        toolName: 'table.format_column(type="cpf", mode="mask")',
        targetType: 'cpf',
        mode: 'mask',
        description: 'Exibe CPFs válidos com máscara 000.000.000-00 preservando o valor interno.',
      };
    }
  }

  // Detecta comando determinístico para colunas de Telefone
  if (/(telefone|celular|fone|whats)/.test(normalized) && table.columns.some((col) => col.semanticType === 'phone')) {
    if (/(original|desfazer|restaurar|reverter)/.test(normalized)) {
      return {
        toolName: 'table.format_column(type="phone", mode="original")',
        targetType: 'phone',
        mode: 'original',
        description: 'Restaura a exibição original dos telefones.',
      };
    }
    if (/(ofusc|redact|ocult|lgpd)/.test(normalized)) {
      return {
        toolName: 'table.format_column(type="phone", mode="redact")',
        targetType: 'phone',
        mode: 'redact',
        description: 'Exibe telefones válidos ofuscados no padrão LGPD preservando o valor interno.',
      };
    }
    if (/(so numero|apenas numero|somente digito|puro|sem mascara)/.test(normalized)) {
      return {
        toolName: 'table.format_column(type="phone", mode="raw")',
        targetType: 'phone',
        mode: 'raw',
        description: 'Exibe telefones válidos apenas com dígitos preservando o valor interno.',
      };
    }
    if (/(ddi|\+55|internacional)/.test(normalized)) {
      return {
        toolName: 'table.format_column(type="phone", mode="mask-country")',
        targetType: 'phone',
        mode: 'mask-country',
        description: 'Exibe telefones válidos com DDI +55 preservando o valor interno.',
      };
    }
    if (/(format|padron|mascara)/.test(normalized)) {
      return {
        toolName: 'table.format_column(type="phone", mode="mask")',
        targetType: 'phone',
        mode: 'mask',
        description: 'Exibe telefones válidos no formato nacional (DDD) 9XXXX-XXXX preservando o valor interno.',
      };
    }
  }

  // Detecta comando determinístico para colunas de E-mail
  if (/(email|e-mail)/.test(normalized) && table.columns.some((col) => col.semanticType === 'email')) {
    if (/(original|desfazer|restaurar|reverter)/.test(normalized)) {
      return {
        toolName: 'table.format_column(type="email", mode="original")',
        targetType: 'email',
        mode: 'original',
        description: 'Restaura a exibição original dos e-mails.',
      };
    }
    if (/(ofusc|redact|ocult|lgpd)/.test(normalized)) {
      return {
        toolName: 'table.format_column(type="email", mode="redact")',
        targetType: 'email',
        mode: 'redact',
        description: 'Exibe e-mails válidos ofuscados no padrão LGPD preservando o valor interno.',
      };
    }
    if (/(minuscul|padron|normaliz|format|limp)/.test(normalized)) {
      return {
        toolName: 'table.format_column(type="email", mode="normalize")',
        targetType: 'email',
        mode: 'normalize',
        description: 'Exibe e-mails válidos normalizados em minúsculas preservando o valor interno.',
      };
    }
  }

  // Detecta comando determinístico para colunas de Nome próprio PT-BR
  if (/(nome|capitaliz|iniciais|maiuscul)/.test(normalized) && table.columns.some((col) => col.semanticType === 'name')) {
    if (/(original|desfazer|restaurar|reverter)/.test(normalized)) {
      return {
        toolName: 'table.format_column(type="name", mode="original")',
        targetType: 'name',
        mode: 'original',
        description: 'Restaura a exibição original dos nomes.',
      };
    }
    return {
      toolName: 'table.format_column(type="name", mode="title-case-ptbr")',
      targetType: 'name',
      mode: 'title-case-ptbr',
      description: 'Exibe nomes padronizados com iniciais maiúsculas ignorando preposições PT-BR.',
    };
  }

  return null;
}
