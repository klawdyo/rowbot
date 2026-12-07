import { isCPF, isEmail, isPhone } from 'validation-br';
import type {
  ICellValidationIssue,
  SemanticColumnType,
} from './cell-validation-issue.interface';
import { DateBr, DateTimeBr } from './date-br.value-object';
import { NumericBr } from './numeric-br.value-object';
import type {
  ITableColumn,
  ITableRow,
} from '../../pdf-extraction/domain/extracted-table.interface';

/**
 * Normaliza telefones com DDI +55/55 para validação compatível com isPhone do validation-br.
 */
function normalizePhoneCandidate(rawValue: string): string {
  const trimmed = rawValue.trim();
  const digits = trimmed.replace(/\D/g, '');
  // Remove DDI 55 quando o número possui 12 ou 13 dígitos (55 + DDD + 8/9 dígitos)
  if (digits.startsWith('55') && (digits.length === 12 || digits.length === 13)) {
    return digits.slice(2);
  }
  return trimmed;
}

/**
 * Valida uma célula individual de acordo com o tipo semântico atribuído à coluna usando validation-br.
 */
export function validateCellValue(
  rowId: string,
  columnId: string,
  columnType: SemanticColumnType,
  rawValue: string,
): ICellValidationIssue | null {
  // Ignora colunas genéricas e de nome livre que não possuem erro de dígito verificador
  if (columnType === 'generic' || columnType === 'name') {
    return null;
  }

  // Normaliza espaços nas extremidades antes de checar conteúdo vazio
  const trimmedValue = rawValue.trim();
  if (!trimmedValue) {
    // Sinaliza célula vazia dentro de uma coluna semântica identificada
    return {
      rowId,
      columnId,
      columnType,
      code: 'EMPTY_TYPED_VALUE',
      message: `Valor ausente na coluna de ${formatSemanticLabel(columnType)}.`,
      rawValue,
    };
  }

  // Valida CPF utilizando o algoritmo oficial de dígitos verificadores do validation-br
  if (columnType === 'cpf') {
    if (!isCPF(trimmedValue)) {
      return {
        rowId,
        columnId,
        columnType,
        code: 'INVALID_CPF',
        message: 'CPF inválido (dígitos verificadores ou formato incorreto).',
        rawValue,
      };
    }
    return null;
  }

  // Valida endereço de e-mail utilizando isEmail do pacote validation-br
  if (columnType === 'email') {
    if (!isEmail(trimmedValue)) {
      return {
        rowId,
        columnId,
        columnType,
        code: 'INVALID_EMAIL',
        message: 'E-mail inválido (formato ou domínio incorreto).',
        rawValue,
      };
    }
    return null;
  }

  // Valida telefone brasileiro (DDD + número fixo ou celular, com suporte a DDI +55) via isPhone
  if (columnType === 'phone') {
    if (!isPhone(normalizePhoneCandidate(trimmedValue))) {
      return {
        rowId,
        columnId,
        columnType,
        code: 'INVALID_PHONE',
        message: 'Telefone brasileiro inválido (verifique DDD e quantidade de dígitos).',
        rawValue,
      };
    }
    return null;
  }

  // Valida número no padrão PT-BR ou internacional usando o Value Object NumericBr
  if (columnType === 'numeric') {
    if (!NumericBr.isValid(trimmedValue)) {
      return {
        rowId,
        columnId,
        columnType,
        code: 'INVALID_NUMBER',
        message: 'Valor numérico inválido (esperado número com vírgula ou ponto decimal).',
        rawValue,
      };
    }
    return null;
  }

  // Valida data usando o Value Object DateBr (klawdyo/date-br + fallback inglês/ISO)
  if (columnType === 'date') {
    if (!DateBr.isValid(trimmedValue)) {
      return {
        rowId,
        columnId,
        columnType,
        code: 'INVALID_DATE',
        message: 'Data inválida (verifique dia, mês e ano no formato PT-BR ou ISO/inglês).',
        rawValue,
      };
    }
    return null;
  }

  // Valida data e hora usando o Value Object DateTimeBr
  if (columnType === 'datetime') {
    if (!DateTimeBr.isValid(trimmedValue)) {
      return {
        rowId,
        columnId,
        columnType,
        code: 'INVALID_DATETIME',
        message: 'Data/hora inválida (verifique data e horário no formato PT-BR ou ISO/inglês).',
        rawValue,
      };
    }
    return null;
  }

  // Retorno defensivo para qualquer outro estado não mapeado
  return null;
}

/**
 * Audita todas as células das colunas tipadas de uma tabela e retorna a lista completa de inconsistências.
 */
export function auditTableColumns(
  columns: ITableColumn[],
  rows: ITableRow[],
): ICellValidationIssue[] {
  // Inicializa o acumulador de inconsistências encontradas na tabela
  const detectedIssues: ICellValidationIssue[] = [];

  // Percorre cada linha da tabela em ordem cronológica
  for (const row of rows) {
    // Avalia cada coluna da linha atual conforme seu tipo semântico
    for (const column of columns) {
      const cellValue = row.cells[column.id] ?? '';
      const issue = validateCellValue(
        row.id,
        column.id,
        column.semanticType,
        cellValue,
      );
      if (issue) {
        // Registra a inconsistência encontrada para destaque na interface
        detectedIssues.push(issue);
      }
    }
  }

  // Retorna todas as inconsistências detectadas na auditoria
  return detectedIssues;
}

/**
 * Classifica automaticamente o tipo semântico de uma coluna analisando o cabeçalho e a densidade de valores válidos.
 */
export function classifyColumnSemanticType(
  header: string,
  values: string[],
): { semanticType: SemanticColumnType; confidence: number } {
  // Filtra apenas valores não vazios para calcular a taxa real de correspondência
  const nonEmptyValues = values
    .map((entry) => entry.trim())
    .filter((entry) => entry.length > 0);

  // Retorna genérico quando não existem dados preenchidos na coluna
  if (nonEmptyValues.length === 0) {
    return { semanticType: 'generic', confidence: 0 };
  }

  // Calcula proporção de correspondências válidas para cada validador do validation-br
  const emailValidCount = nonEmptyValues.filter((val) => isEmail(val)).length;
  const cpfValidCount = nonEmptyValues.filter((val) => isCPF(val)).length;
  const phoneValidCount = nonEmptyValues.filter((val) => isPhone(normalizePhoneCandidate(val))).length;

  const emailRatio = emailValidCount / nonEmptyValues.length;
  const cpfRatio = cpfValidCount / nonEmptyValues.length;
  const phoneRatio = phoneValidCount / nonEmptyValues.length;

  // Normaliza o texto do cabeçalho para aplicar reforço semântico quando o título for explícito
  const normalizedHeader = header
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  const emailScore =
    emailRatio + (normalizedHeader.includes('email') || normalizedHeader.includes('e-mail') ? 0.2 : 0);
  const cpfScore = cpfRatio + (normalizedHeader.includes('cpf') ? 0.2 : 0);
  const phoneScore =
    phoneRatio +
    (normalizedHeader.includes('telefone') ||
    normalizedHeader.includes('celular') ||
    normalizedHeader.includes('fone') ||
    normalizedHeader.includes('whats')
      ? 0.2
      : 0);

  // Regra D06: se quase toda a coluna for telefone válido e superar claramente CPF, prevalece Telefone
  if (phoneRatio >= 0.7 && phoneScore > cpfScore + 0.15 && phoneScore >= emailScore) {
    return { semanticType: 'phone', confidence: Math.min(1, Number(phoneScore.toFixed(2))) };
  }

  // Prioriza CPF sobre telefone quando há forte taxa real de CPFs válidos no módulo 11
  if (cpfRatio >= 0.45 && cpfScore >= emailScore) {
    return { semanticType: 'cpf', confidence: Math.min(1, Number(cpfScore.toFixed(2))) };
  }

  // Classifica como e-mail quando supera o limiar mínimo de confiança
  if (emailRatio >= 0.5 || (emailRatio >= 0.3 && emailScore >= 0.5)) {
    return { semanticType: 'email', confidence: Math.min(1, Number(emailScore.toFixed(2))) };
  }

  // Classifica como telefone quando atende à proporção mínima sem conflitar com CPF
  if (phoneRatio >= 0.5 || (phoneRatio >= 0.3 && phoneScore >= 0.5)) {
    return { semanticType: 'phone', confidence: Math.min(1, Number(phoneScore.toFixed(2))) };
  }

  // Classifica como CPF caso tenha menor densidade válida mas cabeçalho explícito de CPF
  if (cpfRatio >= 0.3 && cpfScore >= 0.5) {
    return { semanticType: 'cpf', confidence: Math.min(1, Number(cpfScore.toFixed(2))) };
  }

  // Identifica coluna de Nome próprio quando o cabeçalho indica nome/pessoa e valores são predominantemente alfabéticos
  const isNameHeader =
    normalizedHeader.includes('nome') ||
    normalizedHeader.includes('responsavel') ||
    normalizedHeader.includes('servidor') ||
    normalizedHeader.includes('estudante') ||
    normalizedHeader.includes('aluno');
  if (isNameHeader) {
    const alphabeticRatio =
      nonEmptyValues.filter((val) => /^[A-Za-zÀ-ÿ\s'.-]+$/.test(val) && val.includes(' ')).length /
      nonEmptyValues.length;
    if (alphabeticRatio >= 0.6) {
      return { semanticType: 'name', confidence: 0.85 };
    }
  }

  // Identifica coluna de Data ou Data/Hora (via klawdyo/date-br + fallback ISO/inglês)
  const dateParsedEntries = nonEmptyValues
    .map((val) => {
      try {
        return new DateTimeBr(val);
      } catch {
        return null;
      }
    })
    .filter((entry): entry is DateTimeBr => entry !== null);
  const dateRatio = dateParsedEntries.length / nonEmptyValues.length;
  const hasDateHeaderHint =
    normalizedHeader.includes('data') ||
    normalizedHeader.includes('date') ||
    normalizedHeader.includes('nasc') ||
    normalizedHeader.includes('criado') ||
    normalizedHeader.includes('atualiz') ||
    normalizedHeader.includes('hora') ||
    normalizedHeader.includes('emissao') ||
    normalizedHeader.includes('vencimento');

  if (dateRatio >= 0.7 || (dateRatio >= 0.5 && hasDateHeaderHint)) {
    const timeRatio =
      dateParsedEntries.filter((entry) => entry.hasExplicitTime).length / dateParsedEntries.length;
    const isDateTime =
      timeRatio >= 0.5 ||
      normalizedHeader.includes('hora') ||
      normalizedHeader.includes('timestamp') ||
      normalizedHeader.includes('datetime');
    return {
      semanticType: isDateTime ? 'datetime' : 'date',
      confidence: Math.min(1, Number(dateRatio.toFixed(2))),
    };
  }

  // Identifica coluna numérica (ex.: frequência "96,46", nota, valor), evitando confundir códigos longos como matrícula
  const isIdentifierHeader =
    normalizedHeader.includes('matric') ||
    normalizedHeader.includes('codigo') ||
    normalizedHeader.includes('cod') ||
    normalizedHeader.includes('id') ||
    normalizedHeader.includes('cep');
  if (!isIdentifierHeader) {
    const numericMatches = nonEmptyValues.filter((val) => {
      if (!NumericBr.isValid(val)) {
        return false;
      }
      const hasDecimalOrPercent = /[,.%]/.test(val);
      const isCompactInteger = /^-?\d{1,6}$/.test(val.trim());
      return hasDecimalOrPercent || isCompactInteger;
    });
    const numericRatio = numericMatches.length / nonEmptyValues.length;
    const hasDecimalEvidence = nonEmptyValues.some((val) => /[,.]/.test(val));
    const hasNumericHeaderHint =
      normalizedHeader.includes('freq') ||
      normalizedHeader.includes('nota') ||
      normalizedHeader.includes('media') ||
      normalizedHeader.includes('valor') ||
      normalizedHeader.includes('preco') ||
      normalizedHeader.includes('total') ||
      normalizedHeader.includes('qtd') ||
      normalizedHeader.includes('%') ||
      normalizedHeader.includes('peso') ||
      normalizedHeader.includes('idade');

    if (numericRatio >= 0.7 && (hasDecimalEvidence || hasNumericHeaderHint)) {
      return { semanticType: 'numeric', confidence: Math.min(1, Number(numericRatio.toFixed(2))) };
    }
  }

  // Mantém a coluna como texto genérico quando nenhum tipo semântico atinge confiança suficiente
  return { semanticType: 'generic', confidence: 0 };
}

/**
 * Formata o rótulo humano limpo em português para um tipo semântico de coluna (sem expor nome de biblioteca).
 */
export function formatSemanticLabel(columnType: SemanticColumnType): string {
  // Mapeia cada identificador interno em inglês para o rótulo limpo exibido ao usuário
  switch (columnType) {
    case 'name':
      return 'Texto';
    case 'email':
      return 'E-mail';
    case 'cpf':
      return 'CPF';
    case 'phone':
      return 'Telefone';
    case 'numeric':
      return 'Número';
    case 'date':
      return 'Data';
    case 'datetime':
      return 'Data/Hora';
    default:
      return 'Texto';
  }
}
