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
 * Formata uma célula individual de forma 100% determinística usando os Value-Objects do validation-br ou regra PT-BR.
 */
export function formatCellDeterministically(
  columnType: SemanticColumnType,
  mode: ColumnFormatMode,
  rawValue: string,
): { formatted: string; changed: boolean; valid: boolean } {
  // Normaliza extremidades preservando vazio sem lançar exceção
  const trimmed = rawValue.trim();
  if (!trimmed) {
    return { formatted: rawValue, changed: false, valid: false };
  }

  // Executa formatação determinística para nomes próprios em PT-BR
  if (columnType === 'name' && mode === 'title-case-ptbr') {
    const formatted = formatBrazilianPersonName(trimmed);
    return { formatted, changed: formatted !== rawValue, valid: true };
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

  // Usa o Value-Object Phone de validation-br/phone para mask(), mask com DDI, value (só dígitos) e redact()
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

  // Para colunas genéricas, apenas normaliza espaços extras se solicitado
  if (mode === 'normalize') {
    const formatted = trimmed.replace(/\s+/g, ' ');
    return { formatted, changed: formatted !== rawValue, valid: true };
  }

  return { formatted: rawValue, changed: false, valid: true };
}

/**
 * Lista os modos determinísticos de exibição/formatação disponíveis para um tipo semântico de coluna.
 */
export function getColumnFormatOptions(columnType: SemanticColumnType): IColumnFormatOption[] {
  // Retorna as opções nativas suportadas pelo Value-Object de cada tipo semântico
  switch (columnType) {
    case 'cpf':
      return [
        { mode: 'mask', label: 'Com pontos e traço', example: '000.000.000-00' },
        { mode: 'raw', label: 'Apenas números', example: '00000000000' },
        { mode: 'redact', label: 'Ofuscado (LGPD)', example: '***.782.710-**' },
      ];
    case 'phone':
      return [
        { mode: 'mask', label: 'Nacional formatado', example: '(84) 99999-8888' },
        { mode: 'mask-country', label: 'Com DDI (+55)', example: '+55 (84) 99999-8888' },
        { mode: 'raw', label: 'Apenas números', example: '84999998888' },
        { mode: 'redact', label: 'Ofuscado (LGPD)', example: '+55 84 9****-**56' },
      ];
    case 'email':
      return [
        { mode: 'normalize', label: 'Minúsculas limpas', example: 'nome@dominio.br' },
        { mode: 'redact', label: 'Ofuscado (LGPD)', example: 'no***e@dominio.br' },
      ];
    case 'name':
      return [
        { mode: 'title-case-ptbr', label: 'Iniciais maiúsculas (PT-BR)', example: 'Maria da Silva' },
      ];
    default:
      return [];
  }
}

/**
 * Aplica uma formatação determinística local sobre todas as células válidas de uma coluna e reaudita a tabela.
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

  let updatedRows = 0;
  let skippedInvalidRows = 0;

  // Percorre todas as linhas aplicando o Value-Object determinístico apenas sobre valores válidos
  for (const row of table.rows) {
    const current = row.cells[columnId] ?? '';
    const outcome = formatCellDeterministically(column.semanticType, mode, current);
    if (!outcome.valid) {
      if (current.trim().length > 0) {
        skippedInvalidRows += 1;
      }
      continue;
    }

    if (outcome.changed) {
      row.cells[columnId] = outcome.formatted;
      updatedRows += 1;
    }
  }

  // Recalcula inconsistências após a transformação local
  table.issues = auditTableColumns(table.columns, table.rows);

  return {
    columnId: column.id,
    columnHeader: column.header,
    mode,
    updatedRows,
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
  // Sem tabela aberta não há coluna alvo para ferramenta local
  if (!table) {
    return null;
  }

  // Normaliza o texto do pedido para análise de intenção determinística
  const normalized = prompt
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  // Se o usuário pediu explicitamente para corrigir erros/inconsistências quebradas, exige revisão/nuvem
  const asksToFixCorruptedValues =
    /(corrig|consert|arrum|resolver erro|inconsist|invalid|@@|\.\.)/.test(normalized);
  if (asksToFixCorruptedValues) {
    return null;
  }

  // Detecta comando determinístico para colunas de CPF
  if (normalized.includes('cpf') && table.columns.some((col) => col.semanticType === 'cpf')) {
    if (/(ofusc|redact|ocult|lgpd|mascarar privac|escond)/.test(normalized)) {
      return {
        toolName: 'format_cpf_column(mode="redact")',
        targetType: 'cpf',
        mode: 'redact',
        description: 'Ofusca CPFs válidos no padrão LGPD (***.000.000-**) 100% localmente.',
      };
    }
    if (/(so numero|apenas numero|sem ponto|somente digito|puro|unmask|limpar mascara)/.test(normalized)) {
      return {
        toolName: 'format_cpf_column(mode="raw")',
        targetType: 'cpf',
        mode: 'raw',
        description: 'Remove pontuação deixando CPFs válidos apenas com 11 dígitos 100% localmente.',
      };
    }
    if (/(format|padron|ponto|traco|mascara)/.test(normalized)) {
      return {
        toolName: 'format_cpf_column(mode="mask")',
        targetType: 'cpf',
        mode: 'mask',
        description: 'Aplica máscara 000.000.000-00 nos CPFs válidos 100% localmente.',
      };
    }
  }

  // Detecta comando determinístico para colunas de Telefone
  if (/(telefone|celular|fone|whats)/.test(normalized) && table.columns.some((col) => col.semanticType === 'phone')) {
    if (/(ofusc|redact|ocult|lgpd)/.test(normalized)) {
      return {
        toolName: 'format_phone_column(mode="redact")',
        targetType: 'phone',
        mode: 'redact',
        description: 'Ofusca telefones válidos no padrão LGPD 100% localmente.',
      };
    }
    if (/(so numero|apenas numero|somente digito|puro|sem mascara)/.test(normalized)) {
      return {
        toolName: 'format_phone_column(mode="raw")',
        targetType: 'phone',
        mode: 'raw',
        description: 'Mantém telefones válidos apenas com dígitos 100% localmente.',
      };
    }
    if (/(ddi|\+55|internacional)/.test(normalized)) {
      return {
        toolName: 'format_phone_column(mode="mask-country")',
        targetType: 'phone',
        mode: 'mask-country',
        description: 'Padroniza telefones válidos com DDI +55 100% localmente.',
      };
    }
    if (/(format|padron|mascara)/.test(normalized)) {
      return {
        toolName: 'format_phone_column(mode="mask")',
        targetType: 'phone',
        mode: 'mask',
        description: 'Padroniza telefones válidos no formato nacional (DDD) 9XXXX-XXXX localmente.',
      };
    }
  }

  // Detecta comando determinístico para colunas de E-mail
  if (/(email|e-mail)/.test(normalized) && table.columns.some((col) => col.semanticType === 'email')) {
    if (/(ofusc|redact|ocult|lgpd)/.test(normalized)) {
      return {
        toolName: 'format_email_column(mode="redact")',
        targetType: 'email',
        mode: 'redact',
        description: 'Ofusca a parte local de e-mails válidos no padrão LGPD localmente.',
      };
    }
    if (/(minuscul|padron|normaliz|format|limp)/.test(normalized)) {
      return {
        toolName: 'format_email_column(mode="normalize")',
        targetType: 'email',
        mode: 'normalize',
        description: 'Normaliza e-mails válidos para letras minúsculas 100% localmente.',
      };
    }
  }

  // Detecta comando determinístico para colunas de Nome próprio PT-BR
  if (/(nome|capitaliz|iniciais|maiuscul)/.test(normalized) && table.columns.some((col) => col.semanticType === 'name')) {
    return {
      toolName: 'format_name_column(mode="title-case-ptbr")',
      targetType: 'name',
      mode: 'title-case-ptbr',
      description: 'Padroniza nomes com iniciais maiúsculas ignorando preposições (de, da, do, das, dos, e...) localmente.',
    };
  }

  // Retorna nulo quando a instrução não é determinística e precisa consultar o modelo (com consentimento)
  return null;
}
