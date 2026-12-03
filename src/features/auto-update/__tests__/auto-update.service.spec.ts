import { describe, expect, it, vi } from 'vitest';
import { AutoUpdateService } from '../application/auto-update.service';
import type { IAutoUpdateStatus } from '../domain/auto-update-status.interface';
import type { IAutoUpdatePort } from '../ports/auto-update.port.interface';

/**
 * Cria um dublê em memória da porta de auto-update para validar regras de atualização sem Electron real.
 */
function createFakeAutoUpdatePort(packaged: boolean): {
  port: IAutoUpdatePort;
  emitStatus: (status: IAutoUpdateStatus) => void;
} {
  let listener: ((status: IAutoUpdateStatus) => void) | null = null;
  const port: IAutoUpdatePort = {
    isPackaged: () => packaged,
    configure: vi.fn(),
    checkForUpdates: vi.fn(async () => undefined),
    quitAndInstall: vi.fn(),
    onStatusChange: (cb) => {
      listener = cb;
      return () => {
        listener = null;
      };
    },
  };

  return {
    port,
    emitStatus: (status: IAutoUpdateStatus) => {
      listener?.(status);
    },
  };
}

describe('AutoUpdateService (Rowbot Auto-Update)', () => {
  it('skips update checks when running unpackaged in development', async () => {
    const { port } = createFakeAutoUpdatePort(false);
    const service = new AutoUpdateService(port);

    const result = await service.checkForUpdates();

    expect(result.checked).toBe(false);
    expect(port.configure).not.toHaveBeenCalled();
    expect(port.checkForUpdates).not.toHaveBeenCalled();
  });

  it('checks for updates when packaged and only allows quitAndInstall after download completes', async () => {
    const { port, emitStatus } = createFakeAutoUpdatePort(true);
    const service = new AutoUpdateService(port);
    const observed: IAutoUpdateStatus[] = [];
    service.subscribe((status) => observed.push(status));

    const result = await service.checkForUpdates();
    expect(result.checked).toBe(true);
    expect(port.configure).toHaveBeenCalledTimes(1);
    expect(port.checkForUpdates).toHaveBeenCalledTimes(1);

    // Antes de concluir o download, instalar não deve reiniciar o app
    expect(service.installDownloadedUpdate()).toBe(false);
    expect(port.quitAndInstall).not.toHaveBeenCalled();

    // Após concluir o download, deve permitir reiniciar e instalar
    emitStatus({ state: 'downloaded', version: '0.31.0', message: 'Atualização pronta.' });
    expect(observed.at(-1)?.state).toBe('downloaded');
    expect(service.installDownloadedUpdate()).toBe(true);
    expect(port.quitAndInstall).toHaveBeenCalledTimes(1);
  });
});
