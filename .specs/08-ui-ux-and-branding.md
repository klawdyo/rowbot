# 08 — Interface estilo VS Code, Hierarquia de Projetos, Logo e `/impeccable`

Este documento especifica a arquitetura visual do workbench em Vue 3 + Pinia com **hierarquia clara em dois níveis** (Projetos/PDFs no nível superior vs. Tabelas do projeto ativo no segundo nível).

---

## 1. Hierarquia Visual em Dois Níveis

```text
┌──────────────────────────────────────────────────────────────────────────────┐
│ NÍVEL 1 — Title Bar (Abas de Projetos/PDFs Abertos):                         │
│ [Logo Extract] [● relatorio-2026.pdf ×] [✓ fornecedores.pdf ×] [+]  [Tema]  │
├───┬────────────────────┬─────────────────────────────────────────────────────┤
│ A │ Sidebar (escopo do │ NÍVEL 2 — Abas de Tabelas do Projeto Ativo:         │
│ c │ PROJETO ATIVO):    │ [● Tabela 1 · p.1-3 ×] [✓ Tabela 2 · p.4-5 ×]       │
│ t │ • relatorio.pdf    ├─────────────────────────────────────────────────────┤
│ i │ • Tabelas (3)      │  Grade de Dados + Banner de Unificação              │
│ v │   - Tabela 1 (● 3) │  • Cabeçalhos limpos (CPF, E-mail, Telefone, Nome)  │
│ i │   - Tabela 2 (✓)   │  • Formatação por coluna (mask / raw / redact)      │
│ t │ • Diagnóstico PDF  ├─────────────────────────────────────────────────────┤
│ y │   - Páginas, etc.  │ Painel Inferior — Chat Antigravity (agy):           │
│   │                    │ • Usuário à direita · Cadeia de passos · Modelo esq.│
├───┴────────────────────┴─────────────────────────────────────────────────────┤
│ Status Bar: ~/.extract │ Projeto ativo │ Linhas/Erros │ agy: agente          │
└──────────────────────────────────────────────────────────────────────────────┘
```

### 1.1 Nível 1 — Projetos/PDFs na Title Bar
- Permite manter **0, 1 ou múltiplos PDFs (projetos)** abertos simultaneamente como abas diretamente na Title Bar.
- Cada aba de projeto exibe:
  - **Marcador de status**: ponto verde (`✓` / válido) quando todas as tabelas estão sem erros, ou ponto/contador vermelho quando há inconsistências.
  - **Botão fechar (`×`)** visível ao passar o mouse (`:hover`) ou na aba ativa (padrão VS Code).
  - **Atalho de clique com botão do meio (scroll / `auxclick` button `1`)** para fechar rapidamente.
- Botão **`+`** ao lado das abas abre a tela **Welcome** para criar novo projeto (arrastar/selecionar PDF) ou reabrir qualquer projeto salvo em `~/.extract/`.
- **Quando todos os projetos são fechados (`openProjects.length === 0`)**: a aplicação exibe automaticamente a **tela inicial (Welcome)** em tela limpa, deixando inequívoca a separação entre escolha de projeto e trabalho dentro de um projeto.

### 1.2 Nível 2 — Escopo do Projeto Ativo (Sidebar + Abas de Tabelas)
- A Sidebar exibe **exclusivamente** o contexto do projeto atualmente ativo (nome do PDF, caminho em `~/.extract/`, lista de tabelas daquele PDF e diagnósticos heurísticos) — nunca misturando outros projetos no mesmo nível das tabelas.
- A barra de **Abas de Tabelas** também suporta:
  - Abrir múltiplas tabelas do projeto ativo;
  - Fechar qualquer aba no `×` (exibido no hover/ativo) ou via **clique do meio (scroll)**;
  - Marcador visual de status (válido vs. inconsistências) em cada aba de tabela;
  - Reabrir tabelas fechadas clicando na Sidebar (ou pelo estado vazio quando todas as abas de tabela forem fechadas).

### 1.3 Cabeçalhos de Coluna e Formatação Determinística
- O seletor de tipo exibe apenas o rótulo semântico limpo (`Texto`, `Nome`, `CPF`, `E-mail`, `Telefone`), **sem mencionar nomes de bibliotecas**.
- Colunas semânticas exibem um controle compacto de formatação local (`Mascarar`, `Só números`, `Ofuscar / Redact`, `Minúsculas`, `Padronizar Nome`) que transforma a coluna instantaneamente via `validation-br` / regras PT-BR e salva em `working-state.json`.

---

## 2. Logo e Validação `/impeccable`

- 4 opções monocromáticas transparentes (`cobalt`, `emerald`, `indigo`, `amber`) em `assets/logos/` com versões dedicadas para fundo escuro e fundo claro.
- Toda alteração de tela deve passar por inspeção visual no navegador, `impeccable detect --json` e atualização de `DESIGN.md` quando houver mudança estrutural.
