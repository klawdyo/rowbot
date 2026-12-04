# T22: Importação de Tabelas por OCR a partir de Prints de Tela

- **Status**: Pendente (ideia registrada para avaliação futura, nada implementado)
- **Dependências**: `T20`
- **Especificações**: `.specs/02-architecture-and-features.md`, `.specs/04-column-detection-and-validation.md`, `.specs/05-cache-and-storage.md`

## Resumo
Permitir extrair os valores de uma tabela a partir de um print de tela (`.png`, `.jpg`, `.jpeg`, `.webp`) com um novo adaptador atrás da porta `ITabularFileReaderPort`. A porta atual (`canHandle` e `readTables(filePath, profile)`, assíncrona) comporta o caso de arquivo em disco sem alteração. Colar o print direto da área de transferência é trabalho adicional, pois todo o fluxo atual exige um caminho de arquivo.

## Direção proposta (a confirmar)
- OCR **local** (por exemplo, `tesseract.js`), pois o produto se declara 100% local.
- Porta própria para o motor de OCR, com implementação real e implementação fake para os testes.
- `ImageOcrTabularReaderAdapter` registrado em `src/electron/main/main.ts`.

## Pontos de alteração identificados (análise do commit `3c0cb2e`)
- Registro do adaptador e filtros dos diálogos em `src/electron/main/main.ts`.
- Mensagem de formatos aceitos em `ingest-tabular-file.use-case.ts`.
- Atributos `accept=` em `WelcomeView.vue` e `ExplorerSidebar.vue`.
- Expressões `(pdf|xlsx|xls|csv)` repetidas em `main.ts`, `use-workspace-store.ts`, `ExplorerSidebar.vue`, `preview-app-gateway.adapter.ts` e `home-directory-cache.adapter.ts`.
- Nome fixo `original.pdf` em `home-directory-project.adapter.ts`: preservar a extensão real do arquivo.
- Empacotamento: dependência de OCR e dados de idioma disponíveis offline.

## Riscos
- **Montagem de linhas e colunas** é o maior risco. Reaproveitar `extractTablesFromPayload` exige escalar pixels, pois os limiares foram pensados para pontos de PDF.
- O filtro de ruído das margens pode descartar números do topo ou do rodapé do print.
- OCR no processo principal do Electron pode travar a janela.
- Não há confiança por célula, avisos de leitura, progresso nem cancelamento.
- Aparentemente, uma falha na ingestão não chega à tela (a confirmar).

## Plano TDD e Critérios de Aceite
- [ ] Prototipar com prints reais (com e sem bordas, tema claro e escuro) e decidir a estratégia de montagem da tabela.
- [ ] Definir a porta do motor de OCR (`*.interface.ts`) com implementação real e fake.
- [ ] Escrever testes e implementar `ImageOcrTabularReaderAdapter`.
- [ ] Liberar as extensões de imagem na UI, nos diálogos e no armazenamento, validando a UI com `/impeccable`.
- [ ] Tratar e exibir erros de OCR sem deixar projeto vazio ou parcial.
- [ ] Atualizar a nota de `T05` que declara OCR como não suportado.
- [ ] (Etapa posterior) Colar print da área de transferência.
- [ ] (Etapa posterior) Progresso, cancelamento e sinalização de células duvidosas.

## Status Consolidado (2026-12-04)

**Situação**: Pendente. Apenas análise de viabilidade, por leitura de código, sem execução de testes.
