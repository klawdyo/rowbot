# 05 — Cache Local e Persistência na Pasta do Usuário

Este documento especifica como o **Extract** armazena PDFs analisados, dados extraídos, edições do usuário e configurações exclusivamente na **pasta do usuário do sistema operacional**.

---

## 1. Localização Obrigatória (Regra Pétrea)

- **Diretório raiz**: `path.join(os.homedir(), '.extract')` (no Windows: `C:\Users\<usuario>\.extract\`; no macOS/Linux: `/Users/<usuario>/.extract/` ou `/home/<usuario>/.extract/`).
- **Proibição explícita**: **NUNCA** gravar dados do aplicativo em `Documentos` / `Documents`, `Desktop` ou diretórios temporários voláteis do SO.
- **Evolução para Projetos Multi-PDF e Permissões**: conforme especificado em [`.specs/09-agent-tools-permissions-and-help.md`](./09-agent-tools-permissions-and-help.md), o diretório `~/.extract/` passa a armazenar também `permissions.json` (permissões no escopo máquina) e projetos com múltiplos arquivos em `~/.extract/projects/<project-id>/files/<file-id>/`, preservando integralmente a regra de nunca gravar em `Documentos`.
- A resolução do diretório fica encapsulada em um adaptador (`HomeDirectoryCacheAdapter`), que permite injetar um diretório temporário apenas durante testes automatizados (TDD).

---

## 2. Estrutura de Diretórios em `~/.extract/`

```text
~/.extract/
├── settings.json                       # Preferências do usuário (tema claro/escuro, cor da logo, último agente)
├── index.json                          # Catálogo rápido dos documentos recentes para a tela Welcome e Sidebar
└── cache/
    └── <entry-id>/                     # UUID v4 ou prefixo do hash SHA-256 + timestamp
        ├── original.pdf                # Cópia integral e imutável do PDF arrastado/aberto
        ├── meta.json                   # Nome original, caminho de origem, tamanho, SHA-256, datas, perfil heurístico
        ├── extracted.json              # Resultado bruto da extração + diagnósticos + validação inicial
        ├── working-state.json          # Estado atual editado pelo usuário ou pelo agente agy (mesclagens, correções)
        └── agent-workdir/              # Pasta isolada para troca de arquivos JSON com a CLI `agy`
```

---

## 3. Fluxo de Vida de uma Entrada em Cache

1. **Ingestão do PDF**:
   - Ao arrastar ou abrir um arquivo PDF, o caso de uso calcula o **SHA-256** do conteúdo.
   - Cria o diretório `~/.extract/cache/<entry-id>/` (ou localiza entrada existente se o usuário optar por reabrir o cache do mesmo arquivo).
   - **Copia o PDF original** para `original.pdf` antes mesmo de concluir a persistência da extração, garantindo preservação total mesmo que o arquivo original seja movido ou deletado do disco do usuário.
2. **Persistência Atômica**:
   - Escreve `meta.json`, `extracted.json`, `working-state.json` e atualiza `index.json` usando estratégia **write-temp-then-rename** (grava `.tmp` e renomeia atomicamente) para evitar corrupção em quedas inesperadas.
3. **Conferência Posterior**:
   - A tela inicial (**Welcome**) lista os itens mais recentes de `index.json` (com nome do PDF, data da análise, número de tabelas/linhas e quantidade de inconsistências).
   - Clicar em um item recente abre instantaneamente o `working-state.json` sem precisar reprocessar o PDF.
   - O usuário pode abrir a pasta do cache ou visualizar o `original.pdf` para conferência lado a lado com o visualizador padrão do sistema.
4. **Reprocessamento**:
   - O botão **Reprocessar PDF** lê diretamente `~/.extract/cache/<entry-id>/original.pdf` (não depende mais do caminho original no disco do usuário!).
   - Permite escolher outro perfil heurístico (`Padrão`, `Colunas Densas`, `Alinhamento Flexível`), gera novo `extracted.json` e atualiza `working-state.json` preservando o histórico de backup (`extracted.prev.json`) caso o usuário queira reverter.
5. **Gestão do Cache**:
   - O usuário pode remover uma entrada individual do cache (com confirmação explícita) diretamente pela Sidebar ou lista Recent.
