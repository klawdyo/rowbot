import type {
  IToolPermissionCheckOutcome,
  IToolPermissionGuardPort,
} from '../../agent-tools/domain/tool-definition.interface';
import type { IProjectRepositoryPort } from '../../projects/ports/project-repository.port.interface';
import type {
  IPermissionSnapshot,
  PermissionGrantScope,
} from '../domain/permission-rule.interface';
import type { IPermissionRepositoryPort } from '../ports/permission-repository.port.interface';

/**
 * Implementa a política de permissões cruas nos 3 escopos solicitados: uma vez, no projeto e na máquina.
 */
export class PermissionPolicyService implements IToolPermissionGuardPort {
  private readonly machineRepo: IPermissionRepositoryPort;
  private readonly projectRepo?: IProjectRepositoryPort;
  private readonly onceGrants = new Set<string>();
  private readonly fallbackProjectGrants = new Map<string, Set<string>>();

  /**
   * Recebe os repositórios de máquina (~/.extract/permissions.json) e de projeto (project.json).
   */
  constructor(machineRepo: IPermissionRepositoryPort, projectRepo?: IProjectRepositoryPort) {
    // Injeta as portas de persistência isoladas por escopo
    this.machineRepo = machineRepo;
    this.projectRepo = projectRepo;
  }

  /**
   * Verifica se todas as chaves cruas requisitadas estão autorizadas na máquina, no projeto ou em uso único.
   */
  public async checkPermissions(
    permissionKeys: string[],
    projectId?: string,
  ): Promise<IToolPermissionCheckOutcome> {
    // Carrega chaves aprovadas na máquina e no projeto atual
    const machineEntries = await this.machineRepo.listMachinePermissions();
    const machineSet = new Set(machineEntries.map((item) => item.permissionKey));
    const projectKeys = await this.loadProjectKeys(projectId);
    const projectSet = new Set(projectKeys);

    const missingKeys: string[] = [];
    let matchedScope: PermissionGrantScope | undefined;

    // Exige que TODAS as chaves cruas estejam cobertas (impede bypass via ls && rm)
    for (const rawKey of permissionKeys) {
      const key = rawKey.trim();
      if (machineSet.has(key)) {
        matchedScope = matchedScope ?? 'machine';
        continue;
      }
      if (projectSet.has(key)) {
        matchedScope = matchedScope ?? 'project';
        continue;
      }
      if (this.onceGrants.has(key)) {
        matchedScope = matchedScope ?? 'once';
        continue;
      }
      missingKeys.push(key);
    }

    return {
      allowed: missingKeys.length === 0,
      missingKeys,
      matchedScope: missingKeys.length === 0 ? matchedScope : undefined,
    };
  }

  /**
   * Consome aprovações de uso único ("uma vez") imediatamente após a execução da ferramenta.
   */
  public consumeOnceGrants(permissionKeys: string[]): void {
    // Remove apenas as chaves que estavam no conjunto volátil "once"
    for (const key of permissionKeys) {
      this.onceGrants.delete(key.trim());
    }
  }

  /**
   * Concede uma ou mais chaves cruas no escopo escolhido pelo usuário (uma vez, projeto ou máquina).
   */
  public async grantPermissions(
    permissionKeys: string[],
    scope: PermissionGrantScope,
    projectId?: string,
  ): Promise<IPermissionSnapshot> {
    // Persiste conforme o escopo escolhido pelo usuário
    for (const rawKey of permissionKeys) {
      const key = rawKey.trim();
      if (!key) {
        continue;
      }

      if (scope === 'once') {
        this.onceGrants.add(key);
      } else if (scope === 'machine') {
        await this.machineRepo.grantMachinePermission(key);
      } else if (scope === 'project') {
        await this.saveProjectGrant(key, projectId);
      }
    }

    return this.getSnapshot(projectId);
  }

  /**
   * Revoga uma chave crua de permissão no escopo indicado (usado na aba de Permissões da Ajuda).
   */
  public async revokePermission(
    permissionKey: string,
    scope: PermissionGrantScope,
    projectId?: string,
  ): Promise<IPermissionSnapshot> {
    const key = permissionKey.trim();

    // Remove a chave apenas do escopo solicitado
    if (scope === 'once') {
      this.onceGrants.delete(key);
    } else if (scope === 'machine') {
      await this.machineRepo.revokeMachinePermission(key);
    } else if (scope === 'project') {
      await this.removeProjectGrant(key, projectId);
    }

    return this.getSnapshot(projectId);
  }

  /**
   * Retorna o retrato consolidado das permissões ativas para exibição no gerenciador da UI.
   */
  public async getSnapshot(projectId?: string): Promise<IPermissionSnapshot> {
    const machineEntries = await this.machineRepo.listMachinePermissions();
    const projectKeys = await this.loadProjectKeys(projectId);

    return {
      machineKeys: machineEntries.map((entry) => entry.permissionKey),
      projectKeys,
      onceKeys: Array.from(this.onceGrants),
    };
  }

  /**
   * Lê as permissões vinculadas ao projeto no disco ou no mapa em memória de fallback.
   */
  private async loadProjectKeys(projectId?: string): Promise<string[]> {
    if (!projectId) {
      return [];
    }

    const fromFallback = Array.from(this.fallbackProjectGrants.get(projectId) ?? []);
    if (!this.projectRepo) {
      return fromFallback;
    }

    const persisted = await this.projectRepo.getProjectPermissions(projectId);
    return Array.from(new Set([...persisted, ...fromFallback]));
  }

  /**
   * Salva uma chave de permissão no projeto em disco (com fallback seguro para projetos legados sem pasta projects/).
   */
  private async saveProjectGrant(permissionKey: string, projectId?: string): Promise<void> {
    const resolvedId = projectId || 'default-workspace';
    try {
      if (this.projectRepo && projectId) {
        await this.projectRepo.grantProjectPermission(projectId, permissionKey);
        return;
      }
    } catch {
      // Caso o projeto ainda seja um cache legado sem project.json, mantém em memória durante a sessão
    }

    const set = this.fallbackProjectGrants.get(resolvedId) ?? new Set<string>();
    set.add(permissionKey);
    this.fallbackProjectGrants.set(resolvedId, set);
  }

  /**
   * Remove uma chave de permissão do projeto tanto do disco quanto do mapa em memória.
   */
  private async removeProjectGrant(permissionKey: string, projectId?: string): Promise<void> {
    const resolvedId = projectId || 'default-workspace';
    this.fallbackProjectGrants.get(resolvedId)?.delete(permissionKey);
    try {
      if (this.projectRepo && projectId) {
        await this.projectRepo.revokeProjectPermission(projectId, permissionKey);
      }
    } catch {
      // Ignora caso o projeto legado não possua project.json em disco
    }
  }
}
