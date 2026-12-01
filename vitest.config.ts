import { defineConfig } from 'vitest/config';
import vue from '@vitejs/plugin-vue';

/**
 * Configura o executor de testes Vitest para TDD de domínio, stores Pinia e componentes Vue.
 */
export default defineConfig({
  // Habilita compilação de componentes Vue durante os testes
  plugins: [vue()],
  // Define ambiente DOM leve (happy-dom) e suporte global às APIs do Vitest
  test: {
    environment: 'happy-dom',
    globals: true,
    include: ['src/**/*.spec.ts'],
  },
});
