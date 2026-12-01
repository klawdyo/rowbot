# 04 — Detecção Semântica de Colunas, Value-Objects (`validation-br`) e Normalização

Este documento especifica como o **Extract** identifica automaticamente colunas semânticas em cada tabela extraída, audita inconsistências valor a valor e oferece **formatação determinística local** via Value-Objects do `validation-br` (além da extensibilidade prevista para `@klawdyo/social`).

---

## 1. Tipos Semânticos Suportados (Exibição Limpa na UI)

Na interface, o seletor de tipo da coluna exibe **apenas o tipo semântico** — **nunca** o nome de bibliotecas internas (ex.: exibir `CPF`, `E-mail`, `Telefone`, `Nome`, `Texto`):

- `'name'` — **Nome** (nomes próprios em PT-BR com normalização determinística de iniciais maiúsculas preservando preposições).
- `'email'` — **E-mail** (validado e normalizado via Value-Object `Email` de `validation-br/email`).
- `'cpf'` — **CPF** (validado e formatável via Value-Object `CPF` de `validation-br/cpf`).
- `'phone'` — **Telefone** (validado e formatável via Value-Object `Phone` de `validation-br/phone`).
- `'generic'` — **Texto** (demais colunas sem regra semântica específica).

### 1.1 Extensibilidade Futura: Redes Sociais (`@klawdyo/social`)
- As especificações preveem a futura inclusão de colunas do tipo social utilizando o pacote **`@klawdyo/social`** (não implementado nesta fase inicial).
- Quando habilitado em iteração futura, o Value-Object social permitirá detectar e normalizar perfis de redes sociais exibindo de forma determinística tanto o **nome de usuário (`@username`)** quanto a **URL canônica normalizada** da plataforma, sem envio de dados a modelos em nuvem.

---

## 2. Value-Objects, Validação e Modos de Formatação Determinística (`validation-br`)

Todo dado válido de uma coluna tipada pode ser validado e transformado **100% localmente** sem jamais enviar dados pessoais sensíveis (PII) para a nuvem:

### 2.1 CPF (`validation-br/cpf` — classe `CPF`)
- **Validação**: `isCPF(trimmedValue)` / `new CPF(trimmedValue)`.
- **Modos determinísticos disponíveis na coluna e como ferramenta local do agente**:
  - `mask` → `new CPF(val).mask()` (`000.000.000-00`)
  - `raw` → `new CPF(val).value` (`00000000000`, apenas dígitos)
  - `redact` → `new CPF(val).redact()` (`***.782.710-**`, ofuscação LGPD padrão Bacen/CGU)

### 2.2 E-mail (`validation-br/email` — classe `Email`)
- **Validação**: `isEmail(trimmedValue)` / `new Email(trimmedValue)`.
- **Modos determinísticos**:
  - `normalize` → `new Email(val).value` (minúsculas e espaços removidos)
  - `redact` → `new Email(val).redact()` (`kl***o@gmail.com`)

### 2.3 Telefone Brasileiro (`validation-br/phone` — classe `Phone`)
- **Validação**: `isPhone(trimmedValue)` / `new Phone(trimmedValue)`.
- **Modos determinísticos**:
  - `mask` → `new Phone(val).mask({ withCountry: false })` (`(84) 99999-8888`)
  - `mask-country` → `new Phone(val).mask({ withCountry: true })` (`+55 (84) 99999-8888`)
  - `raw` → `new Phone(val).value` (apenas dígitos)
  - `redact` → `new Phone(val).redact()` (`+55 84 9****-**56`)

### 2.4 Nome Próprio PT-BR (`name-normalizer.ts`)
- **Normalização determinística**: aplica iniciais maiúsculas em cada palavra mantendo em minúsculas partículas/preposições brasileiras (`de`, `da`, `do`, `das`, `dos`, `e`, `o`, `a`, `os`, `as`, `em`, `para`, `por`, `com`, `di`, `du`), exceto quando forem a primeira palavra do nome.

---

## 3. Revalidação Automática e Persistência

- Sempre que o tipo semântico de uma coluna for alterado manualmente no cabeçalho, **100% das células da coluna são revalidadas imediatamente** e os marcadores de status da tabela e da aba do projeto são atualizados.
- Toda edição inline de célula, reclassificação de coluna ou aplicação de formatação determinística **persiste imediatamente** o novo estado em `~/.extract/cache/<entry-id>/working-state.json` e atualiza os contadores em `~/.extract/index.json`.
