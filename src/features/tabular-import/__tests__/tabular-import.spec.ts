import ExcelJS from 'exceljs';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CsvTabularReaderAdapter } from '../adapters/csv-tabular-reader.adapter';
import { ExcelTabularReaderAdapter } from '../adapters/excel-tabular-reader.adapter';
import { IngestTabularFileUseCase } from '../application/ingest-tabular-file.use-case';
import type { ITabularFileReaderPort } from '../ports/tabular-file-reader.port.interface';

describe('Tabular Import Adapters & Use Case (T20)', () => {
  const tempDirs: string[] = [];

  afterEach(async () => {
    for (const dir of tempDirs.splice(0)) {
      await rm(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 });
    }
  });

  it('lê múltiplas abas .xlsx, descarta títulos decorativos, mantém apenas dados e detecta compatibilidade', async () => {
    const tempDir = await mkdtemp(path.join(os.tmpdir(), 'extract-t20-xlsx-'));
    tempDirs.push(tempDir);
    const xlsxPath = path.join(tempDir, 'folha-multi-aba.xlsx');

    const workbook = new ExcelJS.Workbook();
    // Aba 1 com título decorativo mesclado, linha em branco, cabeçalho e 2 linhas de dados
    const sheet1 = workbook.addWorksheet('Campus Natal');
    sheet1.mergeCells('A1:D1');
    sheet1.getCell('A1').value = 'RELATÓRIO OFICIAL DE SERVIDORES 2026';
    sheet1.addRow([]);
    sheet1.addRow(['Nome Completo', 'CPF', 'E-mail', 'Telefone']);
    sheet1.addRow(['Ana Paula Costa', '01234567899', 'ana.costa@ifrn.edu.br', '(84) 99912-3456']);
    sheet1.addRow(['Bruno Silva', '52998224725', 'bruno@invalido', '(84) 98765-4321']);

    // Aba 2 com mesma estrutura de colunas (deve gerar candidato de unificação)
    const sheet2 = workbook.addWorksheet('Campus Mossoró');
    sheet2.addRow(['Nome Completo', 'CPF', 'E-mail', 'Telefone']);
    sheet2.addRow(['Carla Mendes', '11144477735', 'carla@ifrn.edu.br', '(84) 99123-4567']);

    await workbook.xlsx.writeFile(xlsxPath);

    const adapter = new ExcelTabularReaderAdapter();
    expect(adapter.canHandle('.xlsx')).toBe(true);
    const result = await adapter.readTables(xlsxPath);

    // Cada aba vira uma tabela separada, contendo apenas as linhas de dados (sem título nem cabeçalho)
    expect(result.tables).toHaveLength(2);
    expect(result.tables[0].name).toBe('Campus Natal');
    expect(result.tables[0].columns.map((c) => c.header)).toEqual([
      'Nome Completo',
      'CPF',
      'E-mail',
      'Telefone',
    ]);
    expect(result.tables[0].rows).toHaveLength(2);
    // Preserva zero à esquerda no CPF
    expect(result.tables[0].rows[0].cells[result.tables[0].columns[1].id]).toBe('01234567899');
    // Audita inconsistências automaticamente (01234567899 inválido e bruno@invalido)
    expect(result.tables[0].issues.length).toBeGreaterThanOrEqual(2);

    // Detecta compatibilidade entre Campus Natal e Campus Mossoró
    expect(result.mergeCandidates).toHaveLength(1);
    expect(result.mergeCandidates[0].tableIds).toHaveLength(2);
  });

  it('lê CSV com ponto e vírgula, BOM UTF-8, aspas e linhas de título pré-tabela', async () => {
    const tempDir = await mkdtemp(path.join(os.tmpdir(), 'extract-t20-csv-'));
    tempDirs.push(tempDir);
    const csvPath = path.join(tempDir, 'contatos-bom.csv');

    const csvContent =
      '\uFEFFRelatório Exportado em 2026\n' +
      'Nome;CPF;E-mail\n' +
      '"Silva, João";52998224725;joao@ifrn.edu.br\n' +
      '"Souza, Maria";12345678900;maria@ifrn.edu.br\n';
    await writeFile(csvPath, csvContent, 'utf-8');

    const adapter = new CsvTabularReaderAdapter();
    expect(adapter.canHandle('.csv')).toBe(true);
    const result = await adapter.readTables(csvPath);

    expect(result.tables).toHaveLength(1);
    expect(result.tables[0].columns.map((c) => c.header)).toEqual(['Nome', 'CPF', 'E-mail']);
    expect(result.tables[0].rows).toHaveLength(2);
    expect(result.tables[0].rows[0].cells[result.tables[0].columns[0].id]).toBe('Silva, João');
    expect(result.tables[0].issues).toHaveLength(1); // CPF 12345678900 inválido
  });

  it('lê CSV sem cabeçalho com vírgula e classifica colunas automaticamente', async () => {
    const tempDir = await mkdtemp(path.join(os.tmpdir(), 'extract-t20-csv-noheader-'));
    tempDirs.push(tempDir);
    const csvPath = path.join(tempDir, 'sem-cabecalho.csv');

    const csvContent =
      '52998224725,ana@ifrn.edu.br,(84) 99912-3456\n' +
      '11144477735,bia@ifrn.edu.br,(84) 98765-4321\n';
    await writeFile(csvPath, csvContent, 'utf-8');

    const adapter = new CsvTabularReaderAdapter();
    const result = await adapter.readTables(csvPath);

    expect(result.tables[0].columns.map((c) => c.header)).toEqual([
      'Coluna 1',
      'Coluna 2',
      'Coluna 3',
    ]);
    expect(result.tables[0].columns.map((c) => c.semanticType)).toEqual([
      'cpf',
      'email',
      'phone',
    ]);
    expect(result.tables[0].rows).toHaveLength(2);
  });

  it('IngestTabularFileUseCase roteia pela extensão e rejeita formato não suportado', async () => {
    const mockPdfReader: ITabularFileReaderPort = {
      canHandle: (ext) => ext === '.pdf',
      readTables: vi.fn(async () => ({
        tables: [],
        diagnostics: {
          totalPages: 1,
          repeatedHeadersRemoved: 0,
          discardedTextBlocks: 0,
          heuristicProfile: 'standard' as const,
        },
        mergeCandidates: [],
      })),
    };

    const useCase = new IngestTabularFileUseCase([
      mockPdfReader,
      new ExcelTabularReaderAdapter(),
      new CsvTabularReaderAdapter(),
    ]);

    await useCase.executeFromPath('C:\\dados\\teste.pdf', 'standard');
    expect(mockPdfReader.readTables).toHaveBeenCalledTimes(1);

    await expect(useCase.executeFromPath('C:\\dados\\notas.txt')).rejects.toThrow(/não suportado/i);
  });
});
