# T04 — Shell Electron, Preload Seguro e Adaptador IPC

- **Status**: Concluída (pendência menor: handlers IPC ainda concentrados em `main.ts`)
- **Dependências**: `T03`
- **Especificações**: `.specs/01-iron-rules-and-versioning.md`, `.specs/02-architecture-and-features.md`

## Resumo
Instalar `electron` e tooling de build/dev Electron sempre pela versão mais nova via `npm install`, configurar `src/electron/main/` e `src/electron/preload/` com `contextIsolation: true` e `nodeIntegration: false`, implementar `ElectronIpcGatewayAdapter` atrás de `IAppGatewayPort` e integrar diálogos nativos de abrir PDF e salvar planilha.

## Plano TDD e Critérios de Aceite
- [x] Instalar pacotes exclusivamente via `npm install` (nunca editar versões no `package.json`).
- [x] Definir contrato `IExtractBridge` em `src/electron/preload/extract-bridge.interface.ts`.
- [x] Escrever testes unitários para `ElectronIpcGatewayAdapter` simulando `window.extractApi`.
- [ ] Registrar handlers IPC modulares por feature em `src/electron/main/register-ipc-handlers.ts`.
- [x] Garantir abertura limpa da janela Electron carregando o renderer Vue e aplicando ícone oficial da logo escolhida em `T02`.
- [x] Incrementar versão semântica (`minor + 1`, `patch = 0`) no commit `feat(electron): ...`.


## Status Consolidado (v0.20.1 — 2026-12-01)

**Situação**: Concluída (pendência menor: handlers IPC ainda concentrados em `main.ts`)

**Commits**:
- f3c3032 (v0.8.0)
- 3728845 (v0.11.2 titlebar hidden, sem menu, ícone próprio)
- feeb659 (v0.12.0 nativeTheme + top:40px)

**Entregue**:
- `src/electron/main/main.ts`, `preload.ts` (`webUtils.getPathForFile`), `IExtractBridge`, `ElectronIpcGatewayAdapter` e bundle via Vite/Rolldown (`scripts/build-electron.mjs`).
- `contextIsolation: true`, `nodeIntegration: false`, `titleBarStyle: hidden` + `titleBarOverlay`, menu nativo removido.

**Pendências e pontos de atenção**:
- Modularizar handlers IPC por feature (`register-ipc-handlers.ts`) — hoje todos em `main.ts` (~300 linhas).
- Handlers IPC (projetos, permissões, catálogo) não têm testes automatizados; só compilação.
