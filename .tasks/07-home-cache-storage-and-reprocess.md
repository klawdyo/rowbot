# T07 — Cache Local em `~/.extract/` e Reprocessamento

- **Status**: Pendente
- **Dependências**: `T04`, `T05`
- **Especificações**: `.specs/05-cache-and-storage.md`

## Resumo
Implementar o repositório persistente na pasta home do usuário (`path.join(os.homedir(), '.extract')` — **NUNCA** em `Documentos`), copiando cada PDF analisado para `original.pdf`, salvando `meta.json`, `extracted.json` e `working-state.json` com gravação atômica, mantendo `index.json` de recentes e permitindo reprocessamento direto a partir do PDF copiado.

## Plano TDD e Critérios de Aceite
- [ ] Definir porta `ICacheRepositoryPort` em `src/features/cache-storage/ports/cache-repository.port.interface.ts`.
- [ ] Escrever testes TDD para `HomeDirectoryCacheAdapter` usando `fs.mkdtemp` (verificando gravação atômica, hash SHA-256, preservação imutável de `original.pdf` e garantia de nunca gravar sob `Documents`/`Documentos`).
- [ ] Implementar `SaveExtractionCacheUseCase`, `ListRecentExtractionsUseCase` e `ReprocessCachedPdfUseCase`.
- [ ] Permitir exclusão segura de entrada do cache e abertura do `original.pdf` para conferência.
- [ ] Incrementar versão semântica em commit `feat(cache-storage): ...`.
