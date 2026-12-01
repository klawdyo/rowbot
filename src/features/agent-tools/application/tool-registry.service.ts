import type {
  IToolDefinition,
  IToolDescriptorForUi,
  ToolCategory,
} from '../domain/tool-definition.interface';
import type { IToolRegistryPort } from '../ports/tool-registry.port.interface';

/**
 * Mantém a fonte única de verdade de todas as ferramentas que o Extract oferece ao modelo e ao Índice de Ajuda.
 */
export class ToolRegistryService implements IToolRegistryPort {
  private readonly tools = new Map<string, IToolDefinition>();

  /**
   * Registra uma nova ferramenta executável impedindo duplicidade acidental de identificadores.
   */
  public register<TArgs extends Record<string, unknown>, TData = unknown>(
    tool: IToolDefinition<TArgs, TData>,
  ): void {
    // Rejeita identificadores vazios ou já cadastrados para manter o catálogo determinístico
    const normalizedId = tool.id.trim();
    if (!normalizedId) {
      throw new Error('Identificador de ferramenta inválido.');
    }
    if (this.tools.has(normalizedId)) {
      throw new Error(`Ferramenta já registrada no catálogo: ${normalizedId}`);
    }

    // Armazena a definição tipada com coerção controlada para armazenamento genérico no mapa
    this.tools.set(normalizedId, tool as unknown as IToolDefinition);
  }

  /**
   * Localiza a definição executável completa de uma ferramenta pelo seu identificador único.
   */
  public getById(toolId: string): IToolDefinition | undefined {
    // Consulta o mapa interno preservando o contrato opcional
    return this.tools.get(toolId);
  }

  /**
   * Retorna os metadados serializáveis (sem funções) de todas as ferramentas para IPC e UI de Ajuda.
   */
  public listDescriptors(): IToolDescriptorForUi[] {
    // Projeta apenas os campos serializáveis ordenados pela ordem de registro
    return Array.from(this.tools.values()).map((tool) => this.toSerializableDescriptor(tool));
  }

  /**
   * Filtra os descritores do catálogo pertencentes a uma categoria específica.
   */
  public listByCategory(category: ToolCategory): IToolDescriptorForUi[] {
    // Seleciona apenas ferramentas da categoria requisitada
    return this.listDescriptors().filter((item) => item.category === category);
  }

  /**
   * Pesquisa ferramentas no catálogo por nome, identificador, descrição ou exemplos em português.
   */
  public searchDescriptors(query: string): IToolDescriptorForUi[] {
    // Retorna lista completa quando a consulta estiver vazia
    const normalized = query.trim().toLowerCase();
    if (!normalized) {
      return this.listDescriptors();
    }

    // Filtra descritores combinando texto em id, título, descrição, parâmetros e exemplos
    return this.listDescriptors().filter((item) => {
      const searchable = [
        item.id,
        item.title,
        item.description,
        item.permissionKeyHint,
        ...item.examplePrompts,
        ...item.parameters.map((param) => `${param.name} ${param.description}`),
      ]
        .join(' ')
        .toLowerCase();
      return searchable.includes(normalized);
    });
  }

  /**
   * Gera um resumo estruturado das ferramentas registradas para injetar no prompt do CLI agy.
   */
  public buildModelSystemPromptCatalog(): string {
    // Serializa cada ferramenta com parâmetros e política de privacidade para o modelo
    const lines: string[] = [
      'Ferramentas disponíveis no Extract (prefira ferramentas 100% locais antes de pedir dados sensíveis):',
    ];

    for (const descriptor of this.listDescriptors()) {
      const paramsSummary =
        descriptor.parameters.length > 0
          ? descriptor.parameters
              .map((param) => `${param.name}${param.required ? '*' : ''}:${param.type}`)
              .join(', ')
          : 'sem parâmetros';

      lines.push(
        `- ${descriptor.id} [${descriptor.privacy}${descriptor.requiresPermission ? `, permissão:${descriptor.permissionKeyHint}` : ''}] (${paramsSummary}): ${descriptor.description}`,
      );
    }

    return lines.join('\n');
  }

  /**
   * Extrai somente os metadados seguros para serialização JSON/IPC de uma definição de ferramenta.
   */
  private toSerializableDescriptor(tool: IToolDefinition): IToolDescriptorForUi {
    // Copia explicitamente os campos públicos de descrição e documentação
    return {
      id: tool.id,
      title: tool.title,
      category: tool.category,
      privacy: tool.privacy,
      description: tool.description,
      requiresPermission: tool.requiresPermission,
      permissionKeyHint: tool.permissionKeyHint,
      parameters: tool.parameters.map((param) => ({ ...param })),
      examplePrompts: [...tool.examplePrompts],
    };
  }
}
