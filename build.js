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

// Monta uma célula editável estilo grade de planilha com mensagem de erro discreta
const cell = ([kind, label], value, name) =>
  `<td data-label="${label}"><div class="cell-box"><input data-kind="${kind}" value="${value}" aria-label="${label} de ${name}" aria-describedby="${kind}-${name.split(' ').pop()}" spellcheck="false" autocomplete="off"><small id="${kind}-${name.split(' ').pop()}"></small></div></td>`;

// Monta as linhas da tabela com coluna numérica estilo planilha
const rows = people
  .map(([name, ...values], idx) => `          <tr><td class="row-num" aria-hidden="true">${idx + 1}</td><th scope="row">${name}</th>${values.map((v, i) => cell(columns[i], v, name)).join('')}</tr>`)
  .join('\n');

// URLs oficiais do projeto, da loja e do Antigravity CLI
const GITHUB_URL = 'https://github.com/klawdyo/rowbot';
const MICROSOFT_STORE_URL = 'https://apps.microsoft.com/detail/46301IdeiaSoftware.Rowbot';
const ANTIGRAVITY_CLI_URL = 'https://antigravity.google/cli';

// Ícones SVG desenhados com traço uniforme para navegação, recursos e IA
const githubIcon = `<svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8Z"/></svg>`;
const storeIcon = `<svg width="15" height="15" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M1 1h6.5v6.5H1V1Zm7.5 0H15v6.5H8.5V1ZM1 8.5h6.5V15H1V8.5Zm7.5 0H15V15H8.5V8.5Z"/></svg>`;
const fileImportIcon = `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M12 18v-6"/><path d="m9 15 3-3 3 3"/></svg>`;
const gridCheckIcon = `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18"/><path d="M9 21V9"/><path d="m13 15 2 2 4-4"/></svg>`;
const exportSheetIcon = `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M8 13h8"/><path d="M8 17h5"/></svg>`;
const antigravityLogo = `<svg width="26" height="26" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 2.5 20.5 19.5h-4.2l-1.9-3.9H9.6l-1.9 3.9H3.5L12 2.5Z" stroke="currentColor" stroke-width="1.85" stroke-linejoin="round"/><path d="M7.5 13.5c2.8-2.2 6.2-2.2 9 0" stroke="#9df26b" stroke-width="1.85" stroke-linecap="round"/></svg>`;
const copyIcon = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>`;
const winMinIcon = `<svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.3" aria-hidden="true"><path d="M2 6h8"/></svg>`;
const winMaxIcon = `<svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.3" aria-hidden="true"><rect x="2.2" y="2.2" width="7.6" height="7.6" rx="1"/></svg>`;
const winCloseIcon = `<svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" aria-hidden="true"><path d="m2.5 2.5 7 7M9.5 2.5l-7 7"/></svg>`;

// Escreve a página completa
writeFileSync('index.html', `<!doctype html>
<!-- Página gerada por build.js: edite lá e rode npm run build -->
<html lang="pt-BR">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Rowbot — Tabelas de PDF conferidas e prontas para Excel</title>
  <meta name="description" content="App para Windows que extrai tabelas de PDF, Excel e CSV, confere CPF, e-mail e telefone, edita com IA via Antigravity CLI e exporta para .xlsx.">
  <link rel="icon" href="assets/logo.svg" type="image/svg+xml">
  <link rel="stylesheet" href="style.css">
</head>
<body>
  <!-- Navegação superior limpa -->
  <header class="wrap top" id="top">
    <a class="brand" href="./"><img src="assets/logo.svg" alt="" width="34" height="34"><span>Rowbot</span></a>
    <nav class="top-nav" aria-label="Navegação principal">
      <a href="#demo">Demonstração</a>
      <a href="#fluxo">Recursos</a>
      <a href="#ia">IA (Antigravity)</a>
      <a class="nav-github" href="${GITHUB_URL}" target="_blank" rel="noopener noreferrer">${githubIcon}<span>GitHub</span></a>
    </nav>
  </header>

  <main>
    <!-- Abertura centrada no produto -->
    <section class="wrap hero">
      <h1>Tire a tabela do PDF e confira antes de usar</h1>
      <p class="hero-lead">O Rowbot extrai tabelas de PDF, Excel (.xlsx) e CSV no Windows, audita CPF, e-mail e telefone, acelera ajustes com o Antigravity CLI e exporta tudo limpo para .xlsx.</p>
      <div class="hero-actions">
        <a class="action" href="#demo">
          <span>Testar a conferência</span>
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <path d="M8 3.25v9.5M8 12.75l4-4M8 12.75l-4-4" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
        </a>
        <a class="action-secondary" href="${MICROSOFT_STORE_URL}" target="_blank" rel="noopener noreferrer">
          ${storeIcon}
          <span>Baixar na Microsoft Store</span>
        </a>
      </div>
    </section>

    <!-- Janela de aplicativo Rowbot (Windows) com grade de planilha interativa -->
    <section class="wrap app-frame" id="demo" aria-labelledby="demo-title">
      <div class="app-titlebar">
        <div class="app-tabs">
          <span class="app-tab is-active">
            <img src="assets/logo.svg" alt="" width="16" height="16">
            <span>clientes-exemplo.pdf</span>
          </span>
          <span class="app-tab-meta">Windows · Processamento local</span>
        </div>
        <div class="app-win-controls" aria-hidden="true">
          <span>${winMinIcon}</span>
          <span>${winMaxIcon}</span>
          <span>${winCloseIcon}</span>
        </div>
      </div>

      <div class="app-toolbar">
        <div class="bar-heading">
          <h2 id="demo-title">Corrija um campo marcado na grade</h2>
          <p id="status" role="status">A conferência precisa de JavaScript.</p>
        </div>
        <div class="filter-group" role="group" aria-label="Filtrar linhas">
          <button type="button" data-filter="all" aria-pressed="true" disabled>Todas</button>
          <button type="button" data-filter="bad" aria-pressed="false" disabled>Com problema</button>
          <button type="button" data-filter="good" aria-pressed="false" disabled>Válidas</button>
        </div>
      </div>

      <div class="grid-scroll">
        <table id="table" class="grid-table">
          <thead>
            <tr>
              <th scope="col" class="col-num" aria-label="Linha">#</th>
              <th scope="col">Nome <span class="col-type">Texto</span></th>
              <th scope="col">CPF <span class="col-type">CPF</span></th>
              <th scope="col">E-mail <span class="col-type">E-mail</span></th>
              <th scope="col">Telefone <span class="col-type">Telefone</span></th>
            </tr>
          </thead>
          <tbody>
${rows}
          </tbody>
        </table>
      </div>

      <div class="app-statusbar">
        <span>Dados inventados para demonstração no navegador (regras simplificadas).</span>
        <span>Exportação disponível no app Windows (.xlsx)</span>
      </div>
    </section>

    <!-- Recursos com ícones reais -->
    <section class="wrap workflow" id="fluxo">
      <div class="section-head">
        <h2>Do arquivo à planilha</h2>
        <p class="section-sub">Arraste seus arquivos, revise apenas o que precisa de atenção e exporte pronto.</p>
      </div>
      <div class="flow-grid">
        <article class="flow-card">
          <h3 class="flow-heading">${fileImportIcon}<span>Importe PDF, Excel ou CSV</span></h3>
          <p>Arraste um ou mais arquivos para um projeto. Em PDFs de várias páginas, o Rowbot junta a tabela e remove cabeçalhos repetidos. No Excel, cada aba vira uma tabela.</p>
        </article>
        <article class="flow-card">
          <h3 class="flow-heading">${gridCheckIcon}<span>Audite e corrija na grade</span></h3>
          <p>CPF, e-mail e telefone fora do padrão são destacados na hora. Dê dois cliques para editar qualquer célula e filtre só as linhas com inconsistência.</p>
        </article>
        <article class="flow-card">
          <h3 class="flow-heading">${exportSheetIcon}<span>Exporte o .xlsx sob medida</span></h3>
          <p>Escolha quais colunas entram, reordene do seu jeito, defina se haverá cabeçalho e decida entre exportar todas as linhas ou apenas as válidas.</p>
        </article>
      </div>
      <p class="flow-note">Limitação atual: PDF escaneado e imagem ainda não são lidos.</p>
    </section>

    <!-- Seção dedicada à IA integrada via Antigravity CLI -->
    <section class="wrap ai-showcase" id="ia" aria-labelledby="ai-title">
      <div class="ai-copy">
        <div class="ai-brand-row">
          <span class="ai-logo-badge">${antigravityLogo}</span>
          <span class="ai-brand-name">Suporte nativo ao <strong>Antigravity CLI</strong> (<code>agy</code>)</span>
        </div>
        <h2 id="ai-title">Edite planilhas por conversa com o Antigravity CLI</h2>
        <p>O <strong>Antigravity CLI</strong> (<code>agy</code>) é a ferramenta oficial de linha de comando do Google Antigravity para rodar agentes de IA diretamente na sua máquina.</p>
        <p>Quando instalado no Windows, o Rowbot detecta os modelos e agentes disponíveis e abre um painel de chat dentro do app para padronizar nomes, limpar formatos e aplicar transformações em lote — sempre sob sua confirmação.</p>

        <div class="cli-install-box">
          <div class="cli-install-head">
            <span>Instalar o Antigravity CLI no Windows (PowerShell)</span>
            <a href="${ANTIGRAVITY_CLI_URL}" target="_blank" rel="noopener noreferrer">Site oficial do Antigravity CLI →</a>
          </div>
          <div class="cli-command-row">
            <code id="agy-install-cmd">irm https://antigravity.google/cli/install.ps1 | iex</code>
            <button type="button" class="copy-btn" id="copy-agy-btn" aria-label="Copiar comando de instalação do Antigravity CLI">
              ${copyIcon}
              <span>Copiar</span>
            </button>
          </div>
        </div>
      </div>

      <!-- Prévia visual do painel de chat no app -->
      <aside class="ai-preview" aria-label="Exemplo de uso do chat Antigravity no Rowbot">
        <div class="ai-preview-bar">
          <span class="ai-preview-title">${antigravityLogo}<span>Chat Antigravity · agy</span></span>
          <span class="ai-preview-model">Modelo selecionado sob demanda</span>
        </div>
        <div class="ai-preview-body">
          <div class="chat-msg is-user">Padronize a coluna Nome ignorando "de/da/do" e formate todos os telefones.</div>
          <div class="chat-msg is-assistant">
            <p class="chat-step">Ferramenta local aplicada: <code>table.format_column</code></p>
            <p>14 nomes padronizados e 14 telefones formatados para <code>(XX) XXXXX-XXXX</code> sem enviar os registros para fora.</p>
          </div>
          <div class="chat-msg is-permission">
            <span>Permissão solicitada apenas quando uma ferramenta acessa rede ou terminal.</span>
          </div>
        </div>
      </aside>
    </section>

    <!-- Privacidade sem link duplicado (link fica exclusivamente no rodapé) -->
    <section class="privacy" id="privacidade">
      <div class="wrap split">
        <div>
          <h2>O que sai do seu computador</h2>
          <p class="privacy-lead">A leitura dos arquivos, a conferência e a exportação rodam na sua máquina. As cópias e o trabalho salvo ficam na pasta de dados do usuário.</p>
        </div>
        <div class="privacy-list-box">
          <p class="list-lead">As exceções declaradas:</p>
          <ul>
            <li>O app consulta o GitHub ao abrir, para procurar atualização.</li>
            <li>O chat com IA é opcional e usa o Antigravity CLI (<code>agy</code>), instalado à parte. Ele recebe suas mensagens, o nome da tabela, os cabeçalhos e os resultados das ferramentas acionadas, o que pode incluir o conteúdo das linhas.</li>
            <li>O <code>agy</code> é executado sem os próprios pedidos de permissão. O que ele faz por conta própria não passa pelo controle do&nbsp;Rowbot.</li>
            <li>Busca na web, acesso a páginas e comandos de terminal pedidos pelo chat dependem da sua autorização e podem usar a rede.</li>
          </ul>
        </div>
      </div>
    </section>
  </main>

  <!-- Rodapé -->
  <footer class="wrap foot">
    <span class="foot-brand"><img src="assets/logo-muted.svg" alt="" width="24" height="24"><span>Rowbot para Windows</span></span>
    <nav class="foot-links" aria-label="Links do rodapé">
      <a href="privacidade.html">Política de Privacidade</a>
      <a href="${MICROSOFT_STORE_URL}" target="_blank" rel="noopener noreferrer">Download</a>
      <a href="${GITHUB_URL}" target="_blank" rel="noopener noreferrer">GitHub</a>
    </nav>
  </footer>
  <script type="module" src="js/demo.js"></script>
</body>
</html>
`);

// Escreve a página dedicada de Política de Privacidade (referência para a Microsoft Store)
writeFileSync('privacidade.html', `<!doctype html>
<!-- Página gerada por build.js: edite lá e rode npm run build -->
<html lang="pt-BR">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Política de Privacidade — Rowbot</title>
  <meta name="description" content="Política de Privacidade do aplicativo desktop Rowbot para Windows e da página de demonstração.">
  <link rel="icon" href="assets/logo.svg" type="image/svg+xml">
  <link rel="stylesheet" href="style.css">
</head>
<body>
  <!-- Topo: marca e navegação de retorno -->
  <header class="wrap top" id="top">
    <a class="brand" href="./"><img src="assets/logo.svg" alt="" width="40" height="40"><span>Rowbot</span></a>
    <div class="top-meta">
      <a class="top-link" href="./">Voltar ao site</a>
      <a class="top-link" href="${GITHUB_URL}" target="_blank" rel="noopener noreferrer">${githubIcon}<span>GitHub</span></a>
    </div>
  </header>

  <main class="wrap policy-main">
    <article class="sheet policy-sheet">
      <header class="policy-header">
        <h1>Política de Privacidade</h1>
        <p class="policy-updated">Última atualização: 4 de dezembro de 2026</p>
      </header>

      <section class="policy-section">
        <h2>1. Visão geral</h2>
        <p>O <strong>Rowbot</strong> é um aplicativo desktop para Windows criado para extrair tabelas de arquivos PDF, Excel (.xlsx) e CSV, conferir dados como CPF, e-mail, telefone, datas e valores numéricos e exportar o resultado para planilhas <code>.xlsx</code>.</p>
        <p>O processamento principal funciona localmente no seu computador, sem envio automático dos seus arquivos ou planilhas para servidores próprios.</p>
      </section>

      <section class="policy-section">
        <h2>2. Dados processados e armazenados localmente</h2>
        <ul>
          <li><strong>Arquivos importados e tabelas extraídas:</strong> a leitura, a validação e a exportação acontecem na sua máquina.</li>
          <li><strong>Armazenamento local:</strong> cópias dos arquivos do projeto, tabelas extraídas, estado de trabalho e preferências ficam salvos exclusivamente na pasta de dados do usuário no sistema operacional.</li>
          <li><strong>Sem telemetria própria:</strong> o Rowbot não coleta métricas de uso, rastreadores de publicidade nem perfis comportamentais.</li>
        </ul>
      </section>

      <section class="policy-section">
        <h2>3. Conexões externas opcionais ou de atualização</h2>
        <ul>
          <li><strong>Verificação de atualizações:</strong> ao iniciar, o aplicativo consulta o repositório público no GitHub (<a href="${GITHUB_URL}" target="_blank" rel="noopener noreferrer">${GITHUB_URL}</a>) para verificar se há uma versão mais recente disponível.</li>
          <li><strong>Chat com IA opcional (<code>agy</code>):</strong> o assistente de chat depende da ferramenta de linha de comando <code>agy</code> (Antigravity), instalada separadamente pelo usuário. Quando você opta por usar o chat, ele recebe suas mensagens, o nome da tabela ativa, os cabeçalhos das colunas e os resultados das ferramentas executadas — o que pode incluir conteúdo das linhas.</li>
          <li><strong>Execução do <code>agy</code>:</strong> o <code>agy</code> é executado sem os próprios pedidos de permissão; ações realizadas diretamente por ele fora das ferramentas do Rowbot não passam pelo controle do aplicativo.</li>
          <li><strong>Ferramentas de rede e máquina:</strong> buscas na web, leitura de páginas externas e comandos de terminal acionados pelo chat exigem autorização explícita do usuário (<em>uma vez</em>, <em>neste projeto</em> ou <em>nesta máquina</em>) e podem utilizar conexão de rede.</li>
        </ul>
      </section>

      <section class="policy-section">
        <h2>4. Site de demonstração</h2>
        <p>Esta página pública de apresentação e demonstração não utiliza cookies de rastreamento nem serviços de analytics de terceiros. Os campos da tabela de exemplo são validados inteiramente no seu navegador e nenhum dado digitado é enviado a servidores externos.</p>
      </section>

      <section class="policy-section">
        <h2>5. Código-fonte e contato</h2>
        <p>O código-fonte do Rowbot está disponível no repositório público <a href="${GITHUB_URL}" target="_blank" rel="noopener noreferrer">${GITHUB_URL}</a>. Dúvidas, relatos de erro ou solicitações relacionadas à privacidade podem ser abertos diretamente nas Issues do repositório.</p>
      </section>
    </article>
  </main>

  <footer class="wrap foot">
    <span class="foot-brand"><img src="assets/logo-muted.svg" alt="" width="24" height="24"><span>Rowbot para Windows</span></span>
    <nav class="foot-links" aria-label="Links do rodapé">
      <a href="./">Página inicial</a>
      <a href="${MICROSOFT_STORE_URL}" target="_blank" rel="noopener noreferrer">Download</a>
      <a href="${GITHUB_URL}" target="_blank" rel="noopener noreferrer">GitHub</a>
    </nav>
  </footer>
</body>
</html>
`);
