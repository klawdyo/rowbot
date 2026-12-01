# T04 — Shell Electron, Preload Seguro e Adaptador IPC

- **Status**: Pendente
- **Dependências**: `T03`
- **Especificações**: `.specs/01-iron-rules-and-versioning.md`, `.specs/02-architecture-and-features.md`

## Resumo
Instalar `electron` e tooling de build/dev Electron sempre pela versão mais nova via `npm install`, configurar `src/electron/main/` e `src/electron/preload/` com `contextIsolation: true` e `nodeIntegration: false`, implementar `ElectronIpcGatewayAdapter` atrás de `IAppGatewayPort` e integrar diálogos nativos de abrir PDF e salvar planilha.

## Plano TDD e Critérios de Aceite
- [ ] Instalar pacotes exclusivamente via `npm install` (nunca editar versões no `package.json`).
- [ ] Definir contrato `IExtractBridge` em `src/electron/preload/extract-bridge.interface.ts`.
- [ ] Escrever testes unitários para `ElectronIpcGatewayAdapter` simulando `window.extractApi`.
- [ ] Registrar handlers IPC modulares por feature em `src/electron/main/register-ipc-handlers.ts`.
- [ ] Garantir abertura limpa da janela Electron carregando o renderer Vue e aplicando ícone oficial da logo escolhida em `T02`.
- [ ] Incrementar versão semântica (`minor + 1`, `patch = 0`) no commit `feat(electron): ...`.
