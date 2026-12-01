# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Electron + TypeScript + Vue + Pinia + Vite + Vitest + `validation-br` (Arquitetura Hexagonal / Ports & Adapters organizada por features, TDD, sem MVC).

## Users

Usuários técnicos e operacionais de desktop (Windows/macOS/Linux) que recebem documentos PDF contendo tabelas de cadastro, listas ou relatórios multi-página (frequentemente misturados com cabeçalhos, rodapés e textos livres) e precisam extrair, auditar inconsistências de Email, CPF e Telefone, ajustar dados com apoio de agente local e exportar planilhas XLS/XLSX limpas.

## Product Purpose

**Extract** transforma PDFs tabulares complexos e multi-página em planilhas auditadas e prontas para uso. O sucesso significa arrastar um PDF para a janela, receber a tabela limpa com colunas de Email, CPF e Telefone identificadas e validadas automaticamente, corrigir ou filtrar inconsistências (manualmente ou via agente `agy`), manter um histórico reprocessável em cache local (`~/.extract/`) e exportar um arquivo `.xls` ou `.xlsx` exatamente com as colunas e ordem desejadas.

## Positioning

Diferente de conversores online genéricos de PDF para Excel, o **Extract** roda 100% localmente em um workbench desktop inspirado no VS Code: aplica heurísticas multi-página e de agrupamento de tabelas compatíveis, audita automaticamente colunas brasileiras críticas (CPF via `validation-br`, Email e Telefone) destacando células divergentes linha a linha, guarda cópia original + dados extraídos em cache na pasta do usuário (`~/.extract/`) para conferência/reprocessamento e embute um painel inferior de chat conectado ao Antigravity CLI (`agy --dangerously-skip-permissions`) para transformações sob demanda na tabela.

## Operating Context

- Ambiente desktop local (Electron), uso recorrente durante conferência de listas, auditoria cadastral e preparação de planilhas.
- Arquivos PDF variam de 1 a dezenas de páginas, podendo conter textos fora da tabela, cabeçalhos repetidos entre páginas e múltiplas tabelas no mesmo arquivo.
- Armazenamento persistente exclusivamente sob a pasta home do usuário (`~/.extract/`), nunca dentro da pasta `Documentos`.
- Integração local com a CLI `agy` instalada na máquina do usuário, com seleção explícita de agente/modelo sob demanda (nenhum agente ativo inicialmente).

## Capabilities and Constraints

- Extração de tabelas de PDF por drag-and-drop ou seletor de arquivo, com heurísticas para continuidade multi-página, remoção de ruído textual e detecção/mesclagem de múltiplas tabelas com mesma assinatura de colunas.
- Identificação automática de colunas contendo Email, CPF válido (`validation-br`) e Telefone brasileiro, com marcação visual imediata de qualquer célula fora do padrão dentro dessas colunas.
- Exportação para `.xls` (BIFF8) e `.xlsx` (OpenXML) válidos, com opção de incluir/omitir cabeçalho, selecionar colunas e reordená-las.
- Cache local em `~/.extract/` mantendo o PDF original copiado e os dados extraídos para consulta histórica e reprocessamento.
- Painel inferior de chat com Antigravity CLI (`agy --dangerously-skip-permissions`); lista agentes via `agy agents` com fallback para agente padrão/modelos via `agy models` quando não houver agentes customizados instalados.
- Tema claro e tema escuro completos.
- Decisão pendente confirmada pelo usuário: escolha final da paleta monocromática da logo (apresentar múltiplas opções cromáticas em versões claro/escuro para aprovação junto às telas).

## Brand Commitments

- Nome do produto: **Extract**.
- Referência estrutural de workbench: **Visual Studio Code** (tela inicial com logo, bloco Start, lista Recent, convite explícito de drag-and-drop, sidebar/explorer de cache e tabelas, painel inferior recolhível de chat).
- Logo: formato de ícone, 1 cor com no máximo gradientes sutis, fundo transparente, com variantes dedicadas para fundo claro e fundo escuro.

## Evidence on Hand

- Captura de referência da tela Welcome do Visual Studio Code fornecida pelo usuário.
- Ambiente local verificado: Node `v24.21.0`, npm `12.2.3`, `agy.exe` instalado em `AppData\Local\agy\bin\agy.exe` (`agy agents` vazio; `agy models` retorna 15 modelos disponíveis), pacote `validation-br` disponível no npm.
- Dados de demonstração nas telas iniciais de aprovação são ilustrativos (rotulados como dados de demonstração até a integração com PDFs reais).

## Product Principles

1. **Clareza operacional imediata**: o usuário sabe onde arrastar o PDF, o que foi extraído, quais células falharam na validação e como exportar sem descobrir comandos ocultos.
2. **Auditabilidade preservada**: o PDF original nunca é perdido; cache local em `~/.extract/` permite conferir origem e reprocessar heurísticas a qualquer momento.
3. **Familiaridade de IDE, zero ornamentação gratuita**: herda a ergonomia produtiva do VS Code (abas, barra lateral, painel inferior, barra de status) com precisão tipográfica e densidade limpa para dados tabulares.
4. **Automação sob controle explícito**: heurísticas de mesclagem de tabelas e alterações pelo agente `agy` sempre deixam claro o estado atual e permitem conferência antes da exportação.

## Accessibility & Inclusion

- Navegação completa por teclado (inclui reordenação de colunas na exportação sem depender exclusivamente de drag-and-drop).
- Contraste WCAG AA mínimo em temas claro e escuro, especialmente nos estados semânticos de validação (válido, inválido, aviso).
- Estados de erro e inconsistência nunca comunicados apenas por cor (sempre acompanhados de ícone e rótulo/tooltip claro).
