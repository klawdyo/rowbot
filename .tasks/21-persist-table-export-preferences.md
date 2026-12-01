# T21 — Persistência de Preferências de Exportação por Tabela

- **Status**: Pendente
- **Dependências**: `T07`, `T08`, `T19`
- **Especificações**: `.specs/05-cache-and-storage.md`, `.specs/06-xls-export.md`

## Resumo
Salvar automaticamente as preferências de exportação de cada tabela (colunas selecionadas, ordem personalizada das colunas, opção com/sem cabeçalho e filtro de linhas `all`/`valid-only`) tanto em memória durante a sessão quanto no `working-state.json` em `~/.extract/`, de modo que fechar e reabrir o painel de exportação — ou reabrir o projeto depois — restaure exatamente a última configuração escolhida.

## Critérios de Aceite
- [ ] Adicionar campo opcional `exportPreferences?: ITableExportPreferences` em `IExtractedTable` (`*.interface.ts`) contendo `includeHeader`, `rowScope` e `columns` (`columnId` + `included` na ordem definida pelo usuário).
- [ ] Atualizar `useExportStore` (`openDrawerForTable` e ações de alteração) para:
  - Restaurar as preferências salvas da tabela quando existirem (reconciliando caso colunas tenham sido renomeadas, reordenadas ou adicionadas após reprocessamento).
  - Persistir imediatamente qualquer mudança (toggle de coluna, preset, reordenação, `includeHeader`, `rowScope`) na tabela ativa e no `working-state.json` via `useWorkspaceStore`.
- [ ] Escrever testes TDD em `workspace-stores.spec.ts` garantindo que desmarcar/reordenar colunas, alterar cabeçalho/filtro, fechar o drawer e reabrir o documento do cache restaura todas as preferências de exportação.
- [ ] Incrementar versão semântica em commit `feat(xlsx-export): ...`.
