import type { ExtractPdfTablesUseCase } from '../../pdf-extraction/application/extract-pdf-tables.use-case';
import type { IProjectRepositoryPort } from '../../projects/ports/project-repository.port.interface';
import type { ILocalFilesystemPort } from '../ports/local-filesystem.port.interface';
import type { IShellCommandPort } from '../ports/shell-command.port.interface';

/**
 * Define as dependências hexagonais injetadas ao registrar as ferramentas de máquina e extração em lote.
 */
export interface IMachineAndBatchToolsDeps {
  filesystem: ILocalFilesystemPort;
  shell: IShellCommandPort;
  pdfExtractUseCase: ExtractPdfTablesUseCase;
  projectRepository: IProjectRepositoryPort;
}
