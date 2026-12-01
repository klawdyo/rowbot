# Decisões do Projeto

Registro das decisões tomadas (produto, arquitetura, segurança e UX). Todas ocorreram em 2026-12-01 durante a conversa de construção do projeto. "Origem" indica quem decidiu.

## Produto e escopo

| # | Decisão | Motivo | Origem |
| --- | --- | --- | --- |
| P01 | App desktop **Electron + Vue 3 + TypeScript + Pinia**, nome **Extract** | Requisito inicial | Usuário |
| P02 | Arrastar PDF com tabelas → extrair, identificar colunas de **E-mail, CPF válido e Telefone** (`validation-br`) e apontar valores inconsistentes | Requisito inicial | Usuário |
| P03 | Heurísticas para tabelas que cruzam páginas, ruído textual e múltiplas tabelas; tabelas com as mesmas colunas na mesma ordem geram consulta de mesclagem | Requisito inicial | Usuário |
| P04 | Exportar **somente `.xlsx`** (cabeçalho opcional, seleção e reordenação de colunas); `.xls` descartado | "xls não é necessário, só xlsx" | Usuário |
| P05 | Prioridade de entrega: primeiro o pipeline PDF → `.xlsx` (inclusive via CLI), telas bonitas depois | Necessidade imediata do usuário | Usuário |
| P06 | Cada PDF analisado é copiado para o cache com a extração e o estado de trabalho, mantidos para conferência e reprocessamento | Requisito inicial | Usuário |
| P07 | Dados em `~/.extract/` (`os.homedir()`), **nunca** em Documentos | Requisito explícito | Usuário |
| P08 | Um **projeto** pode conter vários PDFs (`~/.extract/projects/<id>/files/<file-id>/`) | "vários arquivos no mesmo projeto" | Usuário |
| P09 | Extração em lote por pasta, em **um projeto** ou em **projetos separados** | Pedido do usuário para o modelo localizar pasta e extrair tudo | Usuário |
| P10 | Importação de **Excel (`.xlsx`/`.xls`) e `.csv`** usando adaptadores específicos por tipo de arquivo, dividindo cada aba do Excel em uma tabela e removendo títulos/cabeçalhos para manter apenas os dados | Expandir o Extract além de PDF preservando a arquitetura hexagonal | Usuário |
| P11 | **Persistência das preferências de exportação** por tabela (`includeHeader`, `rowScope`, colunas marcadas e ordem) no `working-state.json` | Evitar retrabalho ao fechar/reabrir o painel de exportação ou o projeto | Usuário |

## Interface e experiência

| # | Decisão | Motivo | Origem |
| --- | --- | --- | --- |
| U01 | Interface inspirada no VS Code; Welcome com logo, recentes, abrir/novo e dica de arrastar | Requisito inicial | Usuário |
| U02 | Hierarquia: **Projetos como abas na Title Bar** → **Arquivos/Tabelas na Sidebar** → **abas de tabela fecháveis** (× no hover, clique do meio, marcador válido/erro, reabrir todas) | Hierarquia estava confusa | Usuário (proposta) + implementação |
| U03 | Title Bar integrada: sem menu File/Edit/View, cor acompanha o tema, logo e abas dentro dela, ícone do Extract no lugar do ícone do Electron | Feedback visual do usuário | Usuário |
| U04 | **Um único** botão de paleta; no painel, clicar diretamente na prévia **escura/clara** de cada cor aplica tema + paleta (sem "Aplicar" nem botões Claro/Escuro) | Evitar redundância | Usuário |
| U05 | Hover visível no escuro, inclusive nos botões nativos do Windows (`nativeTheme.themeSource` sincronizado) | Hover sem destaque | Usuário |
| U06 | **Exportar fica na barra da tabela** (sem botão global e sem seletor de escopo global dentro do drawer da aba) | A exportação pertence exclusivamente à tabela da aba clicada | Usuário |
| U12 | **Drawer Unificado (`BaseDrawer.vue`) com animação** + **Toasts temporários** no canto inferior direito + animações no chat e no feedback de processamento | Evitar deslocamento de layout pelos avisos e centralizar UI com feedback visual claro | Usuário |
| U07 | Gavetas começam em `top: 40px` para não colidir com os controles nativos | Sobreposição observada | Implementação |
| U08 | Chat estilo Antigravity: usuário à direita, sistema como pílula central, ações do modelo como **cadeia de pensamento** (etapas Local × Nuvem) | Chat estava indistinto | Usuário |
| U09 | Botão de Ajuda `?` (e `F1`) abre índice pesquisável gerado do registro de ferramentas, com exemplos clicáveis e gestão de permissões | Pedido do usuário | Usuário |
| U10 | `/impeccable` é obrigatório em toda tela/componente (craft-floor: sem *kickers*, sem emoji como ícone, sem borda colorida lateral > 1px, sem texto em gradiente, contraste AA, monoespaçado só para código/chaves) | Regra pétrea | Usuário |
| U11 | Logo: 4 opções monocromáticas com gradientes sutis e fundo transparente (cobalto, esmeralda, índigo, âmbar), cada uma para fundo claro e escuro | Pedido do usuário | Usuário |

## Dados e privacidade

| # | Decisão | Motivo | Origem |
| --- | --- | --- | --- |
| D01 | **Valor interno imutável**: formatação (`mask`, `raw`, `redact`, `normalize`, `title-case-ptbr`, `original`) é só **projeção de exibição/exportação** (`displayFormat`); `row.cells` só muda por edição explícita | Bug: ofuscar CPFs sobrescreveu o valor e invalidou 69 linhas | Usuário |
| D02 | Padronizações (CPF, telefone, e-mail minúsculo, nome PT-BR ignorando de/da/do/dos…) são **ferramentas determinísticas locais**; dados sensíveis não vão ao modelo | Privacidade e determinismo | Usuário |
| D03 | Corrigir valores corrompidos (precisa do modelo) exige **cartão de consentimento de nuvem** explícito | Dados pessoais | Usuário + implementação |
| D04 | Correções inline devem refletir no arquivo extraído (`working-state.json`) | Ponto de atenção do usuário | Usuário |
| D05 | Roteiro futuro: `@klawdyo/social` (biblioteca do usuário) como extensão de formatadores | Mencionado nas specs | Usuário |
| D06 | **Classificação semântica sempre por análise da coluna inteira** (não por célula isolada): se a maioria passa no DV de CPF, tende a CPF; se quase todos os valores são telefone, prevalece Telefone mesmo que algum número coincida com DV de CPF | Desempate realista entre CPF e Telefone de 11 dígitos | Usuário |

## Agente, ferramentas e permissões

| # | Decisão | Motivo | Origem |
| --- | --- | --- | --- |
| A01 | Integração via CLI `agy` com `--dangerously-skip-permissions` | Requisito | Usuário |
| A02 | **Nenhum agente pré-selecionado**; lista sob demanda (`agy agents`, com fallback `agy models`) | Requisito | Usuário |
| A03 | O app **fornece ferramentas** ao modelo (tabelas, cache, projetos, arquivos, shell, web) e as documenta no Índice de Ajuda | Pedido do usuário | Usuário |
| A04 | **Permissão crua com confirmação reforçada na raiz do comando**: a chave é a ferramenta ou o **comando base** (`shell:ls`), sem reperguntar ao trocar parâmetros; comandos/interpretadores sensíveis usam confirmação reforçada | Evitar perguntas repetidas por parâmetro mantendo proteção em comandos críticos | Usuário |
| A08 | **Protocolo `agy` ↔ ferramentas por JSON estruturado** | Integração direta com a CLI `agy` sem servidor MCP externo | Usuário |
| A05 | `machine` em `~/.extract/permissions.json`; `project` em `project.json` do projeto | Persistência por escopo | Implementação |
| A06 | Registro de ferramentas é a **fonte única** (catálogo para o modelo e para o Índice de Ajuda, sem lista duplicada) | Consistência | Implementação |
| A07 | `web.search` (DuckDuckGo HTML) e `web.fetch` (apenas http/https, texto sanitizado) protegidos por permissão crua | Pesquisa na internet pedida | Usuário |

## Engenharia

| # | Decisão | Motivo | Origem |
| --- | --- | --- | --- |
| E01 | **Arquitetura hexagonal** (portas e adaptadores), **organização por features**, **nunca MVC**; **TDD** em regras de negócio | Regra pétrea | Usuário |
| E02 | Estado no **Pinia**; renderer acessa o backend somente por `IAppGatewayPort` (adaptador IPC no Electron, adaptador em memória no preview web) | Isolamento | Implementação |
| E03 | Interfaces em `*.interface.ts` com prefixo `I`; identificadores em inglês; comentários/specs/artefatos em PT-BR; comentário no topo de **toda** função e nos fluxos internos de código novo | Regra pétrea | Usuário |
| E04 | Pacotes sempre via `npm install <pacote>` (última versão); nunca editar versões no `package.json` | Regra pétrea | Usuário |
| E05 | Versionamento: inicia em `0.0.0`; Conventional Commits; `fix:` +patch; `feat:` +minor e zera patch; um `feat:` por incremento; **nunca** breaking change; `docs:`/`test:`/`chore:` não alteram versão | Regra pétrea | Usuário |
| E06 | Extração de PDF com `pdfjs-dist`; escrita de planilha com `exceljs`; bundle do Electron via Vite/Rolldown (`scripts/build-electron.mjs`) | Escolha técnica | Implementação |
| E07 | Escrita de JSON de estado sempre **atômica** (arquivo temporário + rename) | Evitar corrupção | Implementação |
| E08 | Em dúvida durante ausência do usuário: seguir adiante com a decisão reversível e registrar a dúvida (ver `04-open-questions.md`) | Instrução do usuário | Usuário |
