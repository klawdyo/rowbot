# 04 — Detecção Semântica de Colunas e Validação (`validation-br`)

Este documento especifica como o **Extract** identifica automaticamente colunas de **Email**, **CPF** e **Telefone** em cada tabela extraída e audita inconsistências valor a valor.

---

## 1. Tipos Semânticos Suportados

Toda coluna de uma `IExtractedTable` recebe uma classificação semântica (`SemanticColumnType`):
- `'email'` — Coluna contendo endereços de e-mail.
- `'cpf'` — Coluna contendo números de CPF brasileiros (validados via pacote npm **`validation-br`**).
- `'phone'` — Coluna contendo números de telefone brasileiros (fixo ou celular, com ou sem DDI `+55`, DDD e pontuação).
- `'generic'` — Demais colunas textuais/numéricas não classificadas nos três tipos acima.

---

## 2. Regras de Validação por Tipo (`validation-br`)

O pacote npm **`validation-br`** (sempre na versão mais recente via `npm install validation-br`) exporta diretamente os validadores oficiais **`isCPF`**, **`isEmail`** e **`isPhone`**, que são centralizados na feature `data-validation`.

### 2.1 CPF (`cpf-validator.ts`)
- **Validador**: `isCPF` do pacote **`validation-br`**.
- Fluxo de validação de célula:
  1. Remove espaços em branco nas extremidades (`trim`).
  2. Se vazio → marca como `EMPTY_TYPED_VALUE` (aviso/inconsistência sinalizado visualmente).
  3. Valida formatos com ou sem máscara (`000.000.000-00` ou `00000000000`) usando `isCPF(trimmedValue)` do pacote `validation-br`.
  4. Se inválido → registra `ICellValidationIssue` com código `INVALID_CPF`, mensagem clara em PT-BR (ex.: *"CPF inválido — dígitos verificadores ou formato incorreto"*) e severidade `'error'`.
- **Detecção de "quase CPF" (sinal para classificação de coluna)**: valores com 9 a 14 dígitos/pontuação no padrão de CPF que falham no checksum ainda contam como **candidatos de coluna CPF** para que uma coluna com 80% de CPFs válidos e 20% de CPFs digitados errados seja corretamente identificada como coluna de CPF e os 20% errados sejam denunciados!

### 2.2 Email (`email-validator.ts`)
- **Validador**: `isEmail` do pacote **`validation-br`**.
- Fluxo de validação de célula:
  1. Remove espaços nas extremidades.
  2. Se vazio → `EMPTY_TYPED_VALUE`.
  3. Valida utilizando `isEmail(trimmedValue)` do pacote `validation-br`.
  4. Se inválido → registra `ICellValidationIssue` com código `INVALID_EMAIL`, mensagem explicativa (ex.: *"E-mail inválido — domínio ou formato incorreto"*) e severidade `'error'`.

### 2.3 Telefone Brasileiro (`phone-validator.ts`)
- **Validador**: `isPhone` do pacote **`validation-br`**.
- Fluxo de validação de célula:
  1. Remove espaços nas extremidades.
  2. Se vazio → `EMPTY_TYPED_VALUE`.
  3. Valida utilizando `isPhone(trimmedValue)` do pacote `validation-br` (cobrindo DDD brasileiro, celular e fixo com/sem formatação).
  4. Se inválido → registra `ICellValidationIssue` com código `INVALID_PHONE`, mensagem explicativa (ex.: *"Telefone brasileiro inválido — verifique DDD ou quantidade de dígitos"*) e severidade `'error'`.

---

## 3. Algoritmo de Classificação Automática de Colunas (`ColumnClassifierService`)

Para cada coluna `C` de uma tabela com `N` linhas de dados:
1. Ignora células completamente vazias para o cálculo de densidade (`nonEmptyCount`), desde que `nonEmptyCount > 0`.
2. Calcula para cada tipo (`email`, `cpf`, `phone`):
   - `validRatio`: proporção de células não vazias que passam na validação estrita.
   - `patternRatio`: proporção de células não vazias que se assemelham ao padrão (ex.: contém `@` para email; 10–14 caracteres numéricos/pontuados para CPF/telefone).
   - `headerBoost`: bônus de `+0.20` se o nome do cabeçalho da coluna coincidir com termos conhecidos (`email`, `e-mail`, `correio`; `cpf`, `doc`, `documento`; `telefone`, `fone`, `celular`, `whatsapp`, `tel`, `contato`).
3. **Prioridade de desempate entre CPF e Telefone** (ambos podem ter 11 dígitos puros!):
   - Se `validRatio(cpf) >= 0.45` (CPFs reais passando no dígito verificador do `validation-br`), **CPF vence Telefone** (a chance aleatória de um telefone passar no módulo 11 duplo do CPF é ~1%).
   - Se `validRatio(cpf) < 0.20` e `validRatio(phone) >= 0.50`, **Telefone vence**.
   - Em caso de empate residual, `headerBoost` desempata.
4. **Limiar de classificação**:
   - A coluna é classificada no tipo de maior pontuação se `validRatio >= 0.50` OU (`validRatio >= 0.30` e `validRatio + headerBoost >= 0.50`).
   - Caso contrário, permanece como `'generic'`.
5. **Auditoria obrigatória pós-classificação**:
   - Assim que a coluna é classificada como `'email'`, `'cpf'` ou `'phone'`, **100% das células** dessa coluna são auditadas.
   - Qualquer célula que não bata com a validação gera um registro em `validationIssues[]` vinculado a `(rowId, columnId)`.
   - A tabela expõe totalizadores imediatos por coluna e globais (`totalIssues`, `issuesByColumn`, `rowsWithIssuesCount`).
   - O usuário também pode **alterar manualmente o tipo semântico** de uma coluna na UI (ex.: forçar uma coluna para `'cpf'` ou remover classificação para `'generic'`), disparando revalidação imediata.

---

## 4. Experiência de Revisão de Inconsistências

- Cabeçalhos de colunas identificadas exibem badge semântico discreto (`Email`, `CPF`, `Telefone`) + contador de divergências (ex.: `2 inválidos` em destaque semântico).
- Células inconsistentes exibem borda/fundo de alerta sutil, ícone de aviso/erro acessível (nunca apenas cor) e tooltip/rodapé com o motivo exato.
- Filtro rápido no topo da grade: **[Todas as linhas]** | **[Com inconsistências (N)]** | **[Apenas válidas]**.
- Edição inline com clique duplo ou tecla `Enter`: ao salvar a alteração da célula, o validador roda instantaneamente e atualiza o status da célula e dos contadores.
