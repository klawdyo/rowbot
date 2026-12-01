import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';

/**
 * Configura o bundler Vite para o renderer Vue 3 do aplicativo Extract.
 */
export default defineConfig({
  // Habilita o plugin oficial do Vue 3 para arquivos SFC (.vue)
  plugins: [vue()],
  // Define base relativa para compatibilidade com carregamento local no Electron
  base: './',
  // Configura o servidor de desenvolvimento para inspeção e prévia de telas
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
  },
});
