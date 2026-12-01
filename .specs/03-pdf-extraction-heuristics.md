# 03 — Extração de Tabelas em PDF e Heurísticas Multi-Página

Este documento detalha o motor de leitura de PDF e o pipeline de heurísticas para identificar, limpar, unir e classificar tabelas em documentos PDF complexos.

---

## 1. Desafios Cobertos pelo Motor

Documentos PDF reais raramente possuem metadados estruturais de tabela (`<table>`). O motor deve resolver:
1. **Tabelas distribuídas por várias páginas** (quebra de página no meio da tabela, com ou sem repetição da linha de cabeçalho no topo de cada página).
2. **Textos externos fora da tabela** (títulos de documento, parágrafos introdutórios, textos explicativos entre tabelas, numeração de página `Página 2 de 10`, cabeçalhos institucionais e rodapés repetitivos).
3. **Células com quebra de linha interna** (ex.: nomes longos ou endereços quebrados em 2 linhas visuais pertencentes à mesma linha lógica).
4. **Múltiplas tabelas no mesmo PDF**:
   - Tabelas distintas que possuem a **mesma estrutura** (mesmas colunas na mesma ordem) separadas por texto/subtítulo → oferecer unificação (mesclagem) ou visualização separada.
   - Tabelas com **estruturas diferentes** → exibir cada tabela em sua própria aba/seletor no workspace.

---

## 2. Pipeline de Heurísticas (Etapas Puras de Domínio)

O adaptador de leitura (`PdfjsReaderAdapter`, via `pdfjs-dist`) extrai apenas os **tokens geométricos brutos** por página (`IPdfTextToken`: `pageNumber`, `text`, `x`, `y`, `width`, `height`, `fontName`, `fontSize`). Todo o processamento a seguir é domínio puro, determinístico e 100% testável via TDD:

### Etapa A — Remoção de Cabeçalhos e Rodapés Repetitivos (`NoiseFilter`)
- **Detecção de running headers/footers**: textos que aparecem nas mesmas faixas verticais (top 8% ou bottom 8% da página) em 2 ou mais páginas com conteúdo idêntico ou padrão de paginação (`Página X de Y`, `X/Y`, datas/carimbos de impressão) são descartados antes do agrupamento.
- **Limpeza de artefatos**: remove strings compostas apenas por espaços, linhas pontilhadas puras ou caracteres de controle invisíveis.

### Etapa B — Clusterização de Linhas Visuais (`LineClusterer`)
- Agrupa tokens da mesma página cuja coordenada `y` esteja dentro de uma tolerância proporcional à altura da fonte (`yTolerance = medianFontSize * 0.45`).
- Ordena tokens dentro de cada linha da esquerda para a direita (`x` crescente).
- Funde tokens adjacentes com espaçamento horizontal menor que `spaceGapThreshold` (palavras da mesma célula) e preserva divisões onde há lacuna horizontal significativa (`columnGapThreshold`).

### Etapa C — Detecção de Bandas de Coluna e Filtragem de Parágrafos (`ColumnBandDetector`)
- Identifica regiões contíguas de linhas que compartilham **≥ 2 colunas alinhadas verticalmente** (projeção de intervalos X sobrepostos ou centros/bordas esquerdas consistentes dentro de `xTolerance`).
- **Descarte de texto livre / parágrafos**:
  - Linhas isoladas com apenas 1 bloco de texto ocupando > 70% da largura útil da página e que não se alinham às bandas de coluna da tabela adjacente são classificadas como **texto externo** (guardadas apenas em log diagnóstico `discardedTextBlocks`, fora da tabela).
  - Blocos com menos de 2 linhas estruturadas são descartados como não-tabulares.

### Etapa D — Reconstrução de Células Multi-Linha (`MultilineRowMerger`)
- Quando uma linha visual tem tokens preenchidos em apenas um subconjunto minoritário das colunas (ex.: apenas coluna `Nome` ou `Observação`) e sua distância vertical à linha anterior é menor que a distância padrão entre linhas da tabela (`rowPitch * 0.85`), ela é mesclada como continuação textual da linha lógica anterior (concatenando com espaço), desde que não contenha novo identificador forte (como um novo CPF ou Email).

### Etapa E — Costura Multi-Página (`MultipageTableStitcher`)
- Analisa o fim de uma tabela na página `N` e o início de uma tabela na página `N + 1`:
  - **Critério 1 (Alinhamento geométrico)**: quantidade de colunas igual (ou diferença ≤ 1 em coluna opcional vazia) e sobreposição das bandas X ≥ 75%.
  - **Critério 2 (Cabeçalho repetido)**: se a primeira linha da tabela na página `N + 1` é textualmente equivalente (normalizada: lowercase, sem acentos e espaços extras) ao cabeçalho da tabela da página `N`, a continuação é confirmada e o cabeçalho repetido é removido para evitar linhas duplicadas.
  - **Critério 3 (Continuação direta sem cabeçalho)**: se não houver texto divisório relevante entre o rodapé útil da página `N` e o topo da página `N + 1`, e os tipos semânticos das colunas (ex.: Email na col 2, CPF na col 3) coincidirem, as partes são costuradas em uma única `IExtractedTable` registrando `pageRange: { start, end }`.

### Etapa F — Análise de Múltiplas Tabelas e Compatibilidade (`TableCompatibilityMatcher`)
- Quando o PDF resulta em **2 ou mais tabelas** distintas após a costura multi-página:
  - Calcula a **assinatura estrutural** de cada tabela (`ITableSignature`):
    1. Número de colunas (`columnCount`).
    2. Cabeçalhos normalizados na mesma ordem (`normalizedHeaders`).
    3. Assinatura de tipos semânticos detectados na mesma ordem (`semanticTypes`: ex. `['text', 'cpf', 'email', 'phone']`).
  - Se duas ou mais tabelas compartilharem assinatura compatível (mesmas colunas na mesma ordem — seja por cabeçalho equivalente ou por mesma contagem + mesma sequência de tipos semânticos):
    - O resultado gera um `IMergeCandidateGroup` contendo os IDs das tabelas compatíveis e o grau de confiança.
    - A UI **consulta o usuário** através de um banner não-intrusivo no topo do workspace:
      > *"Detectamos 3 tabelas com as mesmas colunas na mesma ordem. Deseja unificá-las em uma única tabela ou mantê-las separadas?"*
      - Ações: **[Unificar tabelas compatíveis]** | **[Manter separadas em abas]**.
    - Mesmo após escolher, o usuário pode alternar ou visualizar todas as tabelas originais em abas individuais ou reprocessar do cache.

---

## 3. Metadados e Diagnósticos da Extração

Cada extração armazena um resumo de diagnósticos (`IExtractionDiagnostics`) exibido na barra lateral/inspeção para transparência:
- Total de páginas do PDF (`totalPages`).
- Total de tabelas encontradas antes e depois da costura multi-página.
- Quantidade de cabeçalhos repetidos removidos automaticamente.
- Quantidade de blocos de texto não-tabular ignorados.
- Perfil heurístico utilizado (`standard` | `dense-columns` | `loose-alignment`) para permitir **reprocessamento** com ajuste fino caso um PDF específico tenha layout incomum.
