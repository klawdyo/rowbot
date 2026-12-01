# T07 — Cache Local em `~/.extract/` e Reprocessamento

- **Status**: Parcial — núcleo entregue; exclusão/abertura do original e use cases dedicados pendentes
- **Dependências**: `T04`, `T05`
- **Especificações**: `.specs/05-cache-and-storage.md`

## Resumo
Implementar o repositório persistente na pasta home do usuário (`path.join(os.homedir(), '.extract')` — **NUNCA** em `Documentos`), copiando cada PDF analisado para `original.pdf`, salvando `meta.json`, `extracted.json` e `working-state.json` com gravação atômica, mantendo `index.json` de recentes e permitindo reprocessamento direto a partir do PDF copiado.

## Plano TDD e Critérios de Aceite
- [x] Definir porta `ICacheRepositoryPort` em `src/features/cache-storage/ports/cache-repository.port.interface.ts`.
- [ ] Escrever testes TDD para `HomeDirectoryCacheAdapter` usando `fs.mkdtemp` (verificando gravação atômica, hash SHA-256, preservação imutável de `original.pdf` e garantia de nunca gravar sob `Documents`/`Documentos`).
- [ ] Implementar `SaveExtractionCacheUseCase`, `ListRecentExtractionsUseCase` e `ReprocessCachedPdfUseCase`.
- [ ] Permitir exclusão segura de entrada do cache e abertura do `original.pdf` para conferência.
- [x] Incrementar versão semântica em commit `feat(cache-storage): ...`.


## Status Consolidado (v0.20.1 — 2026-12-01)

**Situação**: Parcial — núcleo entregue; exclusão/abertura do original e use cases dedicados pendentes

**Commits**:
- 6b05a68 (v0.6.0)
- 3299b4c (retries de limpeza no Windows)

**Entregue**:
- `HomeDirectoryCacheAdapter` em `~/.extract/cache/<id>/`: `original.pdf`, `meta.json` (com SHA-256), `extracted.json`, `working-state.json`, `index.json`, escrita atômica; teste garante que o diretório nunca fica em Documentos.

**Pendências e pontos de atenção**:
- Excluir entrada do cache e abrir `original.pdf` para conferência (não implementado).
- Use cases `Save/List/Reprocess` não existem como classes — são métodos do adaptador/IPC.
- Testes não asseguram explicitamente atomicidade e imutabilidade do `original.pdf` (só 2 testes).
- Coexistência cache legado `cache/` × projetos `projects/` (ver T11).
