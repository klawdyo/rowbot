# T07 — Cache Local em `~/.extract/` e Reprocessamento

- **Status**: Concluída — `deleteEntry`, abertura do `original.pdf`, 4 use cases dedicados e testes de imutabilidade/SHA-256 entregues
- **Dependências**: `T04`, `T05`
- **Especificações**: `.specs/05-cache-and-storage.md`

## Resumo
Implementar o repositório persistente na pasta home do usuário (`path.join(os.homedir(), '.extract')` — **NUNCA** em `Documentos`), copiando cada PDF analisado para `original.pdf`, salvando `meta.json`, `extracted.json` e `working-state.json` com gravação atômica, mantendo `index.json` de recentes e permitindo reprocessamento direto a partir do PDF copiado.

## Plano TDD e Critérios de Aceite
- [x] Definir porta `ICacheRepositoryPort` em `src/features/cache-storage/ports/cache-repository.port.interface.ts`.
- [x] Escrever testes TDD para `HomeDirectoryCacheAdapter` usando `fs.mkdtemp` (verificando gravação atômica, hash SHA-256, preservação imutável de `original.pdf` e garantia de nunca gravar sob `Documents`/`Documentos`).
- [x] Implementar `SaveExtractionCacheUseCase`, `ListRecentExtractionsUseCase` e `ReprocessCachedPdfUseCase`.
- [x] Permitir exclusão segura de entrada do cache e abertura do `original.pdf` para conferência.
- [x] Incrementar versão semântica em commit `feat(cache-storage): ...`.


## Status Consolidado (v0.24.0 — 2026-12-01)

**Situação**: Concluída — exclusão segura (`deleteEntry`), abertura do `original.pdf` (`shell.openPath`), casos de uso `SaveExtractionCacheUseCase`, `ListRecentExtractionsUseCase`, `ReprocessCachedPdfUseCase` e `DeleteCachedEntryUseCase`, além de botões na WelcomeView.

**Commits**:
- 6b05a68 (v0.6.0)
- 3299b4c (retries de limpeza no Windows)
- feat(cache-storage) em `0.24.0`: `deleteEntry`, `openOriginalPdf`, use cases dedicados e testes TDD.

**Entregue**:
- `HomeDirectoryCacheAdapter` em `~/.extract/cache/<id>/`: `original.pdf`, `meta.json` (com SHA-256), `extracted.json`, `working-state.json`, `index.json`, escrita atômica; teste garante que o diretório nunca fica em Documentos.

**Pendências e pontos de atenção**:
- Excluir entrada do cache e abrir `original.pdf` para conferência (não implementado).
- Use cases `Save/List/Reprocess` não existem como classes — são métodos do adaptador/IPC.
- Testes não asseguram explicitamente atomicidade e imutabilidade do `original.pdf` (só 2 testes).
- Coexistência cache legado `cache/` × projetos `projects/` (ver T11).
