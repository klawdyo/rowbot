import { PreviewAppGatewayAdapter } from './preview-app-gateway.adapter';
import type { IAppGatewayPort } from '../ports/app-gateway.port.interface';

let activeGateway: IAppGatewayPort = new PreviewAppGatewayAdapter();

/**
 * Retorna a instância ativa da porta IAppGatewayPort configurada no Composition Root do renderer.
 */
export function getAppGateway(): IAppGatewayPort {
  // Fornece o adaptador ativo (IPC do Electron em produção ou prévia em memória)
  return activeGateway;
}

/**
 * Substitui a implementação ativa de IAppGatewayPort para injeção em testes TDD ou ambiente Electron.
 */
export function setAppGateway(gateway: IAppGatewayPort): void {
  // Atualiza a referência injetada consumida pelas stores Pinia
  activeGateway = gateway;
}
