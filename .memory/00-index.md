# Memória do Projeto — Extract

Esta pasta guarda a **memória viva** do projeto para qualquer pessoa ou agente que retome o trabalho (inclusive após publicar no GitHub). Leia nesta ordem:

| Arquivo | Conteúdo |
| --- | --- |
| [`01-status.md`](./01-status.md) | Estado atual, o que está pronto, **onde paramos**, próximos passos e riscos |
| [`02-decisions.md`](./02-decisions.md) | Decisões de produto, arquitetura, segurança e UX (com motivo e origem) |
| [`03-changelog.md`](./03-changelog.md) | Histórico cronológico de versões e commits |
| [`04-open-questions.md`](./04-open-questions.md) | Dúvidas guardadas aguardando o responsável pelo produto |
| [`05-environment-notes.md`](./05-environment-notes.md) | Particularidades de ambiente, comandos e armadilhas já resolvidas |

## Mapa do repositório de conhecimento

- Regras pétreas e índice: [`AGENTS.md`](../AGENTS.md) e [`CLAUDE.md`](../CLAUDE.md).
- Especificações: [`.specs/00-index.md`](../.specs/00-index.md) (`00`–`09`).
- Tarefas, estado por tarefa e grafo: [`.tasks/00-manifest.md`](../.tasks/00-manifest.md) (cada `.tasks/NN-*.md` termina com **Status Consolidado**).
- Produto e design: [`PRODUCT.md`](../PRODUCT.md), [`DESIGN.md`](../DESIGN.md), `.impeccable/`.

## Regra de manutenção

Ao concluir ou alterar uma tarefa: (1) atualizar o arquivo da tarefa e o manifesto, (2) registrar decisões novas em `02-decisions.md`, (3) acrescentar a versão em `03-changelog.md`, (4) revisar `01-status.md`. Commits `docs:` não alteram a versão; `fix:` e `feat:` seguem o versionamento das regras pétreas.
