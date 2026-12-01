/**
 * Representa a saída capturada de um comando executado no terminal local.
 */
export interface IShellCommandResult {
  command: string;
  exitCode: number;
  stdout: string;
  stderr: string;
  timedOut: boolean;
}

/**
 * Define a porta hexagonal de execução controlada de comandos no terminal local.
 */
export interface IShellCommandPort {
  runCommand(command: string, options?: { cwd?: string; timeoutMs?: number }): Promise<IShellCommandResult>;
}
