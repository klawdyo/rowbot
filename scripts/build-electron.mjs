import { build } from 'vite';

/**
 * Compila os pontos de entrada do Electron Main (ESM) e Preload (CommonJS) usando o bundler nativo do Vite.
 */
async function buildElectronEntries() {
  // Compila o Main Process como módulo ESM preservando dependências externas do Node e Electron
  await build({
    configFile: false,
    build: {
      outDir: 'dist-electron',
      emptyOutDir: true,
      ssr: 'src/electron/main/main.ts',
      target: 'node22',
      rollupOptions: {
        external: [
          'electron',
          'electron-updater',
          'pdfjs-dist',
          'pdfjs-dist/legacy/build/pdf.mjs',
          'exceljs',
          'validation-br',
        ],
        output: {
          entryFileNames: 'main.mjs',
          format: 'es',
        },
      },
    },
  });

  // Compila o Preload como CommonJS (.cjs) para máxima compatibilidade com o sandbox do Electron
  await build({
    configFile: false,
    build: {
      outDir: 'dist-electron',
      emptyOutDir: false,
      ssr: 'src/electron/preload/preload.ts',
      target: 'node22',
      rollupOptions: {
        external: ['electron'],
        output: {
          entryFileNames: 'preload.cjs',
          format: 'cjs',
        },
      },
    },
  });
}

// Executa a compilação dos scripts do Electron Main e Preload
buildElectronEntries().catch((error) => {
  console.error('[Extract] Falha ao compilar Electron:', error);
  process.exit(1);
});
