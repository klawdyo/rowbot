import type { IAutoUpdateStatus } from '../domain/auto-update-status.interface';
import type { IAutoUpdatePort } from '../ports/auto-update.port.interface';

/**
 * Orquestra verificação, acompanhamento de download e instalação de atualizações do Rowbot.
 */
export class AutoUpdateService {
  private readonly port: IAutoUpdatePort;
  private readonly listeners = new Set<(status: IAutoUpdateStatus) => void>();
  private configured = false;
  private currentStatus: IAutoUpdateStatus = { state: 'idle' };

  /**
   * Inicializa o serviço conectando os eventos emitidos pela porta de atualização.
   */
  constructor(port: IAutoUpdatePort) {
    this.port = port;
    // Propaga mudanças de estado do adaptador para todos os assinantes interessados
    this.port.onStatusChange((status) => {
      this.currentStatus = status;
      for (const listener of this.listeners) {
        listener(status);
      }
    });
  }

  /**
   * Retorna o último status conhecido do ciclo de atualização automática.
   */
  public getStatus(): IAutoUpdateStatus {
    return this.currentStatus;
  }

  /**
   * Registra um observador para receber atualizações de estado em tempo real.
   */
  public subscribe(listener: (status: IAutoUpdateStatus) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  /**
   * Dispara a verificação de novas versões quando o aplicativo estiver rodando empacotado.
   */
  public async checkForUpdates(): Promise<{ checked: boolean; status: IAutoUpdateStatus }> {
    // Em modo de desenvolvimento (não empacotado), evita consultar releases remotas
    if (!this.port.isPackaged()) {
      return { checked: false, status: this.currentStatus };
    }

    // Garante que o adaptador esteja configurado apenas uma vez antes da primeira consulta
    if (!this.configured) {
      this.port.configure();
      this.configured = true;
    }

    await this.port.checkForUpdates();
    return { checked: true, status: this.currentStatus };
  }

  /**
   * Reinicia o aplicativo e instala a atualização quando o pacote já tiver sido baixado.
   */
  public installDownloadedUpdate(): boolean {
    // Impede reinicialização acidental caso nenhuma atualização esteja pronta no disco
    if (this.currentStatus.state !== 'downloaded') {
      return false;
    }

    this.port.quitAndInstall();
    return true;
  }
}
