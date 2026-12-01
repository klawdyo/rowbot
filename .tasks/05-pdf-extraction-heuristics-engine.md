# T05 — Motor de Extração de Tabelas em PDF e Heurísticas Multi-Página

- **Status**: Pendente
- **Dependências**: `T04`
- **Especificações**: `.specs/03-pdf-extraction-heuristics.md`

## Resumo
Implementar via TDD o pipeline completo de extração tabular a partir de tokens geométricos de PDF (`pdfjs-dist` atrás da porta `IPdfReaderPort`): remoção de cabeçalhos/rodapés repetitivos, clusterização de linhas, filtragem de parágrafos externos, fusão de células multi-linha, costura multi-página (com detecção de cabeçalho repetido) e correspondência de compatibilidade entre múltiplas tabelas.

## Plano TDD e Critérios de Aceite
- [ ] Instalar `pdfjs-dist` via `npm install pdfjs-dist`.
- [ ] Escrever testes unitários (Red → Green → Refactor) para cada heurística pura:
  - `NoiseFilter` (cabeçalhos/rodapés repetidos, paginação `Página X de Y`, parágrafos soltos).
  - `LineClusterer` e `ColumnBandDetector` (alinhamento X/Y com perfis `standard`, `dense-columns`, `loose-alignment`).
  - `MultilineRowMerger` (quebras internas de texto sem quebrar registros com novo CPF/E-mail).
  - `MultipageTableStitcher` (continuidade entre páginas e remoção de cabeçalho repetido).
  - `TableCompatibilityMatcher` (detecção de tabelas com mesmas colunas na mesma ordem gerando `IMergeCandidateGroup`).
- [ ] Implementar `PdfjsReaderAdapter` + `ExtractPdfTablesUseCase`.
- [ ] Incrementar versão semântica em commit `feat(pdf-extraction): ...`.
