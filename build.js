// Gera o index.html a partir dos dados fictícios, para não repetir marcação
import { writeFileSync } from 'node:fs';

// Pessoas inventadas; os CPFs são números de teste conhecidos
const people = [
  ['Pessoa Exemplo Um', '123.456.789-09', 'um@example.com', '(00) 90000-0001'],
  ['Pessoa Exemplo Dois', '111.444.777-35', 'dois@@example', '(00) 90000-0002'],
  ['Pessoa Exemplo Três', '987.654.321-00', 'tres@example.com', '(00) 90000-0003'],
  ['Pessoa Exemplo Quatro', '123.456.789-00', 'quatro@example.com', '(00) 9000'],
];

// Colunas editáveis: tipo e rótulo
const columns = [['cpf', 'CPF'], ['email', 'E-mail'], ['phone', 'Telefone']];

// Monta uma célula editável com espaço para a mensagem de erro
const cell = ([kind, label], value, name) =>
  `<td data-label="${label}"><input data-kind="${kind}" value="${value}" aria-label="${label} de ${name}" aria-describedby="${kind}-${name.split(' ').pop()}" spellcheck="false" autocomplete="off"><small id="${kind}-${name.split(' ').pop()}"></small></td>`;

// Monta as linhas da tabela
const rows = people
  .map(([name, ...values]) => `          <tr><th scope="row">${name}</th>${values.map((v, i) => cell(columns[i], v, name)).join('')}</tr>`)
  .join('\n');

// Escreve a página completa
writeFileSync('index.html', `<!doctype html>
<!-- Página gerada por build.js: edite lá e rode npm run build -->
<html lang="pt-BR">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Rowbot: tabelas de PDF conferidas</title>
  <meta name="description" content="App para Windows que tira tabelas de PDF, Excel e CSV, confere CPF, e-mail e telefone e exporta para .xlsx.">
  <link rel="icon" href="assets/logo.svg" type="image/svg+xml">
  <link rel="stylesheet" href="style.css">
</head>
<body>
  <!-- Topo: marca e plataforma -->
  <header class="wrap top">
    <a class="brand" href="./"><img src="assets/logo.svg" alt="" width="40" height="40">Rowbot</a>
    <span>Para Windows. Ainda não está disponível para download.</span>
  </header>

  <main>
    <!-- Abertura: o que o app faz -->
    <section class="wrap intro">
      <h1>Tire a tabela do PDF e confira antes de usar</h1>
      <div>
        <p>O Rowbot lê tabelas de PDF, Excel (.xlsx) e CSV, marca CPF, e-mail e telefone que não conferem e exporta o resultado para .xlsx.</p>
        <a class="action" href="#demo">Testar a conferência</a>
      </div>
    </section>

    <!-- Demonstração interativa com dados fictícios -->
    <section class="wrap sheet" id="demo" aria-labelledby="demo-title">
      <div class="bar">
        <h2 id="demo-title">Corrija um campo marcado</h2>
        <div role="group" aria-label="Filtrar linhas">
          <button type="button" data-filter="all" aria-pressed="true" disabled>Todas</button>
          <button type="button" data-filter="bad" aria-pressed="false" disabled>Com problema</button>
          <button type="button" data-filter="good" aria-pressed="false" disabled>Válidas</button>
        </div>
      </div>
      <p id="status" role="status">A conferência precisa de JavaScript.</p>
      <table id="table">
        <thead><tr><th scope="col">Nome</th><th scope="col">CPF</th><th scope="col">E-mail</th><th scope="col">Telefone</th></tr></thead>
        <tbody>
${rows}
        </tbody>
      </table>
      <p class="note">Dados inventados. Esta página não lê arquivos: ela mostra a conferência sobre uma tabela pronta, com regras simplificadas.</p>
    </section>

    <!-- Funcionamento do app -->
    <section class="wrap split">
      <h2>Do arquivo à planilha</h2>
      <div>
        <p>Arraste um ou mais arquivos para um projeto. Em PDFs de várias páginas, o Rowbot junta a tabela e tira os cabeçalhos repetidos. No Excel, cada aba vira uma tabela.</p>
        <p>Dê dois cliques numa célula para corrigir. A alteração é salva sozinha, e você pode filtrar só as linhas com inconsistência.</p>
        <p>Na hora de exportar, escolha as colunas, a ordem delas, se vai ter cabeçalho e se entram todas as linhas ou só as válidas.</p>
        <p>PDF escaneado e imagem ainda não são lidos.</p>
      </div>
    </section>

    <!-- Privacidade, com as saídas de dados declaradas -->
    <section class="privacy">
      <div class="wrap split">
        <h2>O que sai do seu computador</h2>
        <div>
          <p>A leitura dos arquivos, a conferência e a exportação rodam na sua máquina. As cópias e o trabalho salvo ficam na pasta de dados do usuário.</p>
          <p>As exceções:</p>
          <ul>
            <li>O app consulta o GitHub ao abrir, para procurar atualização.</li>
            <li>O chat com IA é opcional e depende do agy, a ferramenta de linha de comando do Antigravity, instalada à parte. Ele recebe suas mensagens, o nome da tabela, os cabeçalhos e os resultados das ferramentas que usar, o que pode incluir o conteúdo das linhas.</li>
            <li>O agy é executado sem os próprios pedidos de permissão. O que ele faz por conta própria não passa pelo controle do&nbsp;Rowbot.</li>
            <li>Busca na web, acesso a páginas e comandos de terminal pedidos pelo chat dependem da sua autorização e podem usar a rede.</li>
          </ul>
        </div>
      </div>
    </section>
  </main>

  <!-- Rodapé -->
  <footer class="wrap">Rowbot está em desenvolvimento.</footer>
  <script type="module" src="js/demo.js"></script>
</body>
</html>
`);
