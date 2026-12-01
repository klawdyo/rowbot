# T03 — Telas Iniciais em Vue + Pinia Validadas com `/impeccable`

- **Status**: Entregue — aguardando aprovação visual do usuário
- **Dependências**: `T01`, `T02`
- **Especificações**: `.specs/02-architecture-and-features.md`, `.specs/08-ui-ux-and-branding.md`

## Resumo
Implementar o workbench desktop em Vue 3 + TypeScript + Pinia organizado por features e desacoplado via `IAppGatewayPort`, cobrindo a tela Welcome estilo VS Code, grade de revisão multi-tabela com destaque de erros (`validation-br`), drawer de exportação XLS/XLSX, painel inferior `agy` e galeria de logo, com validação completa pelo `/impeccable`.

## Critérios de Aceite
- [x] Organização 100% por features (`src/features/<feature>/`), sem MVC.
- [x] Interfaces em `*.interface.ts` com prefixo `I`, identificadores em inglês, comentários em PT-BR no topo e nos fluxos das funções.
- [x] `impeccable detect --json` retornando `[]` (0 achados mecânicos).
- [x] Inspeção visual em navegador (`1440×900` claro/escuro) e finish review independente com veredito `ship`.
- [x] `DESIGN.md` e `.impeccable/design.json` gerados a partir do sistema validado.
- [ ] Aprovação visual do usuário para avançar à integração Electron e motores de backend.


## Status Consolidado (v0.20.1 — 2026-12-01)

**Situação**: Entregue — aguardando aprovação visual do usuário

**Commits**:
- fab3035 (v0.3.0 workbench)
- f332d1d (v0.10.0 abas de projetos e tabelas)
- d83a995 (v0.11.0 chat estilo Antigravity)
- 2eb45ef / ec1dcbe (DESIGN.md)

**Entregue**:
- Workbench Vue 3 + Pinia por features: Welcome, Title Bar com abas de projeto, abas de tabela fecháveis (× no hover e clique do meio), grade de revisão, chat inferior, exportação e tema.
- `impeccable detect`: 0 achados bloqueantes (42 avisos advisory de tokens: raios 3/5/7/10px, `rgba` do backdrop e fontes 10px fora da escala do `DESIGN.md`).

**Pendências e pontos de atenção**:
- Aprovação visual final do usuário.
- Decidir: ajustar o `DESIGN.md` para incluir os tokens usados ou normalizar os 42 avisos advisory.
- `DESIGN.md` ainda não documenta `ToolsHelpDrawer`, cartão de permissão e Sidebar multi-PDF.
