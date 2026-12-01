import type { IToolRegistryPort } from '../../agent-tools/ports/tool-registry.port.interface';
import type { HeuristicProfile } from '../../pdf-extraction/domain/pdf-token.interface';
import { extractShellPermissionKeys } from '../../permissions/domain/permission-key.extractor';
import type { IExtractProjectSummary } from '../../projects/domain/extract-project.interface';
import type { IMachineAndBatchToolsDeps } from './machine-and-batch-tools-deps.interface';

/**
 * Extrai o nome base de um caminho de arquivo ou pasta de forma independente de sistema operacional.
 */
function getPathBaseName(targetPath: string, stripExtension = false): string {
  // Normaliza separadores Windows/POSIX e obtém o último segmento não vazio
  const segments = targetPath.replace(/[\\/]+$/, '').split(/[\\/]/);
  const rawName = segments[segments.length - 1] ?? targetPath;
  if (!stripExtension) {
    return rawName;
  }
  return rawName.replace(/\.[^.]+$/, '');
}

/**
 * Extrai o nome da pasta pai de um caminho de arquivo de forma independente de sistema operacional.
 */
function getParentFolderName(targetPath: string): string {
  // Obtém o penúltimo segmento do caminho como nome amigável padrão de projeto
  const segments = targetPath.replace(/[\\/]+$/, '').split(/[\\/]/);
  return segments.length >= 2 ? segments[segments.length - 2] : 'Projeto PDF';
}

/**
 * Registra no catálogo central as ferramentas de sistema de arquivos, terminal com chave crua e extração em lote de pastas.
 */
export function registerMachineAndBatchTools(
  registry: IToolRegistryPort,
  deps: IMachineAndBatchToolsDeps,
): void {
  // 1. Listagem de pasta local (permissão crua: fs.list_directory)
  registry.register<{ directoryPath: string }>({
    id: 'fs.list_directory',
    title: 'Listar arquivos de diretório',
    category: 'machine-fs',
    privacy: 'machine-action',
    description: 'Lista arquivos e subpastas existentes em um diretório local da máquina.',
    requiresPermission: true,
    permissionKeyHint: 'fs.list_directory',
    parameters: [
      { name: 'directoryPath', type: 'string', required: true, description: 'Caminho completo da pasta.' },
    ],
    examplePrompts: ['Listar os arquivos dentro da pasta Downloads'],
    formatActionPreview: (args) => `Listar diretório "${String(args.directoryPath)}"`,
    execute: async (args) => {
      const entries = await deps.filesystem.listDirectory(String(args.directoryPath));
      return {
        ok: true,
        status: 'executed',
        summary: `${entries.length} item(ns) encontrado(s) em ${String(args.directoryPath)}.`,
        stepLabel: `fs.list_directory (${entries.length} itens)`,
        data: entries,
      };
    },
  });

  // 2. Busca de arquivos por extensão ou nome (permissão crua: fs.find_files)
  registry.register<{
    directoryPath: string;
    extension?: string;
    nameContains?: string;
    recursive?: boolean;
  }>({
    id: 'fs.find_files',
    title: 'Localizar arquivos em pasta',
    category: 'machine-fs',
    privacy: 'machine-action',
    description:
      'Localiza arquivos em uma pasta da máquina filtrando por extensão (ex.: .pdf) e trecho do nome.',
    requiresPermission: true,
    permissionKeyHint: 'fs.find_files',
    parameters: [
      { name: 'directoryPath', type: 'string', required: true, description: 'Pasta inicial da busca.' },
      { name: 'extension', type: 'string', required: false, description: 'Extensão desejada (ex.: .pdf).' },
      { name: 'nameContains', type: 'string', required: false, description: 'Trecho obrigatório no nome do arquivo.' },
      { name: 'recursive', type: 'boolean', required: false, description: 'Buscar em subpastas (padrão false).' },
    ],
    examplePrompts: [
      'Encontrar todos os arquivos PDF com "folha" no nome na pasta Relatórios',
      'Localizar PDFs recursivamente na pasta Documentos/Editais',
    ],
    formatActionPreview: (args) =>
      `Localizar arquivos em "${String(args.directoryPath)}"${args.extension ? ` (${String(args.extension)})` : ''}`,
    execute: async (args) => {
      const files = await deps.filesystem.findFiles(String(args.directoryPath), {
        extension: args.extension ? String(args.extension) : undefined,
        nameContains: args.nameContains ? String(args.nameContains) : undefined,
        recursive: Boolean(args.recursive),
      });
      return {
        ok: true,
        status: 'executed',
        summary: `${files.length} arquivo(s) localizado(s) em ${String(args.directoryPath)}.`,
        stepLabel: `fs.find_files (${files.length} arquivos)`,
        data: files,
      };
    },
  });

  // 3. Pesquisa textual dentro de arquivos locais (permissão crua: fs.search_in_files)
  registry.register<{ directoryPath: string; query: string; extension?: string }>({
    id: 'fs.search_in_files',
    title: 'Pesquisar texto em arquivos',
    category: 'machine-fs',
    privacy: 'machine-action',
    description: 'Pesquisa ocorrências de texto dentro de arquivos em uma pasta local.',
    requiresPermission: true,
    permissionKeyHint: 'fs.search_in_files',
    parameters: [
      { name: 'directoryPath', type: 'string', required: true, description: 'Pasta onde pesquisar.' },
      { name: 'query', type: 'string', required: true, description: 'Texto a localizar.' },
      { name: 'extension', type: 'string', required: false, description: 'Extensão opcional (ex.: .csv, .txt).' },
    ],
    examplePrompts: ['Procurar menções a "Natal-Central" nos arquivos CSV da pasta'],
    formatActionPreview: (args) =>
      `Pesquisar "${String(args.query)}" em "${String(args.directoryPath)}"`,
    execute: async (args) => {
      const hits = await deps.filesystem.searchInFiles(
        String(args.directoryPath),
        String(args.query),
        { extension: args.extension ? String(args.extension) : undefined },
      );
      return {
        ok: true,
        status: 'executed',
        summary: `${hits.length} ocorrência(s) de "${String(args.query)}" encontrada(s).`,
        stepLabel: `fs.search_in_files (${hits.length})`,
        data: hits,
      };
    },
  });

  // 4. Metadados de arquivo ou diretório (permissão crua: fs.stat_file)
  registry.register<{ targetPath: string }>({
    id: 'fs.stat_file',
    title: 'Consultar metadados de caminho',
    category: 'machine-fs',
    privacy: 'machine-action',
    description: 'Verifica se um arquivo ou pasta existe na máquina, seu tamanho e data de modificação.',
    requiresPermission: true,
    permissionKeyHint: 'fs.stat_file',
    parameters: [
      { name: 'targetPath', type: 'string', required: true, description: 'Caminho completo do arquivo ou pasta.' },
    ],
    examplePrompts: ['Verificar se o arquivo C:\\Relatorios\\turma3.pdf existe'],
    formatActionPreview: (args) => `Consultar metadados de "${String(args.targetPath)}"`,
    execute: async (args) => {
      const info = await deps.filesystem.statFile(String(args.targetPath));
      return {
        ok: true,
        status: 'executed',
        summary: info.exists
          ? `${info.fullPath} encontrado (${info.isDirectory ? 'diretório' : `${info.sizeBytes} bytes`}).`
          : `${info.fullPath} não existe.`,
        stepLabel: `fs.stat_file (${info.exists ? 'existe' : 'ausente'})`,
        data: info,
      };
    },
  });

  // 5. Execução de comando de terminal com chave CRUA baseada apenas no comando base (ex.: shell:ls)
  registry.register<{ command: string; cwd?: string }>({
    id: 'shell.run_command',
    title: 'Executar comando no terminal',
    category: 'machine-fs',
    privacy: 'machine-action',
    description:
      'Executa um comando no terminal local. A permissão é concedida pela chave crua do comando base (ex.: aprovar shell:ls libera ls, ls -l e ls "pasta").',
    requiresPermission: true,
    permissionKeyHint: 'shell:<comando-base>',
    parameters: [
      { name: 'command', type: 'string', required: true, description: 'Comando completo a executar.' },
      { name: 'cwd', type: 'string', required: false, description: 'Diretório de trabalho opcional.' },
    ],
    examplePrompts: ['Listar os PDFs da pasta atual via terminal'],
    resolvePermissionKeys: (args) => extractShellPermissionKeys(String(args.command ?? '')),
    formatActionPreview: (args) => String(args.command ?? ''),
    execute: async (args) => {
      const result = await deps.shell.runCommand(String(args.command), {
        cwd: args.cwd ? String(args.cwd) : undefined,
      });
      return {
        ok: result.exitCode === 0 && !result.timedOut,
        status: result.exitCode === 0 && !result.timedOut ? 'executed' : 'error',
        summary:
          result.exitCode === 0
            ? `Comando concluído com código 0 (${result.stdout.split(/\r?\n/).filter(Boolean).length} linha(s) de saída).`
            : `Comando finalizou com código ${result.exitCode}: ${result.stderr || result.stdout}`,
        stepLabel: `shell.run_command (exit ${result.exitCode})`,
        data: result,
      };
    },
  });

  // 6. Anexação em lote de múltiplos PDFs a um único projeto existente ou novo
  registry.register<{ projectId?: string; projectName?: string; filePaths: string[] }>({
    id: 'project.add_pdf_files',
    title: 'Adicionar PDFs a um projeto',
    category: 'project-cache',
    privacy: 'machine-action',
    description:
      'Extrai uma lista de arquivos PDF da máquina e adiciona todos dentro de um único projeto multi-PDF.',
    requiresPermission: true,
    permissionKeyHint: 'project.add_pdf_files',
    parameters: [
      { name: 'filePaths', type: 'string[]', required: true, description: 'Lista de caminhos absolutos de PDFs.' },
      { name: 'projectId', type: 'string', required: false, description: 'ID de projeto existente (opcional).' },
      { name: 'projectName', type: 'string', required: false, description: 'Nome caso crie um novo projeto.' },
    ],
    examplePrompts: ['Adicionar os PDFs turma1.pdf e turma2.pdf ao projeto atual'],
    formatActionPreview: (args) =>
      `Extrair ${Array.isArray(args.filePaths) ? args.filePaths.length : 0} PDF(s) para um projeto`,
    execute: async (args) => {
      const pdfPaths = Array.isArray(args.filePaths) ? args.filePaths.map(String) : [];
      if (pdfPaths.length === 0) {
        return {
          ok: false,
          status: 'error',
          summary: 'Nenhum caminho de PDF foi informado em filePaths.',
          stepLabel: 'Lista de PDFs vazia',
        };
      }

      let resolvedProjectId = args.projectId ? String(args.projectId) : '';
      if (!resolvedProjectId) {
        const created = await deps.projectRepository.createProject(
          args.projectName ? String(args.projectName) : getParentFolderName(pdfPaths[0]),
        );
        resolvedProjectId = created.summary.projectId;
      }

      let finalSummary: IExtractProjectSummary | null = null;
      for (const pdfPath of pdfPaths) {
        const extraction = await deps.pdfExtractUseCase.executeFromPath(pdfPath, 'standard');
        const { project } = await deps.projectRepository.addPdfFileToProject(
          resolvedProjectId,
          pdfPath,
          extraction,
        );
        finalSummary = project.summary;
      }

      return {
        ok: true,
        status: 'executed',
        summary: `${pdfPaths.length} PDF(s) extraído(s) e salvo(s) no projeto "${finalSummary?.name}".`,
        stepLabel: `project.add_pdf_files (${pdfPaths.length} PDFs)`,
        data: finalSummary,
      };
    },
  });

  // 7. Extração em lote de uma pasta inteira (em projetos separados OU no mesmo projeto)
  registry.register<{
    directoryPath: string;
    mode: 'separate-projects' | 'single-project';
    projectName?: string;
    nameContains?: string;
    recursive?: boolean;
    profile?: HeuristicProfile;
  }>({
    id: 'project.batch_extract_folder',
    title: 'Extrair todos os PDFs de uma pasta em lote',
    category: 'machine-fs',
    privacy: 'machine-action',
    description:
      'Localiza e filtra todos os PDFs de uma pasta da máquina e extrai automaticamente em projetos separados ou agrupados em um único projeto.',
    requiresPermission: true,
    permissionKeyHint: 'project.batch_extract_folder',
    parameters: [
      { name: 'directoryPath', type: 'string', required: true, description: 'Caminho da pasta com os PDFs.' },
      {
        name: 'mode',
        type: 'string',
        required: true,
        description: '"separate-projects" (1 projeto por PDF) ou "single-project" (todos juntos).',
      },
      { name: 'projectName', type: 'string', required: false, description: 'Nome do projeto quando mode=single-project.' },
      { name: 'nameContains', type: 'string', required: false, description: 'Filtro opcional no nome do arquivo PDF.' },
      { name: 'recursive', type: 'boolean', required: false, description: 'Incluir subpastas (padrão false).' },
      { name: 'profile', type: 'string', required: false, description: 'Perfil heurístico (padrão standard).' },
    ],
    examplePrompts: [
      'Pegar todos os PDFs da pasta C:\\Relatorios e extrair em projetos diferentes',
      'Extrair todos os PDFs da pasta Editais dentro de um único projeto chamado Editais 2026',
    ],
    formatActionPreview: (args) =>
      `Extrair em lote PDFs de "${String(args.directoryPath)}" (${args.mode === 'single-project' ? 'mesmo projeto' : 'projetos separados'})`,
    execute: async (args) => {
      const directoryPath = String(args.directoryPath);
      const profile = (args.profile as HeuristicProfile) ?? 'standard';
      const pdfPaths = await deps.filesystem.findFiles(directoryPath, {
        extension: '.pdf',
        nameContains: args.nameContains ? String(args.nameContains) : undefined,
        recursive: Boolean(args.recursive),
      });

      if (pdfPaths.length === 0) {
        return {
          ok: false,
          status: 'error',
          summary: `Nenhum arquivo .pdf encontrado em "${directoryPath}".`,
          stepLabel: 'Nenhum PDF localizado',
        };
      }

      const createdProjects: IExtractProjectSummary[] = [];

      // Modo A: Todos os PDFs consolidados em um único projeto multi-arquivo
      if (args.mode === 'single-project') {
        const baseName = args.projectName ? String(args.projectName) : getPathBaseName(directoryPath);
        const container = await deps.projectRepository.createProject(baseName);
        let latestSummary = container.summary;

        for (const pdfPath of pdfPaths) {
          const extraction = await deps.pdfExtractUseCase.executeFromPath(pdfPath, profile);
          const { project } = await deps.projectRepository.addPdfFileToProject(
            container.summary.projectId,
            pdfPath,
            extraction,
          );
          latestSummary = project.summary;
        }
        createdProjects.push(latestSummary);
      } else {
        // Modo B: Cada PDF gera um projeto independente em ~/.extract/projects/
        for (const pdfPath of pdfPaths) {
          const projectTitle = getPathBaseName(pdfPath, true);
          const created = await deps.projectRepository.createProject(projectTitle);
          const extraction = await deps.pdfExtractUseCase.executeFromPath(pdfPath, profile);
          const { project } = await deps.projectRepository.addPdfFileToProject(
            created.summary.projectId,
            pdfPath,
            extraction,
          );
          createdProjects.push(project.summary);
        }
      }

      return {
        ok: true,
        status: 'executed',
        summary: `${pdfPaths.length} PDF(s) extraído(s) em ${createdProjects.length} projeto(s) salvo(s) em ~/.extract/projects/.`,
        stepLabel: `project.batch_extract_folder (${pdfPaths.length} PDFs → ${createdProjects.length} projeto(s))`,
        data: {
          mode: args.mode,
          extractedPdfCount: pdfPaths.length,
          projects: createdProjects,
        },
      };
    },
  });
}
