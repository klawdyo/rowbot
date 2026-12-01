/**
 * Define as categorias organizacionais exibidas no Índice de Ajuda e no catálogo do modelo.
 */
export type ToolCategory = 'table' | 'project-cache' | 'machine-fs' | 'web';

/**
 * Classifica o nível de privacidade/alcance operacional de uma ferramenta do aplicativo.
 */
export type ToolPrivacyLevel = 'local-only' | 'machine-action' | 'internet';

/**
 * Descreve um parâmetro aceito por uma ferramenta registrada no catálogo do Extract.
 */
export interface IToolParameterSpec {
  name: string;
  type: 'string' | 'number' | 'boolean' | 'string[]' | 'object';
  required: boolean;
  description: string;
}

/**
 * Representa os metadados serializáveis de uma ferramenta expostos para a UI de Ajuda e prompt do modelo.
 */
export interface IToolDescriptorForUi {
  id: string;
  title: string;
  category: ToolCategory;
  privacy: ToolPrivacyLevel;
  description: string;
  requiresPermission: boolean;
  permissionKeyHint: string;
  parameters: IToolParameterSpec[];
  examplePrompts: string[];
}

/**
 * Descreve o pedido de aprovação crua retornado quando uma ferramenta exige permissão ainda não concedida.
 */
export interface IToolPermissionRequest {
  requestId: string;
  toolId: string;
  toolTitle: string;
  permissionKeys: string[];
  previewAction: string;
  projectId?: string;
}

/**
 * Carrega o contexto de execução fornecido ao invocar uma ferramenta pelo agente ou pela UI.
 */
export interface IToolExecutionContext {
  projectId?: string;
  signal?: AbortSignal;
}

/**
 * Representa o resultado padronizado de qualquer execução de ferramenta no Extract.
 */
export interface IToolExecutionResult<TData = unknown> {
  ok: boolean;
  status: 'executed' | 'permission-required' | 'denied' | 'error';
  summary: string;
  stepLabel: string;
  data?: TData;
  permissionRequest?: IToolPermissionRequest;
}

/**
 * Define o resultado retornado pela guarda de permissões ao checar uma ou mais chaves cruas.
 */
export interface IToolPermissionCheckOutcome {
  allowed: boolean;
  missingKeys: string[];
  matchedScope?: 'once' | 'project' | 'machine';
}

/**
 * Define a porta desacoplada consumida pelo motor de ferramentas para verificar permissões cruas.
 */
export interface IToolPermissionGuardPort {
  checkPermissions(
    permissionKeys: string[],
    projectId?: string,
  ): Promise<IToolPermissionCheckOutcome>;
  consumeOnceGrants(permissionKeys: string[]): void;
}

/**
 * Define o contrato completo de uma ferramenta executável registrada no ToolRegistryService.
 */
export interface IToolDefinition<
  TArgs extends Record<string, unknown> = Record<string, unknown>,
  TData = unknown,
> extends IToolDescriptorForUi {
  resolvePermissionKeys?: (args: TArgs) => string[];
  formatActionPreview?: (args: TArgs) => string;
  execute: (args: TArgs, context: IToolExecutionContext) => Promise<IToolExecutionResult<TData>>;
}
