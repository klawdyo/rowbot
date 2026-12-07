import { app, BrowserWindow } from 'electron';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const currentDir = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(currentDir, '..');
const outputDir = path.join(projectRoot, 'assets', 'store');
const appxOutputDir = path.join(projectRoot, 'assets', 'appx');

const BG_COLOR = '#0B221B';
const GRAD_START = '#9DF26B';
const GRAD_END = '#1CD4C4';

/**
 * Monta o SVG do robô Rowbot (sem o retângulo externo arredondado) no sistema 512x512.
 */
function buildRobotMarksSvg(width, height, options = {}) {
  const {
    iconSizeRatio = 0.72,
    showLabel = false,
  } = options;

  // Calcula o tamanho e a posição da marca centralizada no canvas
  const baseSide = Math.min(width, height);
  const markBox = baseSide * iconSizeRatio;

  // Nos ícones e caixa, centraliza perfeitamente; no poster, reserva espaço para o nome abaixo
  const labelFontSize = Math.round(width * 0.115);
  const labelGap = Math.round(height * 0.032);
  const totalGroupHeight = showLabel ? markBox + labelGap + labelFontSize : markBox;
  const markX = (width - markBox) / 2;
  const markY = (height - totalGroupHeight) / 2;

  // Mapeia o bounding box real da marca (x: 66..446, y: 72..400 => 380x328) para dentro de markBox
  const scale = markBox / 400;
  const offsetX = markX + (markBox - 512 * scale) / 2;
  const offsetY = markY + (markBox - 480 * scale) / 2;

  const labelElement = showLabel
    ? `<text
        x="${width / 2}"
        y="${markY + markBox + labelGap + labelFontSize * 0.78}"
        text-anchor="middle"
        fill="#FFFFFF"
        font-family="Segoe UI, Inter, Arial, sans-serif"
        font-size="${labelFontSize}"
        font-weight="700"
        letter-spacing="-2"
      >Rowbot</text>`
    : '';

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">
  <defs>
    <linearGradient id="store-rowbot-grad" gradientUnits="userSpaceOnUse" x1="80" y1="80" x2="432" y2="410">
      <stop offset="0%" stop-color="${GRAD_START}" />
      <stop offset="100%" stop-color="${GRAD_END}" />
    </linearGradient>
    <mask id="store-smile-cutout">
      <rect width="512" height="512" fill="white" />
      <path d="M 228 340 Q 256 348 284 340 A 28 24 0 0 1 228 340 Z" fill="black" />
    </mask>
  </defs>
  <rect width="${width}" height="${height}" fill="${BG_COLOR}" />
  <g transform="translate(${offsetX.toFixed(2)}, ${offsetY.toFixed(2)}) scale(${scale.toFixed(6)})">
    <g fill="url(#store-rowbot-grad)" mask="url(#store-smile-cutout)">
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
  </g>
  ${labelElement}
</svg>`;
}

const STORE_ASSETS = [
  { dir: outputDir, fileName: 'store-poster-1440x2160.png', width: 1440, height: 2160, iconSizeRatio: 0.44, showLabel: true },
  { dir: outputDir, fileName: 'store-box-2160x2160.png', width: 2160, height: 2160, iconSizeRatio: 0.46, showLabel: false },
  { dir: outputDir, fileName: 'store-icon-300x300.png', width: 300, height: 300, iconSizeRatio: 0.72, showLabel: false },
  { dir: outputDir, fileName: 'store-icon-150x150.png', width: 150, height: 150, iconSizeRatio: 0.80, showLabel: false },
  { dir: outputDir, fileName: 'store-icon-71x71.png', width: 71, height: 71, iconSizeRatio: 0.86, showLabel: false },
];

// Ativos exigidos pelo electron-builder em assets/appx/ para substituir as imagens padrão (SampleAppx.*)
const APPX_ASSETS = [
  { dir: appxOutputDir, fileName: 'StoreLogo.png', width: 50, height: 50, iconSizeRatio: 0.86, showLabel: false },
  { dir: appxOutputDir, fileName: 'Square44x44Logo.png', width: 44, height: 44, iconSizeRatio: 0.86, showLabel: false },
  { dir: appxOutputDir, fileName: 'Square150x150Logo.png', width: 150, height: 150, iconSizeRatio: 0.80, showLabel: false },
  { dir: appxOutputDir, fileName: 'Wide310x150Logo.png', width: 310, height: 150, iconSizeRatio: 0.74, showLabel: false },
  { dir: appxOutputDir, fileName: 'SmallTile.png', width: 71, height: 71, iconSizeRatio: 0.86, showLabel: false },
  { dir: appxOutputDir, fileName: 'LargeTile.png', width: 310, height: 310, iconSizeRatio: 0.72, showLabel: false },
];

/**
 * Renderiza todas as artes da Microsoft Store e os tiles do pacote AppX em PNG via Chromium/Electron.
 */
async function generateStoreAssets() {
  // Aguarda o ciclo de vida do Electron e garante a criação das pastas de saída
  await app.whenReady();
  await mkdir(outputDir, { recursive: true });
  await mkdir(appxOutputDir, { recursive: true });

  // Cria uma janela offscreen para rasterizar os SVGs com fidelidade de gradiente
  const win = new BrowserWindow({
    show: false,
    width: 800,
    height: 800,
    webPreferences: { offscreen: true },
  });
  await win.loadURL('data:text/html,<html><body style="margin:0;background:transparent"></body></html>');

  // Renderiza e grava cada arte da loja e cada tile do pacote AppX nas dimensões exatas
  for (const spec of [...STORE_ASSETS, ...APPX_ASSETS]) {
    const svg = buildRobotMarksSvg(spec.width, spec.height, {
      iconSizeRatio: spec.iconSizeRatio,
      showLabel: spec.showLabel,
    });

    const dataUrl = await win.webContents.executeJavaScript(`
      new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement('canvas');
          canvas.width = ${spec.width};
          canvas.height = ${spec.height};
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, ${spec.width}, ${spec.height});
          resolve(canvas.toDataURL('image/png'));
        };
        img.onerror = reject;
        img.src = 'data:image/svg+xml;base64,' + ${JSON.stringify(Buffer.from(svg).toString('base64'))};
      });
    `);

    const pngBase64 = dataUrl.replace(/^data:image\/png;base64,/, '');
    await writeFile(path.join(spec.dir, spec.fileName), Buffer.from(pngBase64, 'base64'));
  }

  // Libera a janela auxiliar e encerra o processo Electron
  win.destroy();
  app.quit();
}

void generateStoreAssets().catch((error) => {
  console.error('[Rowbot] Erro ao gerar artes da loja:', error);
  process.exit(1);
});
