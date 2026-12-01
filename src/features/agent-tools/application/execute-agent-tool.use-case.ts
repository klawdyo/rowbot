import { randomUUID } from 'node:crypto';
import type {
  IToolExecutionContext,
  IToolExecutionResult,
  IToolPermissionGuardPort,
} from '../domain/tool-definition.interface';
import type { IToolRegistryPort } from '../ports/tool-registry.port.interface';

/**
 * Orquestra a execução segura de qualquer ferramenta do Extract validando parâmetros e permissões cruas.
 */
export class ExecuteAgentToolUseCase {
  private readonly registry: IToolRegistryPort;
  private readonly permissionGuard?: IToolPermissionGuardPort;

  /**
   * Recebe o registro de ferramentas e, opcionalmente, o serviço de política de permissões cruas.
   */
  constructor(registry: IToolRegistryPort, permissionGuard?: IToolPermissionGuardPort) {
    // Guarda referências imutáveis às portas hexagonais injetadas
    this.registry = registry;
    this.permissionGuard = permissionGuard;
  }

  /**
   * Valida argumentos obrigatórios, exige permissão crua quando aplicável e executa a ferramenta registrada.
   */
  public async execute<TData = unknown>(
    toolId: string,
    args: Record<string, unknown>,
    context: IToolExecutionContext = {},
  ): Promise<IToolExecutionResult<TData>> {
    // Localiza a ferramenta solicitada no registro central
    const tool = this.registry.getById(toolId);
    if (!tool) {
      return {
        ok: false,
        status: 'error',
        summary: `Ferramenta desconhecida no catálogo do Extract: "${toolId}".`,
        stepLabel: `Ferramenta "${toolId}" não encontrada`,
      };
    }

    // Verifica presença de todos os parâmetros declarados como obrigatórios
    const missingParams = tool.parameters
      .filter((param) => param.required)
      .filter((param) => {
        const value = args[param.name];
        return value === undefined || value === null || value === '';
      })
      .map((param) => param.name);

    if (missingParams.length > 0) {
      return {
        ok: false,
        status: 'error',
        summary: `Parâmetros obrigatórios ausentes para ${tool.id}: ${missingParams.join(', ')}.`,
        stepLabel: `Validação falhou em ${tool.id}`,
      };
    }

    // Quando a ferramenta exige permissão, checa as chaves cruas antes de qualquer efeito colateral
    let resolvedKeys: string[] = [];
    if (tool.requiresPermission && this.permissionGuard) {
      resolvedKeys = tool.resolvePermissionKeys ? tool.resolvePermissionKeys(args) : [tool.id];
      const checkOutcome = await this.permissionGuard.checkPermissions(
        resolvedKeys,
        context.projectId,
      );

      if (!checkOutcome.allowed) {
        const previewAction = tool.formatActionPreview
          ? tool.formatActionPreview(args)
          : `${tool.id}(${JSON.stringify(args)})`;

        return {
          ok: false,
          status: 'permission-required',
          summary: `Permissão necessária para executar ${tool.title} (${checkOutcome.missingKeys.join(', ')}).`,
          stepLabel: `Aguardando permissão: ${checkOutcome.missingKeys.join(', ')}`,
          permissionRequest: {
            requestId: `perm-${randomUUID().slice(0, 8)}`,
            toolId: tool.id,
            toolTitle: tool.title,
            permissionKeys: checkOutcome.missingKeys,
            previewAction,
            projectId: context.projectId,
          },
        };
      }
    }

    // Executa a ferramenta dentro de uma barreira de erro segura e consome eventuais permissões "uma vez"
    try {
      const result = (await tool.execute(args, context)) as IToolExecutionResult<TData>;
      if (resolvedKeys.length > 0 && this.permissionGuard) {
        this.permissionGuard.consumeOnceGrants(resolvedKeys);
      }
      return result;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      return {
        ok: false,
        status: 'error',
        summary: `Falha ao executar ${tool.id}: ${message}`,
        stepLabel: `Erro em ${tool.id}`,
      };
    }
  }
}
