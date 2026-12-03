/**
 * Define os modos de tema suportados pelo workbench Rowbot.
 */
export type ThemeMode = 'dark' | 'light';

/**
 * Define as opções de paleta da logo e cor de acento disponíveis para seleção do usuário.
 */
export type BrandAccentPalette =
  | 'cobalt'
  | 'emerald'
  | 'indigo'
  | 'amber'
  | 'lime'
  | 'rose'
  | 'violet'
  | 'cyan';

/**
 * Descreve os metadados de uma opção de paleta da logo.
 */
export interface IBrandPaletteOption {
  id: BrandAccentPalette;
  label: string;
  description: string;
  darkSwatch: string;
  lightSwatch: string;
}

/**
 * Define as cores programáticas aplicadas na geração de cada variante da logo Rowbot.
 */
export interface IRowbotLogoColors {
  background: string;
  gradientStart: string;
  gradientEnd: string;
}
