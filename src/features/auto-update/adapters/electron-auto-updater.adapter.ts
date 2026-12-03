import { app } from 'electron';
import electronUpdaterPkg from 'electron-updater';
import type { IAutoUpdateStatus } from '../domain/auto-update-status.interface';
import type { IAutoUpdatePort } from '../ports/auto-update.port.interface';

const { autoUpdater } = electronUpdaterPkg;

/**
 * Adaptador de atualização automática baseado em electron-updater para instaladores NSIS/GitHub Releases.
 */
export class ElectronAutoUpdaterAdapter implements IAutoUpdatePort {
  private readonly listeners = new Set<(status: IAutoUpdateStatus) => void>();
  private initialized = false;

  /**
   * Informa se o aplicativo está sendo executado a partir de um pacote compilado de produção.
   */
  public isPackaged(): boolean {
    return app.isPackaged;
  }

  /**
   * Configura o comportamento automático de download e conecta os eventos do electron-updater.
   */
  public configure(): void {
    // Evita registrar múltiplos listeners caso configure seja chamado novamente
    if (this.initialized) {
      return;
    }
    this.initialized = true;

    // Baixa atualizações em segundo plano e aplica automaticamente ao encerrar ou reiniciar
    autoUpdater.autoDownload = true;
    autoUpdater.autoInstallOnAppQuit = true;

    autoUpdater.on('checking-for-update', () => {
      this.emit({ state: 'checking', message: 'Verificando atualizações...' });
    });

    autoUpdater.on('update-available', (info) => {
      this.emit({
        state: 'available',
        version: info.version,
        message: `Nova versão ${info.version} disponível. Baixando em segundo plano...`,
      });
    });

    autoUpdater.on('download-progress', (progress) => {
      this.emit({
        state: 'downloading',
        progressPercent: Math.round(progress.percent),
        message: `Baixando atualização (${Math.round(progress.percent)}%)...`,
      });
    });

    autoUpdater.on('update-downloaded', (info) => {
      this.emit({
        state: 'downloaded',
        version: info.version,
        progressPercent: 100,
        message: `Rowbot ${info.version} pronto para instalar.`,
      });
    });

    autoUpdater.on('update-not-available', () => {
      this.emit({
        state: 'not-available',
        message: 'O Rowbot já está na versão mais recente.',
      });
    });

    autoUpdater.on('error', (error) => {
      this.emit({
        state: 'error',
        message: error?.message || 'Erro ao verificar atualizações.',
      });
    });
  }

  /**
   * Inicia a verificação remota de atualizações no provedor configurado (GitHub Releases).
   */
  public async checkForUpdates(): Promise<void> {
    await autoUpdater.checkForUpdates();
  }

  /**
   * Encerra o aplicativo e executa o instalador da atualização já baixada.
   */
  public quitAndInstall(): void {
    autoUpdater.quitAndInstall();
  }

  /**
   * Registra um ouvinte para receber mudanças de status do atualizador.
   */
  public onStatusChange(listener: (status: IAutoUpdateStatus) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  /**
   * Notifica todos os ouvintes locais sobre uma transição de estado do auto-updater.
   */
  private emit(status: IAutoUpdateStatus): void {
    for (const listener of this.listeners) {
      listener(status);
    }
  }
}
