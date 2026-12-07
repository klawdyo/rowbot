import type { SemanticColumnType } from '../../data-validation/domain/cell-validation-issue.interface';
import type { ColumnFormatMode } from '../../data-validation/domain/column-format-mode.interface';
import { applyComputedColumnTransform } from '../../data-validation/domain/computed-column-transform.service';
import { applyDeterministicFormatToColumn } from '../../data-validation/domain/deterministic-column-formatter.service';
import {
  addColumnToTable,
  removeColumnFromTable,
  type ColumnInsertPosition,
} from '../../data-validation/domain/table-column-operations.service';
import { auditTableColumns } from '../../data-validation/domain/validation-br.service';
import type { IExtractedTable } from '../../pdf-extraction/domain/extracted-table.interface';
import type { HeuristicProfile } from '../../pdf-extraction/domain/pdf-token.interface';
import type { IExportOptions } from '../../xls-export/domain/export-options.interface';
import type { IToolRegistryPort } from '../ports/tool-registry.port.interface';
import type { ITableAndCacheToolsDeps } from './table-and-cache-tools-deps.interface';

/**
 * Localiza uma coluna na tabela por ID exato ou por nome de cabeçalho (insensível a maiúsculas).
 */
function findColumnByIdOrHeader(table: IExtractedTable, selector: string) {
  // Prioriza correspondência exata pelo ID interno da coluna
  const byId = table.columns.find((col) => col.id === selector);
  if (byId) {
    return byId;
  }

  // Fallback amigável por cabeçalho normalizado
  const normalized = selector.trim().toLowerCase();
  return table.columns.find((col) => col.header.trim().toLowerCase() === normalized);
}

/**
 * Registra no catálogo central todas as ferramentas determinísticas locais de tabela, projetos e cache.
 */
export function registerTableAndCacheTools(
  registry: IToolRegistryPort,
  deps: ITableAndCacheToolsDeps,
): void {
  // 1. Formatação não-destrutiva de exibição por tipo de coluna (CPF, E-mail, Telefone, Nome)
  registry.register<{ columnSelector: string; mode: ColumnFormatMode }>({
    id: 'table.format_column',
    title: 'Formatar exibição de coluna',
    category: 'table',
    privacy: 'local-only',
    description:
      'Altera o modo de exibição e exportação de uma coluna (máscara, dígitos puros, LGPD, minúsculas ou iniciais maiúsculas) sem alterar o valor interno.',
    requiresPermission: false,
    permissionKeyHint: 'Execução local automática',
    parameters: [
      {
        name: 'columnSelector',
        type: 'string',
        required: true,
        description: 'ID ou cabeçalho da coluna alvo (ex.: CPF, Telefone, Nome Completo).',
      },
      {
        name: 'mode',
        type: 'string',
        required: true,
        description: 'Modo desejado: mask, raw, redact, normalize, title-case-ptbr ou original.',
      },
    ],
    examplePrompts: [
      'Formatar a coluna CPF com pontos e traço',
      'Ofuscar os CPFs no padrão LGPD',
      'Padronizar a coluna Nome Completo com iniciais maiúsculas',
    ],
    execute: async (args) => {
      const table = deps.getActiveTable();
      if (!table) {
        return {
          ok: false,
          status: 'error',
          summary: 'Nenhuma tabela ativa aberta para formatação.',
          stepLabel: 'Tabela ativa ausente',
        };
      }
      const column = findColumnByIdOrHeader(table, String(args.columnSelector));
      if (!column) {
        return {
          ok: false,
          status: 'error',
          summary: `Coluna "${args.columnSelector}" não encontrada na tabela "${table.name}".`,
          stepLabel: 'Coluna não encontrada',
        };
      }

      const outcome = applyDeterministicFormatToColumn(
        table,
        column.id,
        args.mode as ColumnFormatMode,
      );
      await deps.saveActiveTable(table);
      return {
        ok: true,
        status: 'executed',
        summary: `Exibição da coluna "${column.header}" alterada para "${args.mode}" (${outcome.formattedRows} válidas, valor interno preservado).`,
        stepLabel: `table.format_column(${column.header} → ${args.mode})`,
        data: outcome,
      };
    },
  });

  // 2. Reclassificação semântica de coluna com reauditoria imediata via validation-br
  registry.register<{ columnSelector: string; semanticType: SemanticColumnType }>({
    id: 'table.set_column_type',
    title: 'Alterar tipo semântico da coluna',
    category: 'table',
    privacy: 'local-only',
    description:
      'Define manualmente o tipo de validação de uma coluna (cpf, email, phone, name ou generic) e revalida todas as células localmente.',
    requiresPermission: false,
    permissionKeyHint: 'Execução local automática',
    parameters: [
      { name: 'columnSelector', type: 'string', required: true, description: 'ID ou cabeçalho da coluna.' },
      { name: 'semanticType', type: 'string', required: true, description: 'cpf, email, phone, name ou generic.' },
    ],
    examplePrompts: [
      'Definir a coluna Documento como CPF',
      'Marcar a coluna Contato como Telefone',
    ],
    execute: async (args) => {
      const table = deps.getActiveTable();
      if (!table) {
        return {
          ok: false,
          status: 'error',
          summary: 'Nenhuma tabela ativa para reclassificar.',
          stepLabel: 'Tabela ativa ausente',
        };
      }
      const column = findColumnByIdOrHeader(table, String(args.columnSelector));
      if (!column) {
        return {
          ok: false,
          status: 'error',
          summary: `Coluna "${args.columnSelector}" não encontrada.`,
          stepLabel: 'Coluna não encontrada',
        };
      }

      column.semanticType = args.semanticType as SemanticColumnType;
      column.confidence = column.semanticType === 'generic' ? 0 : 1;
      column.displayFormat = 'original';
      table.issues = auditTableColumns(table.columns, table.rows);
      await deps.saveActiveTable(table);

      return {
        ok: true,
        status: 'executed',
        summary: `Coluna "${column.header}" reclassificada como "${column.semanticType}" (${table.issues.length} inconsistência(s) na tabela).`,
        stepLabel: `table.set_column_type(${column.header} → ${column.semanticType})`,
        data: { columnId: column.id, issuesCount: table.issues.length },
      };
    },
  });

  // 3. Reordenação determinística de colunas na tabela ativa
  registry.register<{ orderedColumnIds: string[] }>({
    id: 'table.reorder_columns',
    title: 'Reordenar colunas da tabela',
    category: 'table',
    privacy: 'local-only',
    description:
      'Reorganiza a ordem das colunas da tabela ativa conforme a lista de IDs ou cabeçalhos informada.',
    requiresPermission: false,
    permissionKeyHint: 'Execução local automática',
    parameters: [
      {
        name: 'orderedColumnIds',
        type: 'string[]',
        required: true,
        description: 'Lista ordenada com IDs ou nomes de colunas.',
      },
    ],
    examplePrompts: [
      'Colocar a coluna CPF antes da coluna Nome Completo',
      'Reordenar as colunas para Nome, E-mail, Telefone, CPF',
    ],
    execute: async (args) => {
      const table = deps.getActiveTable();
      if (!table) {
        return {
          ok: false,
          status: 'error',
          summary: 'Nenhuma tabela ativa para reordenar colunas.',
          stepLabel: 'Tabela ativa ausente',
        };
      }

      const selectors = Array.isArray(args.orderedColumnIds)
        ? args.orderedColumnIds.map(String)
        : [];
      const reordered: typeof table.columns = [];
      const usedIds = new Set<string>();

      for (const selector of selectors) {
        const match = findColumnByIdOrHeader(table, selector);
        if (match && !usedIds.has(match.id)) {
          reordered.push(match);
          usedIds.add(match.id);
        }
      }

      // Mantém ao final quaisquer colunas não citadas explicitamente para evitar perda de dados
      for (const col of table.columns) {
        if (!usedIds.has(col.id)) {
          reordered.push(col);
        }
      }

      table.columns = reordered;
      await deps.saveActiveTable(table);

      return {
        ok: true,
        status: 'executed',
        summary: `Colunas reordenadas: ${table.columns.map((c) => c.header).join(' → ')}.`,
        stepLabel: 'table.reorder_columns concluído',
        data: table.columns.map((c) => c.id),
      };
    },
  });

  // 4. Ordenação PT-BR natural (alfabética e numérica) das linhas por coluna
  registry.register<{ columnSelector: string; direction?: 'asc' | 'desc' }>({
    id: 'table.sort_rows',
    title: 'Ordenar linhas por coluna',
    category: 'table',
    privacy: 'local-only',
    description:
      'Ordena as linhas da tabela ativa em ordem crescente ou decrescente usando comparação natural em PT-BR.',
    requiresPermission: false,
    permissionKeyHint: 'Execução local automática',
    parameters: [
      { name: 'columnSelector', type: 'string', required: true, description: 'ID ou cabeçalho da coluna.' },
      { name: 'direction', type: 'string', required: false, description: 'asc (padrão) ou desc.' },
    ],
    examplePrompts: [
      'Ordenar a tabela por Nome Completo em ordem alfabética',
      'Ordenar as linhas por Campus de Z a A',
    ],
    execute: async (args) => {
      const table = deps.getActiveTable();
      if (!table) {
        return {
          ok: false,
          status: 'error',
          summary: 'Nenhuma tabela ativa para ordenar.',
          stepLabel: 'Tabela ativa ausente',
        };
      }
      const column = findColumnByIdOrHeader(table, String(args.columnSelector));
      if (!column) {
        return {
          ok: false,
          status: 'error',
          summary: `Coluna "${args.columnSelector}" não encontrada.`,
          stepLabel: 'Coluna não encontrada',
        };
      }

      const direction = args.direction === 'desc' ? -1 : 1;
      table.rows = [...table.rows].sort((a, b) => {
        const valA = a.cells[column.id] ?? '';
        const valB = b.cells[column.id] ?? '';
        return direction * valA.localeCompare(valB, 'pt-BR', { numeric: true, sensitivity: 'base' });
      });

      await deps.saveActiveTable(table);

      return {
        ok: true,
        status: 'executed',
        summary: `Tabela ordenada por "${column.header}" (${direction === 1 ? 'crescente' : 'decrescente'}).`,
        stepLabel: `table.sort_rows(${column.header})`,
        data: { rowCount: table.rows.length },
      };
    },
  });

  // 5. Filtragem e contagem rápida de linhas (todas, apenas inválidas, apenas válidas ou por texto)
  registry.register<{ mode?: 'all' | 'issues' | 'valid'; query?: string }>({
    id: 'table.filter_rows',
    title: 'Filtrar e consultar linhas',
    category: 'table',
    privacy: 'local-only',
    description:
      'Consulta linhas da tabela ativa por status de validação (inconsistências/válidas) ou termo textual.',
    requiresPermission: false,
    permissionKeyHint: 'Execução local automática',
    parameters: [
      { name: 'mode', type: 'string', required: false, description: 'all, issues ou valid.' },
      { name: 'query', type: 'string', required: false, description: 'Termo de busca opcional.' },
    ],
    examplePrompts: [
      'Quantas linhas possuem inconsistências nesta tabela?',
      'Filtrar linhas que contenham Mossoró',
    ],
    execute: async (args) => {
      const table = deps.getActiveTable();
      if (!table) {
        return {
          ok: false,
          status: 'error',
          summary: 'Nenhuma tabela ativa para filtrar.',
          stepLabel: 'Tabela ativa ausente',
        };
      }

      const mode = (args.mode as 'all' | 'issues' | 'valid') ?? 'all';
      const query = String(args.query ?? '').trim().toLowerCase();
      const issueRowIds = new Set(table.issues.map((i) => i.rowId));

      const matched = table.rows.filter((row) => {
        if (mode === 'issues' && !issueRowIds.has(row.id)) return false;
        if (mode === 'valid' && issueRowIds.has(row.id)) return false;
        if (query) {
          return Object.values(row.cells).some((cell) => cell.toLowerCase().includes(query));
        }
        return true;
      });

      return {
        ok: true,
        status: 'executed',
        summary: `${matched.length} de ${table.rows.length} linha(s) correspondem ao filtro.`,
        stepLabel: `table.filter_rows (${matched.length} resultado(s))`,
        data: { matchedCount: matched.length, rowIds: matched.map((r) => r.id) },
      };
    },
  });

  // 6. Busca de células por texto ou expressão regular na tabela ativa
  registry.register<{ query: string; useRegex?: boolean }>({
    id: 'table.search_cells',
    title: 'Buscar valores nas células',
    category: 'table',
    privacy: 'local-only',
    description:
      'Localiza todas as células da tabela ativa que correspondem a um texto ou expressão regular.',
    requiresPermission: false,
    permissionKeyHint: 'Execução local automática',
    parameters: [
      { name: 'query', type: 'string', required: true, description: 'Texto ou padrão regex.' },
      { name: 'useRegex', type: 'boolean', required: false, description: 'Quando true, interpreta query como regex.' },
    ],
    examplePrompts: [
      'Procurar todas as células com domínio gmail.com',
      'Buscar CPFs que começam com 529',
    ],
    execute: async (args) => {
      const table = deps.getActiveTable();
      if (!table) {
        return {
          ok: false,
          status: 'error',
          summary: 'Nenhuma tabela ativa para pesquisa.',
          stepLabel: 'Tabela ativa ausente',
        };
      }

      const queryStr = String(args.query);
      const regex = args.useRegex ? new RegExp(queryStr, 'i') : null;
      const lower = queryStr.toLowerCase();
      const headerById = new Map(table.columns.map((c) => [c.id, c.header]));
      const matches: Array<{ rowId: string; columnId: string; header: string; value: string }> = [];

      for (const row of table.rows) {
        for (const [columnId, value] of Object.entries(row.cells)) {
          const hit = regex ? regex.test(value) : value.toLowerCase().includes(lower);
          if (hit) {
            matches.push({
              rowId: row.id,
              columnId,
              header: headerById.get(columnId) ?? columnId,
              value,
            });
          }
        }
      }

      return {
        ok: true,
        status: 'executed',
        summary: `Encontrada(s) ${matches.length} célula(s) correspondente(s) a "${queryStr}".`,
        stepLabel: `table.search_cells (${matches.length} ocorrência(s))`,
        data: matches,
      };
    },
  });

  // 7. Renomeação de cabeçalho de coluna
  registry.register<{ columnSelector: string; newHeader: string }>({
    id: 'table.rename_column',
    title: 'Renomear cabeçalho de coluna',
    category: 'table',
    privacy: 'local-only',
    description: 'Renomeia o título de exibição e exportação de uma coluna da tabela ativa.',
    requiresPermission: false,
    permissionKeyHint: 'Execução local automática',
    parameters: [
      { name: 'columnSelector', type: 'string', required: true, description: 'ID ou cabeçalho atual.' },
      { name: 'newHeader', type: 'string', required: true, description: 'Novo nome da coluna.' },
    ],
    examplePrompts: ['Renomear a coluna E-mail Institucional para E-mail'],
    execute: async (args) => {
      const table = deps.getActiveTable();
      if (!table) {
        return { ok: false, status: 'error', summary: 'Nenhuma tabela ativa.', stepLabel: 'Tabela ausente' };
      }
      const column = findColumnByIdOrHeader(table, String(args.columnSelector));
      if (!column) {
        return {
          ok: false,
          status: 'error',
          summary: `Coluna "${args.columnSelector}" não encontrada.`,
          stepLabel: 'Coluna não encontrada',
        };
      }

      const previous = column.header;
      column.header = String(args.newHeader).trim();
      await deps.saveActiveTable(table);

      return {
        ok: true,
        status: 'executed',
        summary: `Coluna "${previous}" renomeada para "${column.header}".`,
        stepLabel: `table.rename_column(${previous} → ${column.header})`,
      };
    },
  });

  // 8. Atualização pontual de células com reauditoria automática
  registry.register<{ updates: Array<{ rowId: string; columnId: string; nextValue: string }> }>({
    id: 'table.update_cells',
    title: 'Atualizar valores de células',
    category: 'table',
    privacy: 'local-only',
    description:
      'Grava novos valores em células específicas da tabela ativa, revalida imediatamente e salva no working-state.json.',
    requiresPermission: false,
    permissionKeyHint: 'Execução local automática',
    parameters: [
      { name: 'updates', type: 'object', required: true, description: 'Lista de { rowId, columnId, nextValue }.' },
    ],
    examplePrompts: ['Corrigir o e-mail da linha 4 para diego.ferreira@ifrn.edu.br'],
    execute: async (args) => {
      const table = deps.getActiveTable();
      if (!table) {
        return { ok: false, status: 'error', summary: 'Nenhuma tabela ativa.', stepLabel: 'Tabela ausente' };
      }
      const updates = Array.isArray(args.updates) ? args.updates : [];
      let appliedCount = 0;

      for (const item of updates) {
        const row = table.rows.find((r) => r.id === item.rowId);
        if (row) {
          row.cells[item.columnId] = String(item.nextValue);
          appliedCount += 1;
        }
      }

      table.issues = auditTableColumns(table.columns, table.rows);
      await deps.saveActiveTable(table);

      return {
        ok: true,
        status: 'executed',
        summary: `${appliedCount} célula(s) atualizada(s) e reauditadas (${table.issues.length} inconsistência(s) restante(s)).`,
        stepLabel: `table.update_cells (${appliedCount} célula(s))`,
        data: { appliedCount, remainingIssues: table.issues.length },
      };
    },
  });

  // 8b. Aplicação de função determinística de exibição (Value Object) sem enviar linhas à nuvem
  registry.register<{ targetColumnId: string; expression: string; description?: string }>({
    id: 'table.apply_computed_transform',
    title: 'Aplicar função de exibição (Value Object)',
    category: 'table',
    privacy: 'local-only',
    description:
      'Executa uma expressão JavaScript pura localmente sobre cada linha (usando row["colId"] e num(val)) para calcular a exibição da coluna alvo preservando o valor original intacto.',
    requiresPermission: false,
    permissionKeyHint: 'Execução local automática',
    parameters: [
      { name: 'targetColumnId', type: 'string', required: true, description: 'ID ou nome da coluna que receberá a exibição computada.' },
      { name: 'expression', type: 'string', required: true, description: 'Expressão JS usando row["colId"] ou row["Header"] e num(val), ex.: num(row["col-4"]) >= 75 ? "aprovado" : "reprovado".' },
      { name: 'description', type: 'string', required: false, description: 'Descrição legível da regra aplicada.' },
    ],
    examplePrompts: ['Colocar "aprovado" se Freq. (%) >= 75 e "reprovado" se < 75'],
    execute: async (args) => {
      const table = deps.getActiveTable();
      if (!table) {
        return { ok: false, status: 'error', summary: 'Nenhuma tabela ativa.', stepLabel: 'Tabela ausente' };
      }
      const targetColumn = findColumnByIdOrHeader(table, args.targetColumnId);
      if (!targetColumn) {
        return {
          ok: false,
          status: 'error',
          summary: `Coluna "${args.targetColumnId}" não encontrada.`,
          stepLabel: 'Coluna não encontrada',
        };
      }

      const result = applyComputedColumnTransform(
        table,
        targetColumn.id,
        String(args.expression ?? ''),
        args.description,
      );
      await deps.saveActiveTable(table);

      return {
        ok: true,
        status: 'executed',
        summary: `Regra aplicada em "${targetColumn.header}": ${result.appliedCount} linha(s) transformada(s), ${result.failedRows.length} falha(s).`,
        stepLabel: `table.apply_computed_transform (${result.appliedCount} linha(s), ${result.failedRows.length} falha(s))`,
        data: result,
      };
    },
  });

  // 8d. Criação determinística de nova coluna na posição desejada (início, fim, antes, depois ou índice)
  registry.register<{
    header: string;
    position?: ColumnInsertPosition;
    referenceColumnId?: string;
    index?: number;
    semanticType?: SemanticColumnType;
    defaultValue?: string;
  }>({
    id: 'table.add_column',
    title: 'Criar nova coluna na tabela',
    category: 'table',
    privacy: 'local-only',
    description:
      'Adiciona uma nova coluna no início, no fim, antes/depois de outra coluna ou em um índice específico, sem precisar ler os valores das linhas.',
    requiresPermission: false,
    permissionKeyHint: 'Execução local automática',
    parameters: [
      { name: 'header', type: 'string', required: true, description: 'Nome/cabeçalho da nova coluna.' },
      { name: 'position', type: 'string', required: false, description: 'Posição: start, end, before, after ou index (padrão end).' },
      { name: 'referenceColumnId', type: 'string', required: false, description: 'ID ou nome da coluna de referência para before/after.' },
      { name: 'index', type: 'number', required: false, description: 'Índice 0-based quando position="index".' },
      { name: 'semanticType', type: 'string', required: false, description: 'Tipo semântico inicial (generic, numeric, name, email, cpf, phone).' },
      { name: 'defaultValue', type: 'string', required: false, description: 'Valor padrão inicial das células.' },
    ],
    examplePrompts: ['Criar coluna Status após Freq. (%)'],
    execute: async (args) => {
      const table = deps.getActiveTable();
      if (!table) {
        return { ok: false, status: 'error', summary: 'Nenhuma tabela ativa.', stepLabel: 'Tabela ausente' };
      }

      const created = addColumnToTable(table, {
        header: String(args.header ?? 'Nova coluna'),
        position: (args.position ?? 'end') as ColumnInsertPosition,
        referenceColumnId: args.referenceColumnId,
        index: args.index,
        semanticType: args.semanticType,
        defaultValue: args.defaultValue,
      });
      await deps.saveActiveTable(table);

      return {
        ok: true,
        status: 'executed',
        summary: `Coluna "${created.header}" (${created.id}) criada na posição solicitada.`,
        stepLabel: `table.add_column ("${created.header}")`,
        data: { columnId: created.id, header: created.header, totalColumns: table.columns.length },
      };
    },
  });

  // 8e. Remoção determinística de uma coluna existente por ID ou cabeçalho
  registry.register<{ columnSelector: string }>({
    id: 'table.remove_column',
    title: 'Remover coluna da tabela',
    category: 'table',
    privacy: 'local-only',
    description:
      'Remove uma coluna específica da tabela ativa por ID ou nome do cabeçalho, limpando suas células, preferências de exportação e reauditando a tabela.',
    requiresPermission: false,
    permissionKeyHint: 'Execução local automática',
    parameters: [
      {
        name: 'columnSelector',
        type: 'string',
        required: true,
        description: 'ID ou cabeçalho da coluna a ser removida (ex.: col-3, Observação, Status).',
      },
    ],
    examplePrompts: [
      'Remover a coluna Observação da tabela',
      'Excluir a coluna Status',
    ],
    execute: async (args) => {
      // Verifica se existe uma tabela ativa aberta no workspace
      const table = deps.getActiveTable();
      if (!table) {
        return {
          ok: false,
          status: 'error',
          summary: 'Nenhuma tabela ativa para remover coluna.',
          stepLabel: 'Tabela ativa ausente',
        };
      }

      // Tenta remover a coluna no serviço de domínio e trata erros amigáveis (inexistente ou última coluna)
      try {
        const removed = removeColumnFromTable(table, String(args.columnSelector ?? ''));
        await deps.saveActiveTable(table);

        return {
          ok: true,
          status: 'executed',
          summary: `Coluna "${removed.header}" (${removed.id}) removida da tabela (${table.columns.length} coluna(s) restante(s)).`,
          stepLabel: `table.remove_column ("${removed.header}")`,
          data: {
            removedColumnId: removed.id,
            header: removed.header,
            remainingColumns: table.columns.length,
          },
        };
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        return {
          ok: false,
          status: 'error',
          summary: message,
          stepLabel: 'Erro ao remover coluna',
        };
      }
    },
  });

  // 8c. Leitura paginada sob demanda de linhas da tabela quando o modelo precisar inspecionar valores
  registry.register<{ offset?: number; limit?: number }>({
    id: 'table.get_rows',
    title: 'Ler linhas da tabela sob demanda',
    category: 'table',
    privacy: 'local-only',
    description:
      'Retorna as linhas reais da tabela ativa (paginadas por offset/limit) apenas quando o modelo precisar inspecionar valores concretos.',
    requiresPermission: false,
    permissionKeyHint: 'Execução local automática',
    parameters: [
      { name: 'offset', type: 'number', required: false, description: 'Índice inicial (padrão 0).' },
      { name: 'limit', type: 'number', required: false, description: 'Quantidade máxima de linhas (padrão 50).' },
    ],
    examplePrompts: ['Ler as primeiras 20 linhas da tabela'],
    execute: async (args) => {
      const table = deps.getActiveTable();
      if (!table) {
        return { ok: false, status: 'error', summary: 'Nenhuma tabela ativa.', stepLabel: 'Tabela ausente' };
      }
      const offset = Math.max(0, Number(args.offset ?? 0) || 0);
      const limit = Math.min(200, Math.max(1, Number(args.limit ?? 50) || 50));
      const slice = table.rows.slice(offset, offset + limit);
      return {
        ok: true,
        status: 'executed',
        summary: `${slice.length} linha(s) lida(s) (offset ${offset}, total ${table.rows.length}).`,
        stepLabel: `table.get_rows (${slice.length} linha(s))`,
        data: {
          totalRows: table.rows.length,
          columns: table.columns.map((c) => ({ id: c.id, header: c.header, semanticType: c.semanticType })),
          rows: slice.map((r) => ({ id: r.id, cells: r.cells })),
        },
      };
    },
  });

  // 9. Unificação de tabelas compatíveis no documento ativo
  registry.register<{ tableIds: string[] }>({
    id: 'table.merge_compatible_tables',
    title: 'Unificar tabelas compatíveis',
    category: 'table',
    privacy: 'local-only',
    description:
      'Junta duas ou mais tabelas do documento ativo que possuam a mesma estrutura de colunas em uma única tabela.',
    requiresPermission: false,
    permissionKeyHint: 'Execução local automática',
    parameters: [
      { name: 'tableIds', type: 'string[]', required: true, description: 'IDs das tabelas a unificar.' },
    ],
    examplePrompts: ['Unificar a Tabela 1 e a Tabela 2 que possuem as mesmas colunas'],
    execute: async (args) => {
      const doc = deps.getActiveDocument();
      if (!doc) {
        return { ok: false, status: 'error', summary: 'Nenhum documento ativo.', stepLabel: 'Documento ausente' };
      }
      const ids = Array.isArray(args.tableIds) ? args.tableIds.map(String) : [];
      const selected = doc.tables.filter((t) => ids.includes(t.id));
      if (selected.length < 2) {
        return {
          ok: false,
          status: 'error',
          summary: 'Informe pelo menos 2 tabelas existentes para unificação.',
          stepLabel: 'Tabelas insuficientes',
        };
      }

      const primary = selected[0];
      const mergedRows = selected.flatMap((t) => t.rows);
      const mergedTable: IExtractedTable = {
        id: `${primary.id}-merged`,
        name: `${primary.name} (Unificada · ${selected.length} tabelas)`,
        pageRange: {
          start: Math.min(...selected.map((t) => t.pageRange.start)),
          end: Math.max(...selected.map((t) => t.pageRange.end)),
        },
        columns: primary.columns,
        rows: mergedRows,
        issues: auditTableColumns(primary.columns, mergedRows),
      };

      const remaining = doc.tables.filter((t) => !ids.includes(t.id));
      const nextTables = [mergedTable, ...remaining];
      doc.tables = nextTables;
      if (deps.replaceActiveTables) {
        await deps.replaceActiveTables(nextTables);
      }

      return {
        ok: true,
        status: 'executed',
        summary: `${selected.length} tabelas unificadas em "${mergedTable.name}" (${mergedRows.length} linhas).`,
        stepLabel: `table.merge_compatible_tables (${mergedRows.length} linhas)`,
        data: { mergedTableId: mergedTable.id, totalRows: mergedRows.length },
      };
    },
  });

  // 10. Exportação determinística para .xlsx
  registry.register<{
    outputPath: string;
    includeHeader?: boolean;
    rowScope?: 'all' | 'valid-only';
    columnIds?: string[];
  }>({
    id: 'table.export_xlsx',
    title: 'Exportar tabela para .xlsx',
    category: 'table',
    privacy: 'local-only',
    description:
      'Gera uma planilha Excel (.xlsx) válida com cabeçalho opcional, filtro de linhas válidas e seleção/ordem de colunas.',
    requiresPermission: false,
    permissionKeyHint: 'Execução local automática',
    parameters: [
      { name: 'outputPath', type: 'string', required: true, description: 'Caminho destino do arquivo .xlsx.' },
      { name: 'includeHeader', type: 'boolean', required: false, description: 'Incluir linha de cabeçalho (padrão true).' },
      { name: 'rowScope', type: 'string', required: false, description: 'all (padrão) ou valid-only.' },
      { name: 'columnIds', type: 'string[]', required: false, description: 'Ordem e seleção opcional de colunas.' },
    ],
    examplePrompts: [
      'Exportar apenas CPF e E-mail sem cabeçalho para planilha .xlsx',
      'Exportar somente as linhas válidas para Excel',
    ],
    execute: async (args) => {
      const table = deps.getActiveTable();
      if (!table) {
        return { ok: false, status: 'error', summary: 'Nenhuma tabela ativa para exportar.', stepLabel: 'Tabela ausente' };
      }

      const requestedIds = Array.isArray(args.columnIds) ? args.columnIds.map(String) : null;
      const exportColumns = requestedIds
        ? requestedIds
            .map((sel) => findColumnByIdOrHeader(table, sel))
            .filter((col): col is NonNullable<typeof col> => Boolean(col))
            .map((col) => ({
              columnId: col.id,
              header: col.header,
              semanticType: col.semanticType,
              included: true,
            }))
        : table.columns.map((col) => ({
            columnId: col.id,
            header: col.header,
            semanticType: col.semanticType,
            included: true,
          }));

      const options: IExportOptions = {
        format: 'xlsx',
        includeHeader: args.includeHeader !== false,
        rowScope: args.rowScope === 'valid-only' ? 'valid-only' : 'all',
        columns: exportColumns,
      };

      const exported = await deps.exportTableToXlsx(table, options, String(args.outputPath));
      return {
        ok: true,
        status: 'executed',
        summary: `Planilha .xlsx salva em ${exported.filePath} (${exported.exportedRows} linha(s)).`,
        stepLabel: `table.export_xlsx (${exported.exportedRows} linhas)`,
        data: exported,
      };
    },
  });

  // 11. Listagem de projetos multi-PDF
  registry.register({
    id: 'project.list',
    title: 'Listar projetos salvos',
    category: 'project-cache',
    privacy: 'local-only',
    description: 'Lista todos os projetos multi-PDF salvos em ~/.extract/projects/.',
    requiresPermission: false,
    permissionKeyHint: 'Execução local automática',
    parameters: [],
    examplePrompts: ['Listar todos os projetos que já tenho no Extract'],
    execute: async () => {
      const projects = await deps.listProjects();
      return {
        ok: true,
        status: 'executed',
        summary: `${projects.length} projeto(s) encontrado(s) em ~/.extract/projects/.`,
        stepLabel: `project.list (${projects.length})`,
        data: projects,
      };
    },
  });

  // 12. Criação de novo projeto multi-PDF
  registry.register<{ name: string }>({
    id: 'project.create',
    title: 'Criar novo projeto',
    category: 'project-cache',
    privacy: 'local-only',
    description: 'Cria um novo projeto em ~/.extract/projects/ pronto para agrupar um ou vários PDFs.',
    requiresPermission: false,
    permissionKeyHint: 'Execução local automática',
    parameters: [
      { name: 'name', type: 'string', required: true, description: 'Nome amigável do novo projeto.' },
    ],
    examplePrompts: ['Criar um novo projeto chamado Folha 2026'],
    execute: async (args) => {
      const created = await deps.createProject(String(args.name));
      return {
        ok: true,
        status: 'executed',
        summary: `Projeto "${created.summary.name}" criado (${created.summary.projectId}).`,
        stepLabel: `project.create(${created.summary.name})`,
        data: created.summary,
      };
    },
  });

  // 12b. Abertura de projeto multi-PDF existente
  registry.register<{ projectId: string }>({
    id: 'project.open',
    title: 'Abrir projeto salvo',
    category: 'project-cache',
    privacy: 'local-only',
    description: 'Carrega um projeto multi-PDF existente em ~/.extract/projects/ pelo seu identificador.',
    requiresPermission: false,
    permissionKeyHint: 'Execução local automática',
    parameters: [
      { name: 'projectId', type: 'string', required: true, description: 'Identificador do projeto.' },
    ],
    examplePrompts: ['Abrir o projeto Folha 2026'],
    execute: async (args) => {
      // Verifica se o provedor de abertura de projetos foi injetado
      if (!deps.openProject) {
        return {
          ok: false,
          status: 'error',
          summary: 'Abertura de projetos não configurada neste ambiente.',
          stepLabel: 'project.open indisponível',
        };
      }

      // Carrega o projeto pelo ID e retorna erro amigável caso não exista
      const project = await deps.openProject(String(args.projectId));
      if (!project) {
        return {
          ok: false,
          status: 'error',
          summary: `Projeto "${args.projectId}" não encontrado em ~/.extract/projects/.`,
          stepLabel: 'Projeto não encontrado',
        };
      }

      return {
        ok: true,
        status: 'executed',
        summary: `Projeto "${project.summary.name}" aberto (${project.summary.fileCount} arquivo(s)).`,
        stepLabel: `project.open(${project.summary.name})`,
        data: project.summary,
      };
    },
  });

  // 13. Consulta do histórico em cache local (~/.extract/)
  registry.register({
    id: 'cache.list_recent',
    title: 'Consultar cache local (~/.extract)',
    category: 'project-cache',
    privacy: 'local-only',
    description: 'Lista os PDFs analisados e guardados no cache local do usuário para conferência.',
    requiresPermission: false,
    permissionKeyHint: 'Execução local automática',
    parameters: [],
    examplePrompts: ['Mostrar quais PDFs já estão no cache local'],
    execute: async () => {
      const entries = await deps.listRecentCacheEntries();
      return {
        ok: true,
        status: 'executed',
        summary: `${entries.length} documento(s) encontrado(s) no cache local.`,
        stepLabel: `cache.list_recent (${entries.length})`,
        data: entries,
      };
    },
  });

  // 14. Inspeção de diagnósticos heurísticos do documento ativo
  registry.register({
    id: 'cache.inspect_diagnostics',
    title: 'Inspecionar diagnóstico da extração',
    category: 'project-cache',
    privacy: 'local-only',
    description:
      'Exibe páginas lidas, cabeçalhos repetidos removidos, blocos de texto ignorados e perfil heurístico do PDF ativo.',
    requiresPermission: false,
    permissionKeyHint: 'Execução local automática',
    parameters: [],
    examplePrompts: ['Mostrar o diagnóstico de extração deste PDF'],
    execute: async () => {
      const doc = deps.getActiveDocument();
      if (!doc) {
        return { ok: false, status: 'error', summary: 'Nenhum documento ativo.', stepLabel: 'Documento ausente' };
      }
      return {
        ok: true,
        status: 'executed',
        summary: `${doc.diagnostics.totalPages} página(s), ${doc.diagnostics.repeatedHeadersRemoved} cabeçalho(s) repetido(s) removido(s), ${doc.diagnostics.discardedTextBlocks} bloco(s) externo(s) ignorado(s).`,
        stepLabel: 'cache.inspect_diagnostics',
        data: doc.diagnostics,
      };
    },
  });

  // 15. Reprocessamento de PDF guardado no cache sob outro perfil heurístico
  registry.register<{ entryId: string; profile: HeuristicProfile }>({
    id: 'cache.reprocess_file',
    title: 'Reprocessar PDF do cache',
    category: 'project-cache',
    privacy: 'local-only',
    description:
      'Reexecuta a extração do original.pdf guardado no cache usando outro perfil heurístico (standard, dense-columns ou loose-alignment).',
    requiresPermission: false,
    permissionKeyHint: 'Execução local automática',
    parameters: [
      { name: 'entryId', type: 'string', required: true, description: 'ID da entrada em cache.' },
      { name: 'profile', type: 'string', required: true, description: 'standard, dense-columns ou loose-alignment.' },
    ],
    examplePrompts: ['Reprocessar este PDF com o perfil de colunas densas'],
    execute: async (args) => {
      const reprocessed = await deps.reprocessCachedEntry(
        String(args.entryId),
        args.profile as HeuristicProfile,
      );
      return {
        ok: true,
        status: 'executed',
        summary: `PDF "${reprocessed.summary.fileName}" reprocessado com perfil "${args.profile}" (${reprocessed.tables.length} tabela(s)).`,
        stepLabel: `cache.reprocess_file(${args.profile})`,
        data: reprocessed.summary,
      };
    },
  });
}
