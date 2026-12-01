import type { IStoredPermissionEntry } from '../domain/permission-rule.interface';

/**
 * Define a porta de persistência para permissões no escopo global da máquina (~/.extract/permissions.json).
 */
export interface IPermissionRepositoryPort {
  listMachinePermissions(): Promise<IStoredPermissionEntry[]>;
  grantMachinePermission(permissionKey: string): Promise<IStoredPermissionEntry[]>;
  revokeMachinePermission(permissionKey: string): Promise<IStoredPermissionEntry[]>;
}
