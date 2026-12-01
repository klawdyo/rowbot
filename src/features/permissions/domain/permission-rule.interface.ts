/**
 * Define os quatro desfechos de decisão do usuário para uma solicitação de permissão crua.
 */
export type PermissionGrantScope = 'once' | 'project' | 'machine';

/**
 * Define todas as respostas possíveis no cartão de aprovação de permissão do chat.
 */
export type PermissionDecision = PermissionGrantScope | 'deny';

/**
 * Representa uma entrada auditável de permissão aprovada em ~/.extract/permissions.json.
 */
export interface IStoredPermissionEntry {
  permissionKey: string;
  grantedAt: string;
}

/**
 * Consolida todas as permissões ativas nos três escopos para exibição na UI de Ajuda e Permissões.
 */
export interface IPermissionSnapshot {
  machineKeys: string[];
  projectKeys: string[];
  onceKeys: string[];
}
