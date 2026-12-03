import type {
  BrandAccentPalette,
  IBrandPaletteOption,
  IRowbotLogoColors,
  ThemeMode,
} from './brand-theme.interface';

/**
 * Catálogo completo das paletas disponíveis para tema e logo do Rowbot.
 */
export const BRAND_PALETTE_OPTIONS: IBrandPaletteOption[] = [
  {
    id: 'cobalt',
    label: 'Azul Cobalto',
    description: 'Afinidade direta com a ergonomia clássica do VS Code.',
    darkSwatch: '#3B8FF7',
    lightSwatch: '#1D4ED8',
  },
  {
    id: 'emerald',
    label: 'Verde Esmeralda',
    description: 'Remete a planilhas auditadas e validação positiva.',
    darkSwatch: '#14B8A6',
    lightSwatch: '#0F766E',
  },
  {
    id: 'lime',
    label: 'Verde Rowbot',
    description: 'Gradiente assinatura do Rowbot do lima ao turquesa.',
    darkSwatch: '#9DF26B',
    lightSwatch: '#15803D',
  },
  {
    id: 'cyan',
    label: 'Ciano Elétrico',
    description: 'Leitura nítida de alto contraste para tabelas extensas.',
    darkSwatch: '#22D3EE',
    lightSwatch: '#0E7490',
  },
  {
    id: 'indigo',
    label: 'Índigo Profundo',
    description: 'Sobriedade técnica para revisão prolongada de tabelas.',
    darkSwatch: '#6366F1',
    lightSwatch: '#4338CA',
  },
  {
    id: 'violet',
    label: 'Violeta Ametista',
    description: 'Destaque moderno com equilíbrio entre brilho e suavidade.',
    darkSwatch: '#A855F7',
    lightSwatch: '#7E22CE',
  },
  {
    id: 'rose',
    label: 'Rosa Rubi',
    description: 'Energia visual vibrante para identificação rápida da janela.',
    darkSwatch: '#F43F5E',
    lightSwatch: '#BE123C',
  },
  {
    id: 'amber',
    label: 'Âmbar Cobre',
    description: 'Contraste quente e preciso sobre grafite escuro ou papel claro.',
    darkSwatch: '#F59E0B',
    lightSwatch: '#B45309',
  },
];

/**
 * Mapa de cores programáticas (fundo e gradiente contínuo) para cada paleta e tema.
 */
export const ROWBOT_LOGO_COLOR_MAP: Record<BrandAccentPalette, Record<ThemeMode, IRowbotLogoColors>> = {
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
 * Resolve o trio de cores (fundo e gradiente) correspondente à paleta e ao tema informados.
 */
export function resolveRowbotLogoColors(
  palette: BrandAccentPalette,
  theme: ThemeMode,
): IRowbotLogoColors {
  // Retorna a variante exata ou faz fallback seguro para Azul Cobalto
  const entry = ROWBOT_LOGO_COLOR_MAP[palette] ?? ROWBOT_LOGO_COLOR_MAP.cobalt;
  return entry[theme] ?? entry.dark;
}

/**
 * Gera programaticamente o SVG da logo oficial do Rowbot com gradiente único contínuo.
 */
export function buildRowbotLogoSvg(
  palette: BrandAccentPalette,
  theme: ThemeMode,
  options?: { gradientId?: string; maskId?: string },
): string {
  const colors = resolveRowbotLogoColors(palette, theme);
  const gradientId = options?.gradientId ?? `rowbot-grad-${palette}-${theme}`;
  const maskId = options?.maskId ?? `rowbot-smile-${palette}-${theme}`;

  // Monta o documento SVG vetorial 512x512 com cantos externos retos entre células adjacentes
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <defs>
    <linearGradient id="${gradientId}" gradientUnits="userSpaceOnUse" x1="80" y1="80" x2="432" y2="410">
      <stop offset="0%" stop-color="${colors.gradientStart}" />
      <stop offset="100%" stop-color="${colors.gradientEnd}" />
    </linearGradient>
    <mask id="${maskId}">
      <rect width="512" height="512" fill="white" />
      <path d="M 228 340 Q 256 348 284 340 A 28 24 0 0 1 228 340 Z" fill="black" />
    </mask>
  </defs>
  <rect x="20" y="20" width="472" height="472" rx="116" fill="${colors.background}" />
  <g fill="url(#${gradientId})" mask="url(#${maskId})">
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
