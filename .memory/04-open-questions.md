# Dúvidas em Aberto

Dúvidas guardadas durante a execução autônoma (o usuário estava fora da máquina). Cada uma indica a **decisão provisória** adotada, para ser confirmada ou revertida.

| # | Dúvida | Decisão provisória | Impacto |
| --- | --- | --- | --- |
| Q01 | Qual paleta é a padrão na inicialização? | `cobalt` escuro; troca em 1 clique no painel de Tema | T02 |
| Q02 | Como o `agy` chamará as ferramentas do Extract? Opções: (a) servidor **MCP local** exposto ao `agy`; (b) o modelo responde JSON estruturado de "chamadas de ferramenta" que o app executa em loop; (c) injetar catálogo no prompt e interpretar comandos. Precisa confirmar o que o `agy` instalado suporta. | Nada implementado; catálogo e motor prontos | T12 (bloqueante) |
| Q03 | Política para comandos de shell: permitir interpretadores genéricos (`powershell`, `cmd`, `node`, `python`) por chave crua? Usar allowlist inicial e/ou confirmação reforçada? | Sem restrição (**risco**; ver T13) | T13/T15 |
| Q04 | Dados de linhas devolvidos pelas ferramentas ao modelo (ex.: `table.search_cells`) devem exigir o mesmo consentimento de nuvem? | Ferramentas locais retornam dados só ao app; envio ao modelo ainda não definido | T12/T14 |
| Q05 | Migrar o cache legado (`~/.extract/cache/`) para `projects/` e abandonar o legado? | Coexistem; primeiro PDF no cache legado, PDFs adicionados em `projects/` | T11 |
| Q06 | Onde executar as ferramentas de tabela: no renderer (estado do Pinia) ou sincronizando o estado para o Main? | Stubs no Main (não funcionais) | T14 |
| Q07 | Provedor de pesquisa web: manter o HTML do DuckDuckGo ou usar API estável (com chave)? Bloquear IPs privados/localhost (SSRF)? | DuckDuckGo HTML, sem bloqueio SSRF | T16 |
| Q08 | A permissão "neste projeto" deve valer para documentos legados sem `project.json`? | Vale só em memória durante a sessão | T13 |
| Q09 | Empacotamento: instalador (ex.: `electron-builder`), ícone `.ico`, assinatura de código, atualização automática? | Não iniciado | T10 |
| Q10 | Repositório GitHub: licença, `README.md`, CI (typecheck + testes + build), proteção da branch `main`? | Sem remoto, sem README/LICENSE; `package.json` com `"private": "true"` (string) | Publicação |
| Q11 | Escopo do `@klawdyo/social` nas formatações (quais campos)? | Apenas documentado como roteiro | T06 |
| Q12 | Normalizar os 42 avisos advisory do detector de design ou atualizar o `DESIGN.md` com os tokens usados? | Mantidos como estão | T03 |
| Q13 | Perfis heurísticos de extração (`dense-columns`, `loose-alignment`) são suficientes para os PDFs reais do usuário? Precisamos de amostras (ex.: `turma3.pdf`) para ajustar | Validado só com PDFs sintéticos (`pdf-lib`) e no uso inicial do usuário | T05 |
