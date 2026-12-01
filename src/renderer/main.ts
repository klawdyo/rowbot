import { createPinia } from 'pinia';
import { createApp } from 'vue';
import '../shared/styles/tokens.css';
import '../shared/styles/base.css';
import { setAppGateway } from '../shared/adapters/app-gateway.registry';
import { ElectronIpcGatewayAdapter } from '../shared/adapters/electron-ipc-gateway.adapter';
import App from './App.vue';

/**
 * Inicializa a aplicação Vue 3 com Pinia no renderer do Extract conectando o Electron IPC quando disponível.
 */
function bootstrapRenderer(): void {
  // Injeta o adaptador IPC real quando o app estiver rodando dentro do shell desktop Electron
  if (typeof window !== 'undefined' && window.extractApi) {
    setAppGateway(new ElectronIpcGatewayAdapter(window.extractApi));
  }

  // Instancia a aplicação raiz e registra o gerenciador de estado Pinia
  const app = createApp(App);
  const pinia = createPinia();
  app.use(pinia);

  // Monta o workbench no contêiner principal do DOM
  app.mount('#app');
}

// Dispara a inicialização imediata da interface
bootstrapRenderer();
