/**
 * Representa o estado atual do ciclo de atualização automática do Rowbot.
 */
export type AutoUpdateState =
  | 'idle'
  | 'checking'
  | 'available'
  | 'downloading'
  | 'downloaded'
  | 'not-available'
  | 'error';

/**
 * Descreve o status detalhado de verificação, download e prontidão de atualização do aplicativo.
 */
export interface IAutoUpdateStatus {
  state: AutoUpdateState;
  version?: string;
  progressPercent?: number;
  message?: string;
}
