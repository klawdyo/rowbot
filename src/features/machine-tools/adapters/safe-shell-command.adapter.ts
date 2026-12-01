import { exec } from 'node:child_process';
import type {
  IShellCommandPort,
  IShellCommandResult,
} from '../ports/shell-command.port.interface';

/**
 * Executa comandos de terminal autorizados pela política crua com timeout e limite de saída em memória.
 */
export class SafeShellCommandAdapter implements IShellCommandPort {
  /**
   * Executa o comando no shell do sistema operacional retornando stdout/stderr truncados com segurança.
   */
  public async runCommand(
    command: string,
    options?: { cwd?: string; timeoutMs?: number },
  ): Promise<IShellCommandResult> {
    // Limita tempo máximo e buffer para impedir travamento do processo principal do Electron
    const timeoutMs = options?.timeoutMs ?? 20_000;

    return new Promise<IShellCommandResult>((resolve) => {
      exec(
        command,
        {
          cwd: options?.cwd,
          timeout: timeoutMs,
          maxBuffer: 1024 * 1024,
          windowsHide: true,
        },
        (error, stdout, stderr) => {
          const exitCode = error && typeof error.code === 'number' ? error.code : error ? 1 : 0;
          const timedOut = Boolean(error && error.killed);
          resolve({
            command,
            exitCode,
            stdout: String(stdout ?? '').trim().slice(0, 16_000),
            stderr: String(stderr ?? '').trim().slice(0, 8_000),
            timedOut,
          });
        },
      );
    });
  }
}
