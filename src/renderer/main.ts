import { createPinia } from 'pinia';
import { createApp } from 'vue';
import '../shared/styles/tokens.css';
import '../shared/styles/base.css';
import App from './App.vue';

/**
 * Inicializa a aplicação Vue 3 com Pinia no renderer do Extract.
 */
function bootstrapRenderer(): void {
  // Instancia a aplicação raiz e registra o gerenciador de estado Pinia
  const app = createApp(App);
  const pinia = createPinia();
  app.use(pinia);

  // Monta o workbench no contêiner principal do DOM
  app.mount('#app');
}

// Dispara a inicialização imediata da interface
bootstrapRenderer();
