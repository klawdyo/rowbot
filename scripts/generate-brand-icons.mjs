import { app, BrowserWindow } from 'electron';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const currentDir = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(currentDir, '..');
const outputDir = path.join(projectRoot, 'assets', 'logos');

const PALETTE_COLORS = {
  cobalt: {
    dark: { background: '#0B192C', gradientStart: '#7CC0FF', gradientEnd: '#2563EB' },
    light: { background: '#EFF6FF', gradientStart: '#3B8FF7', gradientEnd: '#1D4ED8' },
  },
  emerald: {
    dark: { background: '#07221F', gradientStart: '#5EEAD4', gradientEnd: '#0D9488' },
    light: { background: '#ECFDF5', gradientStart: '#14B8A6', gradientEnd: '#0F766E' },
  },
  lime: {
    dark: { background: '#0B221B', gradientStart: '#9DF26B', gradientEnd: '#1CD4C4' },
    light: { background: '#F0FDF4', gradientStart: '#4ADE80', gradientEnd: '#0F766E' },
  },
  cyan: {
    dark: { background: '#08202B', gradientStart: '#67E8F9', gradientEnd: '#0284C7' },
    light: { background: '#ECFEFF', gradientStart: '#06B6D4', gradientEnd: '#0E7490' },
  },
  indigo: {
    dark: { background: '#11132E', gradientStart: '#A5B4FC', gradientEnd: '#4F46E5' },
    light: { background: '#EEF2FF', gradientStart: '#6366F1', gradientEnd: '#4338CA' },
  },
  violet: {
    dark: { background: '#1B102C', gradientStart: '#D8B4FE', gradientEnd: '#9333EA' },
    light: { background: '#FAF5FF', gradientStart: '#A855F7', gradientEnd: '#7E22CE' },
  },
  rose: {
    dark: { background: '#2A0E18', gradientStart: '#FDA4AF', gradientEnd: '#E11D48' },
    light: { background: '#FFF1F2', gradientStart: '#F43F5E', gradientEnd: '#BE123C' },
  },
  amber: {
    dark: { background: '#241706', gradientStart: '#FCD34D', gradientEnd: '#D97706' },
    light: { background: '#FFFBEB', gradientStart: '#F59E0B', gradientEnd: '#B45309' },
  },
};

/**
 * Monta o SVG vetorial 512x512 da logo Rowbot para uma combinação de paleta e tema.
 */
function buildSvg(palette, theme, colors) {
  const gradId = `rowbot-grad-${palette}-${theme}`;
  const maskId = `rowbot-smile-${palette}-${theme}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <defs>
    <linearGradient id="${gradId}" gradientUnits="userSpaceOnUse" x1="80" y1="80" x2="432" y2="410">
      <stop offset="0%" stop-color="${colors.gradientStart}" />
      <stop offset="100%" stop-color="${colors.gradientEnd}" />
    </linearGradient>
    <mask id="${maskId}">
      <rect width="512" height="512" fill="white" />
      <path d="M 228 340 Q 256 348 284 340 A 28 24 0 0 1 228 340 Z" fill="black" />
    </mask>
  </defs>
  <rect x="20" y="20" width="472" height="472" rx="116" fill="${colors.background}" />
  <g fill="url(#${gradId})" mask="url(#${maskId})">
    <path d="M 164 84 A 12 12 0 0 1 188 84 V 114 H 164 Z" />
    <path d="M 324 84 A 12 12 0 0 1 348 84 V 114 H 324 Z" />
    <path d="M 86 222 H 92 V 302 H 86 A 20 20 0 0 1 66 282 V 242 A 20 20 0 0 1 86 222 Z" />
    <path d="M 420 222 H 426 A 20 20 0 0 1 446 242 V 282 A 20 20 0 0 1 426 302 H 420 Z" />
    <path d="M 148 124 H 208 V 198 A 12 12 0 0 1 196 210 H 104 V 168 A 44 44 0 0 1 148 124 Z" />
    <path d="M 220 124 H 292 V 198 A 12 12 0 0 1 280 210 H 232 A 12 12 0 0 1 220 198 Z" />
    <path d="M 304 124 H 364 A 44 44 0 0 1 408 168 V 210 H 316 A 12 12 0 0 1 304 198 Z" />
    <path d="M 104 222 H 196 A 12 12 0 0 1 208 234 V 290 A 12 12 0 0 1 196 302 H 104 Z" />
    <rect x="220" y="222" width="72" height="80" rx="12" />
    <path d="M 316 222 H 408 V 302 H 316 A 12 12 0 0 1 304 290 V 234 A 12 12 0 0 1 316 222 Z" />
    <path d="M 104 314 H 196 A 12 12 0 0 1 208 326 V 400 H 148 A 44 44 0 0 1 104 356 Z" />
    <path d="M 232 314 H 280 A 12 12 0 0 1 292 326 V 400 H 220 V 326 A 12 12 0 0 1 232 314 Z" />
    <path d="M 316 314 H 408 V 356 A 44 44 0 0 1 364 400 H 304 V 326 A 12 12 0 0 1 316 314 Z" />
  </g>
</svg>`;
}

/**
 * Rasteriza todas as variantes SVG em PNG 512x512 usando uma janela oculta do Chromium/Electron.
 */
async function generateIcons() {
  await app.whenReady();
  await mkdir(outputDir, { recursive: true });

  const win = new BrowserWindow({
    show: false,
    width: 512,
    height: 512,
    webPreferences: { offscreen: true },
  });
  await win.loadURL('data:text/html,<html><body style="margin:0;background:transparent"></body></html>');

  for (const [palette, themes] of Object.entries(PALETTE_COLORS)) {
    for (const [theme, colors] of Object.entries(themes)) {
      const svg = buildSvg(palette, theme, colors);
      const svgPath = path.join(outputDir, `rowbot-logo-${palette}-${theme}.svg`);
      const pngPath = path.join(outputDir, `rowbot-icon-${palette}-${theme}.png`);
      await writeFile(svgPath, svg, 'utf-8');

      // Renderiza o SVG em canvas 512x512 transparente e extrai o PNG em base64
      const dataUrl = await win.webContents.executeJavaScript(`
        new Promise((resolve, reject) => {
          const img = new Image();
          img.onload = () => {
            const canvas = document.createElement('canvas');
            canvas.width = 512;
            canvas.height = 512;
            const ctx = canvas.getContext('2d');
            ctx.drawImage(img, 0, 0, 512, 512);
            resolve(canvas.toDataURL('image/png'));
          };
          img.onerror = reject;
          img.src = 'data:image/svg+xml;base64,' + ${JSON.stringify(Buffer.from(svg).toString('base64'))};
        });
      `);

      const pngBase64 = dataUrl.replace(/^data:image\/png;base64,/, '');
      await writeFile(pngPath, Buffer.from(pngBase64, 'base64'));
    }
  }

  win.destroy();
  app.quit();
}

void generateIcons().catch((error) => {
  console.error('[Rowbot] Erro ao gerar ícones PNG:', error);
  process.exit(1);
});
