import ExcelJS from 'exceljs';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { PDFDocument, StandardFonts } from 'pdf-lib';

/**
 * Gera o PDF 01: relatório multi-página com cabeçalho institucional repetido, ruído textual e duas tabelas compatíveis.
 */
async function generateMultipageServersPdf(outputPath: string): Promise<void> {
  const pdfDoc = await PDFDocument.create();
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);

  const drawRow = (
    page: ReturnType<PDFDocument['addPage']>,
    y: number,
    cols: [string, string, string, string],
  ) => {
    page.drawText(cols[0], { x: 40, y, size: 9.5, font });
    page.drawText(cols[1], { x: 185, y, size: 9.5, font });
    page.drawText(cols[2], { x: 295, y, size: 9.5, font });
    page.drawText(cols[3], { x: 455, y, size: 9.5, font });
  };

  // Página 1 com título institucional, parágrafo solto e primeira parte da tabela
  const page1 = pdfDoc.addPage([595, 842]);
  page1.drawText('RELATORIO INSTITUCIONAL DE SERVIDORES — 2026', { x: 40, y: 810, size: 10, font });
  page1.drawText(
    'Este paragrafo introdutorio explica o levantamento e nao faz parte da tabela abaixo.',
    { x: 40, y: 750, size: 10, font },
  );
  drawRow(page1, 690, ['Nome', 'CPF', 'E-mail', 'Telefone']);
  drawRow(page1, 668, ['Ana Beatriz', '529.982.247-25', 'ana@ifrn.edu.br', '(84) 99812-4410']);
  drawRow(page1, 646, ['Bruno Medeiros', '111.444.777-35', 'bruno@ifrn.edu.br', '(84) 98765-3301']);
  drawRow(page1, 624, ['Camila Duarte', '123.456.789-00', 'camila@ifrn.edu.br', '(84) 99104-7788']);
  page1.drawText('Pagina 1 de 2', { x: 260, y: 24, size: 9, font });

  // Página 2 com continuação e segunda tabela compatível
  const page2 = pdfDoc.addPage([595, 842]);
  page2.drawText('RELATORIO INSTITUCIONAL DE SERVIDORES — 2026', { x: 40, y: 810, size: 10, font });
  drawRow(page2, 740, ['Nome', 'CPF', 'E-mail', 'Telefone']);
  drawRow(page2, 718, ['Diego Ferreira', '714.287.938-60', 'diego@@invalido', '(84) 99600-1122']);
  drawRow(page2, 696, ['Elaine Moura', '390.533.447-05', 'elaine@ifrn.edu.br', '(84) 9821']);
  page2.drawText(
    'Tabela complementar independente para testar deteccao de unificacao.',
    { x: 40, y: 615, size: 10, font },
  );
  drawRow(page2, 565, ['Nome', 'CPF', 'E-mail', 'Telefone']);
  drawRow(page2, 543, ['Gabriela Pinheiro', '529.982.247-25', 'gabriela@ifrn.edu.br', '(84) 99920-8100']);
  drawRow(page2, 521, ['Heitor Lopes', '111.444.777-35', 'heitor@ifrn.edu.br', '(84) 98834-1902']);
  page2.drawText('Pagina 2 de 2', { x: 260, y: 24, size: 9, font });

  const bytes = await pdfDoc.save();
  await writeFile(outputPath, bytes);
}

/**
 * Gera o PDF 02: lista simples sem cabeçalho explícito com DDI +55 e CPFs com zero à esquerda.
 */
async function generateHeaderlessPdf(outputPath: string): Promise<void> {
  const pdfDoc = await PDFDocument.create();
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const page = pdfDoc.addPage([595, 842]);

  const rows: Array<[string, string, string]> = [
    ['01234567890', 'contato1@empresa.com.br', '+55 (84) 99912-3456'],
    ['52998224725', 'contato2@empresa.com.br', '+55 (11) 98765-4321'],
    ['01234567899', 'invalido_email', '+55 (84) 912'],
  ];

  rows.forEach((cols, idx) => {
    const y = 760 - idx * 24;
    page.drawText(cols[0], { x: 45, y, size: 10, font });
    page.drawText(cols[1], { x: 180, y, size: 10, font });
    page.drawText(cols[2], { x: 380, y, size: 10, font });
  });

  await writeFile(outputPath, await pdfDoc.save());
}

/**
 * Gera o PDF 03: duas tabelas distintas (Contatos e Unidades) em uma única página densa.
 */
async function generateDenseTwoTablesPdf(outputPath: string): Promise<void> {
  const pdfDoc = await PDFDocument.create();
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const page = pdfDoc.addPage([595, 842]);

  page.drawText('CADASTRO DE FORNECEDORES', { x: 40, y: 790, size: 11, font });
  const t1: Array<[string, string, string]> = [
    ['Razao Social', 'E-mail', 'Telefone'],
    ['Alpha Servicos Ltda', 'financeiro@alpha.com.br', '(84) 3211-4000'],
    ['Beta Suprimentos ME', 'contato@beta.com.br', '(84) 99444-1122'],
  ];
  t1.forEach((cols, idx) => {
    const y = 745 - idx * 20;
    page.drawText(cols[0], { x: 40, y, size: 9.5, font });
    page.drawText(cols[1], { x: 230, y, size: 9.5, font });
    page.drawText(cols[2], { x: 430, y, size: 9.5, font });
  });

  page.drawText('RESUMO DE UNIDADES', { x: 40, y: 650, size: 11, font });
  const t2: Array<[string, string]> = [
    ['Campus', 'Responsavel'],
    ['Natal-Central', 'Maria Clara'],
    ['Parnamirim', 'Joao Pedro'],
  ];
  t2.forEach((cols, idx) => {
    const y = 615 - idx * 20;
    page.drawText(cols[0], { x: 40, y, size: 9.5, font });
    page.drawText(cols[1], { x: 240, y, size: 9.5, font });
  });

  await writeFile(outputPath, await pdfDoc.save());
}

/**
 * Gera os arquivos Excel (.xlsx) variados para testar múltiplas abas, títulos mesclados e células limpas.
 */
async function generateExcelSamples(outputDir: string): Promise<void> {
  // 04: Múltiplas abas com título decorativo mesclado e duas abas compatíveis
  const wbMulti = new ExcelJS.Workbook();
  const s1 = wbMulti.addWorksheet('Campus Natal');
  s1.mergeCells('A1:D1');
  s1.getCell('A1').value = 'RELATÓRIO OFICIAL DE SERVIDORES 2026';
  s1.addRow([]);
  s1.addRow(['Nome Completo', 'CPF', 'E-mail', 'Telefone']);
  s1.addRow(['Ana Paula Costa', '01234567890', 'ana.costa@ifrn.edu.br', '(84) 99912-3456']);
  s1.addRow(['Bruno Silva', '01234567899', 'bruno@invalido', '(84) 98765-4321']);

  const s2 = wbMulti.addWorksheet('Campus Mossoro');
  s2.addRow(['Nome Completo', 'CPF', 'E-mail', 'Telefone']);
  s2.addRow(['Carla Mendes', '52998224725', 'carla@ifrn.edu.br', '(84) 99123-4567']);
  s2.addRow(['Daniel Souza', '11144477735', 'daniel@ifrn.edu.br', '(84) 9821']);

  const s3 = wbMulti.addWorksheet('Totais');
  s3.addRow(['Unidade', 'Quantidade']);
  s3.addRow(['Natal', 2]);
  s3.addRow(['Mossoró', 2]);
  await wbMulti.xlsx.writeFile(path.join(outputDir, '04-multi-aba-com-titulos.xlsx'));

  // 05: Planilha limpa com telefones +55 e CPFs com zero à esquerda
  const wbClean = new ExcelJS.Workbook();
  const sc = wbClean.addWorksheet('Contatos');
  sc.addRow(['Responsável', 'CPF', 'Telefone', 'E-mail']);
  sc.addRow(['Helena Souza', '01234567890', '+55 (84) 99912-3456', 'helena@ifrn.edu.br']);
  sc.addRow(['Igor Lima', '52998224725', '+55 (11) 98765-4321', 'igor@ifrn.edu.br']);
  sc.addRow(['Júlia Alves', '12345678900', '+55 (84) 98111-2233', 'julia@@ifrn']);
  await wbClean.xlsx.writeFile(path.join(outputDir, '05-planilha-limpa-ddi55.xlsx'));
}

/**
 * Gera os arquivos CSV variados (vírgula, ponto e vírgula com BOM + título, e sem cabeçalho).
 */
async function generateCsvSamples(outputDir: string): Promise<void> {
  // 06: Vírgula UTF-8 com campos entre aspas
  await writeFile(
    path.join(outputDir, '06-padrao-virgula-utf8.csv'),
    'Nome,CPF,E-mail,Telefone\n' +
      '"Silva, João",52998224725,joao@ifrn.edu.br,(84) 99912-3456\n' +
      '"Souza, Maria",11144477735,maria@ifrn.edu.br,(84) 98765-4321\n' +
      '"Oliveira, Pedro",12345678900,pedro@invalido,(84) 991\n',
    'utf-8',
  );

  // 07: Ponto e vírgula com BOM UTF-8 e linhas de título pré-tabela
  await writeFile(
    path.join(outputDir, '07-ponto-virgula-bom-titulo.csv'),
    '\uFEFFSistema de Gestão — Exportação 2026\n' +
      'Gerado em: 01/12/2026\n' +
      'Nome;CPF;E-mail;Telefone\n' +
      'Lucas Andrade;529.982.247-25;lucas@ifrn.edu.br;+55 (84) 99912-3456\n' +
      'Mariana Costa;01234567899;mariana@ifrn.edu.br;(84) 98888-7777\n',
    'utf-8',
  );

  // 08: CSV sem cabeçalho com detecção automática
  await writeFile(
    path.join(outputDir, '08-sem-cabecalho.csv'),
    '52998224725,ana@ifrn.edu.br,(84) 99912-3456\n' +
      '11144477735,bia@ifrn.edu.br,(84) 98765-4321\n' +
      '12345678900,carlos@@invalido,(84) 912\n',
    'utf-8',
  );
}

/**
 * Gera todos os arquivos de teste (PDF, Excel e CSV) na pasta test-samples/.
 */
async function main(): Promise<void> {
  const outputDir = path.resolve(process.cwd(), 'test-samples');
  await mkdir(outputDir, { recursive: true });

  await generateMultipageServersPdf(path.join(outputDir, '01-servidores-multipagina.pdf'));
  await generateHeaderlessPdf(path.join(outputDir, '02-fornecedores-sem-cabecalho.pdf'));
  await generateDenseTwoTablesPdf(path.join(outputDir, '03-lista-densa-duas-tabelas.pdf'));
  await generateExcelSamples(outputDir);
  await generateCsvSamples(outputDir);

  console.log(`Arquivos de teste gerados com sucesso em: ${outputDir}`);
}

void main();
