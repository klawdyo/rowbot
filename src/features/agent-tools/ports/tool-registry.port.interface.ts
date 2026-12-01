import type {
  IToolDefinition,
  IToolDescriptorForUi,
  ToolCategory,
} from '../domain/tool-definition.interface';

/**
 * Define a porta do registro central de ferramentas consumida pelo motor de execução, ajuda e prompt agy.
 */
export interface IToolRegistryPort {
  register<TArgs extends Record<string, unknown>, TData = unknown>(
    tool: IToolDefinition<TArgs, TData>,
  ): void;
  getById(toolId: string): IToolDefinition | undefined;
  listDescriptors(): IToolDescriptorForUi[];
  listByCategory(category: ToolCategory): IToolDescriptorForUi[];
  searchDescriptors(query: string): IToolDescriptorForUi[];
  buildModelSystemPromptCatalog(): string;
}
