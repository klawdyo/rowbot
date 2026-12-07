# 09 — Catálogo de Ferramentas do Modelo, Permissões Cruas, Projetos Multi-PDF e Índice de Ajuda

Este documento especifica a plataforma de **ferramentas expostas pelo Extract ao modelo (`agy`)**, o modelo evoluído de **Projetos com múltiplos arquivos PDF**, o **motor de permissões granulares por ferramenta/comando base** (sem pedir confirmação repetida para cada argumento) e o **Índice de Ajuda embutido no aplicativo**.

---

## 1. Evolução do Conceito de Projeto (Múltiplos Arquivos PDF por Projeto)

Para suportar fluxos reais em lote (como *"acesse a pasta X, filtre os PDFs de 2026 e extraia tudo neste projeto"* ou *"crie um projeto separado para cada PDF da pasta"*), a hierarquia de dados do Extract evolui para **3 níveis explícitos**:

1. **Nível 1 — Projetos (`IExtractProject`)** — abas na **Title Bar**:
   - Um projeto possui nome, metadados, lista de arquivos PDF vinculados e suas próprias regras de permissão de ferramentas.
   - O usuário pode manter vários projetos abertos simultaneamente na Title Bar e fechar qualquer um (hover `×` ou clique do scroll).
2. **Nível 2 — Arquivos do Projeto (`IProjectPdfFile`)** — **Barra Lateral (Sidebar)** escopada ao projeto ativo:
   - Lista todos os arquivos PDF importados para **este** projeto (copiados em `~/.extract/projects/<project-id>/files/<file-id>/original.pdf`), com marcador de status (validado vs. inconsistências) e suas tabelas extraídas aninhadas.
3. **Nível 3 — Tabelas (`IExtractedTable`)** — **Abas de Tabela** no editor principal:
   - Cada aba exibe a tabela aberta, sua origem (arquivo PDF e intervalo de páginas), marcador de status, botão `×` no hover e fechamento via clique do scroll.

### Estrutura em `~/.extract/` (fora de `Documentos`)
```text
~/.extract/
├── settings.json                       # Tema, logo e preferências globais
├── permissions.json                    # Permissões aprovadas no escopo "máquina" (machine)
├── projects-index.json                 # Catálogo rápido de projetos para a tela Welcome
└── projects/
    └── <project-id>/
        ├── project.json                # Nome, arquivos vinculados e permissões no escopo "projeto"
        └── files/
            └── <file-id>/
                ├── original.pdf        # Cópia imutável do PDF original
                ├── meta.json           # Hash SHA-256, origem, perfil heurístico
                ├── extracted.json      # Resultado bruto da extração
                └── working-state.json  # Estado editado/formatado pelo usuário ou ferramentas
```

---

## 2. Arquitetura Hexagonal do Catálogo de Ferramentas

Toda ferramenta exposta ao modelo é descrita por um contrato único (`IToolDefinition` em `tool-definition.interface.ts`), registrado no `IToolRegistryPort`:

- **Fonte única da verdade**: o mesmo registro de metadados (`id`, `category`, `title`, `description`, `examplesPtBr`, `inputSchema`, `privacyLevel: 'local-only' | 'reads-machine' | 'network' | 'sends-pii'`, `permissionKey`, `defaultPolicy`) alimenta:
  1. A lista de ferramentas fornecidas ao modelo (`agy` via servidor MCP local embutido ou protocolo estruturado de tool-calling).
  2. O **Motor de Permissões (`PermissionPolicyService`)**.
  3. O **Índice de Ajuda no aplicativo** (garantindo documentação sempre 100% sincronizada com o código).

---

## 3. Catálogo Oficial de Ferramentas Expostas ao Modelo

### 3.1 Manipulação Determinística de Tabelas e Dados (`local-only` · zero envio de PII)
| Ferramenta (`id`) | Responsabilidade |
| --- | --- |
| `table.format_column` | Formata coluna via Value-Objects locais (`cpf`: `mask\|raw\|redact`; `phone`: `mask\|mask-country\|raw\|redact`; `email`: `normalize\|redact`; `name`: `title-case-ptbr`; futuro `@klawdyo/social`: `username\|url`). |
| `table.set_column_type` | Altera o tipo semântico de uma coluna (`Texto`, `Nome`, `E-mail`, `CPF`, `Telefone`) e regera imediatamente a validação. |
| `table.reorder_columns` | Reordena colunas na tabela ou na configuração de exportação. |
| `table.sort_rows` | Ordena linhas por uma ou mais colunas (crescente/decrescente, numérica ou alfabética PT-BR). |
| `table.filter_rows` | Filtra linhas na visualização por status (`all`, `issues`, `valid`) ou expressão textual. |
| `table.search_cells` | Busca ocorrências textuais ou padrões em tabelas do projeto ativo sem expor linhas desnecessárias. |
| `table.rename_column` | Renomeia cabeçalho de coluna persistindo em `working-state.json`. |
| `table.add_column` | Adiciona uma nova coluna determinística na posição solicitada (início, fim, antes, depois ou índice). |
| `table.remove_column` | Remove uma coluna por ID ou cabeçalho, limpando células, preferências de exportação e reauditando a tabela. |
| `table.merge_compatible_tables` | Unifica tabelas com mesma assinatura de colunas na mesma ordem. |
| `table.update_cells` | Aplica alterações pontuais de células com revalidação imediata e persistência. |
| `table.export_xlsx` | Exporta tabela(s) para `.xlsx` válido (com/sem cabeçalho, seleção/ordem de colunas e preservação de zeros à esquerda). |

### 3.2 Projetos, Banco Local e Cache (`~/.extract/`)
| Ferramenta (`id`) | Responsabilidade |
| --- | --- |
| `project.list` | Lista projetos existentes em `~/.extract/projects-index.json` com seus totais de arquivos, tabelas e inconsistências. |
| `project.create` | Cria um novo projeto vazio ou já inicializado com arquivos PDF. |
| `project.open` | Abre um projeto existente como aba na Title Bar. |
| `project.add_pdf_files` | Importa um ou mais PDFs para dentro de um projeto existente, extraindo tabelas e salvando cópia no cache. |
| `project.batch_extract_folder` | Recebe um diretório (e filtros opcionais como glob/nome), localiza PDFs e extrai tudo **em um único projeto** OU **criando um projeto separado para cada PDF**, conforme pedido pelo usuário. |
| `cache.inspect_diagnostics` | Retorna diagnóstico das heurísticas aplicadas a um PDF (páginas lidas, cabeçalhos removidos, blocos de texto ignorados). |
| `cache.reprocess_file` | Reprocessa `original.pdf` do cache usando outro perfil heurístico (`standard`, `dense-columns`, `loose-alignment`). |

### 3.3 Ações na Máquina Local e Sistema de Arquivos (`reads-machine`)
| Ferramenta (`id`) | Responsabilidade |
| --- | --- |
| `fs.list_directory` | Lista arquivos e subdiretórios de uma pasta na máquina (com filtro opcional por extensão como `.pdf`). |
| `fs.find_files` | Pesquisa recursivamente arquivos na máquina por nome, glob ou extensão. |
| `fs.search_in_files` | Busca texto dentro de arquivos em um diretório escolhido. |
| `fs.stat_file` | Consulta metadados de arquivo (tamanho, datas, tipo) sem ler dados sensíveis desnecessariamente. |
| `shell.run_command` | Executa comando de leitura/inspeção aprovado pela **chave crua do comando base** (ex.: `shell:ls`, `shell:dir`). |

### 3.4 Pesquisa na Internet (`network`)
| Ferramenta (`id`) | Responsabilidade |
| --- | --- |
| `web.search` | Realiza busca pública na internet para consultar regras, códigos ou referências solicitadas pelo usuário. |
| `web.fetch` | Lê o conteúdo público de uma URL específica solicitada pelo usuário ou modelo. |

---

## 4. Motor de Permissões "Cruas" (Por Ferramenta / Comando Base + 3 Escopos)

Para eliminar a fadiga de aprovação repetitiva (onde aprovar `ls` ainda força reaprovação para `ls -l` e `ls 'pasta'`), o Extract normaliza toda solicitação para uma **chave crua de permissão (`permissionKey`)**:

- **Para ferramentas nativas do app**: a chave é o próprio `tool.id` (ex.: `fs.list_directory`, `project.batch_extract_folder`, `web.search`) — **nunca** inclui caminhos, flags ou argumentos variáveis.
- **Para comandos de shell (`shell.run_command`)**: a chave é extraída apenas do **executável/comando base** em minúsculas (`shell:ls`, `shell:dir`, `shell:find`), ignorando argumentos e flags (`-l`, `-la`, `'asd'`). Operadores de encadeamento (`&&`, `||`, `;`, `|`, redirecionamento `>`) são analisados comando a comando para impedir elevação oculta.

### Escopos de Aprovação Disponíveis no Cartão de Confirmação
Quando o modelo invoca uma `permissionKey` ainda não autorizada, o chat exibe um cartão compacto com o comando/ferramenta solicitada e 4 escolhas claras:
1. **Permitir uma vez (`once`)**: autoriza somente esta invocação atual (não persiste).
2. **Permitir neste projeto (`project`)**: grava `permissionKey` em `~/.extract/projects/<project-id>/project.json`; qualquer nova chamada dessa ferramenta/comando base dentro deste projeto roda direto.
3. **Permitir na máquina (`machine`)**: grava `permissionKey` em `~/.extract/permissions.json`; vale globalmente para todos os projetos do usuário nesta máquina.
4. **Negar (`deny`)**: recusa a execução e informa o modelo sem executar nada.

### Separação Obrigatória de Privacidade (PII na Nuvem)
- Aprovar uma ferramenta local (ex.: `fs.list_directory` ou `table.format_column`) **nunca** autoriza envio silencioso de dados pessoais (`CPF`, `E-mail`, `Telefone`, `Nome`) para a nuvem do modelo.
- Qualquer ação que precise enviar células reais de uma tabela para a nuvem continua exigindo confirmação explícita pelo **Gate de Consentimento em Nuvem** descrito em [`.specs/07-antigravity-agent-chat.md`](./07-antigravity-agent-chat.md).

---

## 5. Botão de Ajuda e Índice Interativo de Ferramentas no App

- **Acesso**: botão **`Ajuda`** (ícone `?`) fixo na Title Bar e/ou Activity Bar (além de atalho `F1`).
- **Conteúdo do Painel de Ajuda (`ToolsHelpDrawer.vue`)**:
  - Campo de busca instantânea por nome, categoria ou exemplo de uso.
  - Abas ou filtros por categoria: **Tabelas & Formatação**, **Projetos & Cache**, **Arquivos & Máquina**, **Pesquisa Web** e **Minhas Permissões**.
  - Cada item do índice exibe:
    - Nome amigável e identificador técnico da ferramenta (`fs.list_directory`, `table.format_column`, etc.).
    - Explicação clara em PT-BR do que ela faz.
    - Exemplos reais de frases que o usuário pode digitar no chat (com botão **"Copiar exemplo"** ou **"Testar no chat"**).
    - Selo de privacidade (**100% Local**, **Acesso à Máquina** ou **Acesso à Internet**).
    - Status da permissão atual (`Perguntar sempre`, `Permitida neste projeto`, `Permitida na máquina`) com controle direto para **alterar ou revogar**.
- **Validação obrigatória**: o painel de Ajuda e o cartão de Permissões devem ser validados integralmente com `/impeccable`.
