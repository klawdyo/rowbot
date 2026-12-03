# 01 — Regras Pétreas, Versionamento e Padrões de Engenharia

Este documento consolida as regras **invioláveis** que governam todo o ciclo de vida do projeto **Extract**.

---

## 1. Validação de Telas com `/impeccable`

- **Toda tela ou alteração visual significativa** deve passar pelo fluxo `/impeccable`:
  - Contexto de produto documentado em `PRODUCT.md`.
  - Definição de direção e contrato de superfície (`concept-seed --mode operate`, `surface-brief`).
  - Adesão estrita a `craft-floor.md` antes de qualquer edição de UI.
  - Verificação visual em viewport real (desktop claro e escuro, incluindo todos os estados interativos).
  - Execução do detector mecânico (`impeccable detect --json`).
  - Finish review independente e atualização de `DESIGN.md` e `.impeccable/design.json`.

---

## 2. Gestão de Pacotes (`npm install`)

- **Nunca defina versões manualmente** em `package.json`.
- **Nunca edite diretamente** os blocos `dependencies`, `devDependencies` ou `optionalDependencies` do `package.json`.
- **Sempre instale a versão mais recente disponível** usando a CLI do npm:
  - Dependência de produção: `npm install <pacote>` (ou `npm.cmd install <pacote>` no PowerShell Windows).
  - Dependência de desenvolvimento: `npm install -D <pacote>` (ou `npm.cmd install -D <pacote>`).
  - Remoção: `npm uninstall <pacote>`.

---

## 3. Versionamento Semântico Estrito e Cronológico

- **Versão inicial obrigatória**: `0.0.0`.
- **Commits Semânticos (Conventional Commits)** obrigatórios:
  - `feat(<escopo>): <descrição>` → adiciona funcionalidade nova.
  - `fix(<escopo>): <descrição>` → corrige defeito.
  - `docs(<escopo>): <descrição>` → documentação e especificações.
  - `test(<escopo>): <descrição>` → adição/ajuste exclusivo de testes.
  - `refactor(<escopo>): <descrição>` → refatoração sem alterar comportamento.
  - `chore(<escopo>): <descrição>` → configuração, tooling, build.
- **Regras de incremento de versão**:
  - Cada commit `fix:` aumenta o **`patch`** em `+1` (`0.2.0` → `0.2.1` → `0.2.2`).
  - Cada commit `feat:` aumenta o **`minor`** em `+1` e **zera o `patch`** (`0.2.2` → `0.3.0`).
  - **Regra cronológica estrita**: nunca agrupe vários `feat:` em um único incremento de `minor`. Cada `feat:` individual no histórico do Git deve corresponder ao seu próprio aumento de `minor` no `package.json`.
  - **Commits mínimos e atômicos**: todo commit deve ser o menor possível e estritamente atômico, representando apenas um assunto, tema, correção, refatoração ou funcionalidade. Ao executar commits, siga esta regra rigorosamente e sempre apresente ao final a lista dos commits realizados.
  - Commits `docs:`, `chore:`, `test:` e `refactor:` não alteram a versão.
- **Proibição de `breaking change`**:
  - **NUNCA** utilize `!` após o tipo (`feat!:`) nem o rodapé `BREAKING CHANGE:`.
  - O aplicativo ainda está em construção (`0.x.y`), não possui usuários em produção e não exige retrocompatibilidade.

### Exemplo Cronológico Válido

| Ordem | Commit | Versão Resultante |
| --- | --- | --- |
| 1 | `docs(specs): create initial architecture and product specifications` | `0.0.0` |
| 2 | `feat(branding): add monochrome gradient logo options for light and dark themes` | `0.1.0` |
| 3 | `feat(welcome): implement vscode-inspired welcome screen with drag and drop` | `0.2.0` |
| 4 | `feat(workspace): add extracted table review grid with validation highlights` | `0.3.0` |
| 5 | `fix(workspace): align sticky table header borders in dark mode` | `0.3.1` |
| 6 | `feat(export): add xls and xlsx export panel with column reordering` | `0.4.0` |

---

## 4. Convenções de Código, Interfaces e Comentários

### 4.1 Idioma
- **Código (identificadores)**: 100% em **inglês** — nomes de arquivos, diretórios, classes, interfaces, tipos, funções, métodos, variáveis, constantes, eventos IPC, ações Pinia e nomes de testes.
- **Comentários e Artefatos**: 100% em **português do Brasil (PT-BR)** — comentários no código, especificações (`.specs/`), tarefas (`.tasks/`), planos, checklists e walkthroughs.

### 4.2 Interfaces
- Toda interface deve residir em um arquivo com sufixo `.interface.<ext>` (ex.: `extracted-table.interface.ts`).
- Toda interface deve iniciar com o prefixo `I` em PascalCase (ex.: `IExtractedTable`, `IColumnValidationResult`, `IAgentRunnerPort`).

### 4.3 Obrigatoriedade de Comentários
- **Cabeçalho de função**: toda função, método, computed/action nomeada ou handler deve possuir um comentário no topo explicando claramente sua responsabilidade, mesmo quando parecer óbvia.
- **Comentários de fluxo interno**: em toda nova implementação, cada bloco lógico / fluxo interno dentro das funções (validações, loops, condicionais, transformações, chamadas a ports, retornos) deve conter comentários em PT-BR explicando o que aquele passo faz.

```ts
/**
 * Valida se o valor informado corresponde a um CPF brasileiro válido.
 */
export function isValidBrazilianCpf(rawValue: string): boolean {
  // Remove espaços nas extremidades antes de verificar se o campo está vazio
  const trimmedValue = rawValue.trim();
  if (!trimmedValue) {
    // Retorna falso imediatamente quando não há valor preenchido
    return false;
  }

  // Delega a validação estrutural e de dígitos verificadores ao pacote validation-br
  return validateCpf(trimmedValue);
}
```

---

## 5. Princípios de Engenharia

- **TDD (Test-Driven Development)**: toda unidade de domínio, serviço de aplicação, adaptador testável e store Pinia é desenvolvida seguindo o ciclo **Red → Green → Refactor**.
- **Arquitetura Hexagonal (Ports & Adapters)**: o domínio nunca importa Electron, `fs`, `child_process`, `xlsx` ou bibliotecas de leitura de PDF diretamente; comunica-se exclusivamente por interfaces de porta (`*.interface.ts`).
- **Organização por Features**: proibido organizar código em pastas globais `models/`, `views/`, `controllers/` (MVC). Cada funcionalidade agrupa seu domínio, portas, casos de uso, adaptadores, store Pinia e componentes UI dentro da sua própria feature.
