# T01 — Especificações Completas e Fundação Git (`0.0.0`)

- **Status**: Concluída
- **Dependências**: Nenhuma
- **Especificações**: `.specs/00-index.md`, `.specs/01-iron-rules-and-versioning.md`, `.specs/02-architecture-and-features.md`

## Resumo
Inicializar o repositório Git na branch `main`, definir todas as regras pétreas em `AGENTS.md` (espelhado em `CLAUDE.md`), capturar a verdade de produto em `PRODUCT.md` e detalhar todas as especificações técnicas e funcionais no diretório `.specs/`.

## Critérios de Aceite
- [x] Repositório Git inicializado com `package.json` partindo de `0.0.0`.
- [x] `AGENTS.md` na raiz indexando todas as regras pétreas e documentos `.specs/`.
- [x] `CLAUDE.md` referenciando `AGENTS.md` e `.specs/`.
- [x] `PRODUCT.md` seguindo o esquema Impeccable v1.
- [x] 9 arquivos completos em `.specs/` cobrindo arquitetura hexagonal, PDF, validação, cache `~/.extract/`, exportação XLS, `agy` CLI e UI.


## Status Consolidado (v0.20.1 — 2026-12-01)

**Situação**: Concluída

**Commits**:
- d9c8e09 (docs specs, AGENTS, CLAUDE, PRODUCT)
- f5dec6a (scaffold 0.0.0)
- 8f1df16 / 7cafb39 / 7c7d57f (evolução das specs 00–09)

**Entregue**:
- Repositório Git na branch `main` iniciado em `0.0.0` com Conventional Commits.
- `AGENTS.md`, `CLAUDE.md`, `PRODUCT.md` e `.specs/00`–`09` criados e indexados.
- Memória do projeto criada em `.memory/` (ver `.memory/00-index.md`) e referenciada em `AGENTS.md`/`CLAUDE.md`.

**Pendências e pontos de atenção**:
- Nenhuma.
