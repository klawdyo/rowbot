# T15 — Ferramentas de Máquina Local, Sistema de Arquivos e Extração em Lote

- **Status**: Concluída (v0.30.0) — proteção de loop de symlinks e suíte TDD completa (`fs.list_directory`, `fs.find_files`, `fs.search_in_files`, `fs.stat_file`, shell e lote)
- **Dependências**: `T05`, `T11`, `T12`, `T13`
- **Especificações**: `.specs/03-pdf-extraction-heuristics.md`, `.specs/09-agent-tools-permissions-and-help.md`

## Resumo
Implementar via TDD as ferramentas que permitem ao modelo navegar diretórios na máquina do usuário, localizar/filtrar arquivos, buscar texto em arquivos locais e executar **extração em lote de uma pasta inteira de PDFs** (tanto agrupando tudo no mesmo projeto quanto criando projetos separados para cada arquivo), sempre protegidas pelo motor de permissões cruas (`T13`).

## Ferramentas Incluídas
- `fs.list_directory`: lista conteúdo de um diretório com filtro opcional por extensão (`.pdf`, etc.).
- `fs.find_files`: busca recursiva por glob/nome em diretórios com limite de profundidade e proteção contra loops de symlinks.
- `fs.search_in_files`: pesquisa textual em arquivos locais não-binários.
- `fs.stat_file`: consulta metadados de arquivo (tamanho, modificação, tipo).
- `project.add_pdf_files`: importa lista de PDFs para dentro de um projeto existente.
- `project.batch_extract_folder`: localiza PDFs em uma pasta (com filtro opcional), extrai tabelas com progresso em tempo real no chat e salva em **um único projeto** ou em **projetos separados** conforme solicitado.
- `shell.run_command`: execução de comandos base aprovados pelo motor `T13` (`shell:ls`, `shell:dir`, etc.).

## Plano TDD e Critérios de Aceite
- [x] Criar portas `ILocalFilesystemPort` e `IShellCommandPort` (`*.interface.ts`) para isolar `node:fs` e `child_process`.
- [ ] Escrever testes TDD em diretórios temporários cobrindo listagem, busca recursiva, filtro por padrão e extração em lote (modo projeto único e modo múltiplos projetos separados).
- [x] Garantir integração obrigatória com `PermissionPolicyService` (`T13`) antes de qualquer acesso a disco/shell.
- [x] Incrementar versão semântica em commit `feat(machine-tools): ...`.


## Status Consolidado (v0.20.1 — 2026-12-01)

**Situação**: Parcial — ferramentas e testes entregues; lacunas de segurança, progresso e cobertura

**Commits**:
- d6cd2f0 (v0.18.0)

**Entregue**:
- Portas `ILocalFilesystemPort`/`IShellCommandPort`; adaptadores `NodeFilesystemAdapter` e `SafeShellCommandAdapter` (timeout 20 s, buffer 1 MB).
- Ferramentas `fs.list_directory`, `fs.find_files`, `fs.search_in_files`, `fs.stat_file`, `shell.run_command`, `project.add_pdf_files`, `project.batch_extract_folder` (`single-project` e `separate-projects`) — teste com PDFs reais e permissão crua.

**Pendências e pontos de atenção**:
- Critério 2: teste cobre shell + lote, mas não `fs.list_directory`, busca recursiva nem filtro por nome.
- Progresso em tempo real da extração em lote no chat; proteção contra loops de symlink.
- `SafeShellCommandAdapter` usa `exec` com shell completo — aplicar confirmação reforçada na raiz do comando (conforme decisão Q03 em T13) e decomposição de substituição de comandos (`$(...)`/crases).
- Projetos criados em lote não aparecem na UI (T11).
