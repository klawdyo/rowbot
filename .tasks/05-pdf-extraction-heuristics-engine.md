# T05 — Motor de Extração de Tabelas em PDF e Heurísticas Multi-Página

- **Status**: Concluída (MVP funcional) — testes unitários por heurística pendentes
- **Dependências**: `T04`
- **Especificações**: `.specs/03-pdf-extraction-heuristics.md`

## Resumo
Implementar via TDD o pipeline completo de extração tabular a partir de tokens geométricos de PDF (`pdfjs-dist` atrás da porta `IPdfReaderPort`): remoção de cabeçalhos/rodapés repetitivos, clusterização de linhas, filtragem de parágrafos externos, fusão de células multi-linha, costura multi-página (com detecção de cabeçalho repetido) e correspondência de compatibilidade entre múltiplas tabelas.

## Plano TDD e Critérios de Aceite
- [x] Instalar `pdfjs-dist` via `npm install pdfjs-dist`.
- [ ] Escrever testes unitários (Red → Green → Refactor) para cada heurística pura:
  - `NoiseFilter` (cabeçalhos/rodapés repetidos, paginação `Página X de Y`, parágrafos soltos).
  - `LineClusterer` e `ColumnBandDetector` (alinhamento X/Y com perfis `standard`, `dense-columns`, `loose-alignment`).
  - `MultilineRowMerger` (quebras internas de texto sem quebrar registros com novo CPF/E-mail).
  - `MultipageTableStitcher` (continuidade entre páginas e remoção de cabeçalho repetido).
  - `TableCompatibilityMatcher` (detecção de tabelas com mesmas colunas na mesma ordem gerando `IMergeCandidateGroup`).
- [x] Implementar `PdfjsReaderAdapter` + `ExtractPdfTablesUseCase`.
- [x] Incrementar versão semântica em commit `feat(pdf-extraction): ...`.


## Status Consolidado (v0.20.1 — 2026-12-01)

**Situação**: Concluída (MVP funcional) — testes unitários por heurística pendentes

**Commits**:
- 03f651b (v0.4.0)
- 87d3113 (v0.4.1, remove `isEvalSupported` do pdfjs v6)

**Entregue**:
- `PdfjsReaderAdapter` + `ExtractPdfTablesUseCase` com heurísticas puras: `noise-filter`, `line-clusterer`, `table-segmenter`, `multipage-stitcher`, `table-compatibility-matcher`.
- Teste de integração com PDF binário multi-página real (`pdf-lib`): costura de páginas, descarte de cabeçalho/parágrafo, detecção Email/CPF/Telefone, erros e candidatos a mesclagem.

**Pendências e pontos de atenção**:
- Critério 2: falta suíte unitária isolada por heurística (hoje só 1 teste de integração).
- `MultilineRowMerger` (células multi-linha) e `ColumnBandDetector` separados não existem como módulos.
- Validar com PDFs reais do usuário (tabelas sem bordas, escaneados/OCR não suportados).
