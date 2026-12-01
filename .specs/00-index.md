# Índice Mestre de Especificações — Extract

Bem-vindo ao diretório `.specs/` do aplicativo desktop **Extract** (TypeScript + Electron + Vue + Pinia).
Este conjunto de documentos define integralmente os requisitos funcionais, não funcionais, regras de negócio, arquitetura, integrações e critérios de qualidade.

## Mapa de Documentos

1. **[01 — Regras Pétreas, Versionamento e Padrões](./01-iron-rules-and-versioning.md)**
   - Regras invioláveis de UI (`/impeccable`), instalação de pacotes (`npm install`), versionamento semântico cronológico (`0.0.0`), nomenclatura de código/interfaces e obrigatoriedade de comentários.
2. **[02 — Arquitetura Hexagonal, Features, Pinia e TDD](./02-architecture-and-features.md)**
   - Estrutura completa de pastas baseada em features (sem MVC), isolamento de domínio via Ports & Adapters, fronteira Electron Main / Preload / Renderer, gerenciamento de estado com Pinia e pirâmide TDD.
3. **[03 — Extração de Tabelas em PDF e Heurísticas](./03-pdf-extraction-heuristics.md)**
   - Pipeline de análise geométrica/textual de PDF, reconstrução de tabelas multi-página, descarte de textos externos (cabeçalhos/rodapés/parágrafos), detecção de múltiplas tabelas e consulta de compatibilidade para mesclagem ou visualização múltipla.
4. **[04 — Detecção Semântica de Colunas e Validação (`validation-br`)](./04-column-detection-and-validation.md)**
   - Identificação automática das colunas de **Email**, **CPF válido** (`validation-br`) e **Telefone brasileiro**, cálculo de confiança, marcação de células inconsistentes e fluxo de correção/filtro.
5. **[05 — Cache Local e Persistência na Pasta do Usuário](./05-cache-and-storage.md)**
   - Estrutura de diretórios em `~/.extract/` (fora de `Documentos`), cópia preservada do PDF original, persistência dos dados extraídos/editados, histórico de recentes e reprocessamento.
6. **[06 — Exportação de Planilhas `.xls` e `.xlsx`](./06-xls-export.md)**
   - Geração de arquivos `.xls` (BIFF8) e `.xlsx` válidos, opção com/sem cabeçalho, seleção de colunas, reordenação (drag-and-drop e teclado) e preservação de tipos (ex.: zeros à esquerda em CPF/telefone).
7. **[07 — Integração com Antigravity CLI (`agy`) e Painel de Chat](./07-antigravity-agent-chat.md)**
   - Painel inferior estilo VS Code, descoberta dinâmica de agentes via `agy agents` (com fallback para agente padrão e `agy models`), execução com `--dangerously-skip-permissions` e aplicação controlada de alterações na tabela.
8. **[08 — Interface estilo VS Code, Logo e Validação `/impeccable`](./08-ui-ux-and-branding.md)**
   - Especificação detalhada das telas em Vue (Welcome, Workspace de Extração, Exportação, Chat Inferior), diretrizes da logo monocromática com variantes claro/escuro e protocolo de validação `/impeccable`.
9. **[09 — Catálogo de Ferramentas do Modelo, Permissões Cruas, Projetos Multi-PDF e Índice de Ajuda](./09-agent-tools-permissions-and-help.md)**
   - Evolução de projetos para múltiplos PDFs, catálogo unificado de ferramentas expostas ao modelo (tabelas/dados, projetos/cache `~/.extract/`, arquivos na máquina e pesquisa web), motor de permissões por comando/ferramenta base (`once` / `project` / `machine`) e botão/painel de Ajuda embutido.

## Ordem de Execução do Projeto

1. Especificações completas (`AGENTS.md`, `CLAUDE.md`, `PRODUCT.md`, `.specs/`) + inicialização do Git em `0.0.0`.
2. Criação das opções de logo em formato de ícone (1 cor + gradientes sutis, fundo transparente, variantes claro e escuro).
3. Criação das telas iniciais em Vue (com Pinia, estrutura por features e validação obrigatória com `/impeccable`) para aprovação visual do usuário.
4. Quebra completa das especificações em tarefas rastreáveis no diretório `.tasks/` com índice em `.tasks/00-manifest.md`.
5. Implementação incremental orientada a TDD seguindo o grafo de dependências em `.tasks/00-manifest.md`.
