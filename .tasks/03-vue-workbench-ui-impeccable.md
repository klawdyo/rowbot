# T03 — Telas Iniciais em Vue + Pinia Validadas com `/impeccable`

- **Status**: Em aprovação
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
