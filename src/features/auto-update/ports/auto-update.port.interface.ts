import type { IAutoUpdateStatus } from '../domain/auto-update-status.interface';

/**
 * Porta de infraestrutura para integração com o atualizador automático do Electron.
 */
export interface IAutoUpdatePort {
  isPackaged(): boolean;
  configure(): void;
  checkForUpdates(): Promise<void>;
  quitAndInstall(): void;
  onStatusChange(listener: (status: IAutoUpdateStatus) => void): () => void;
}
