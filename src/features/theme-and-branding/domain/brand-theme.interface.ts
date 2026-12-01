/**
 * Define os modos de tema suportados pelo workbench Extract.
 */
export type ThemeMode = 'dark' | 'light';

/**
 * Define as opções de paleta monocromática da logo e cor de acento disponíveis para aprovação.
 */
export type BrandAccentPalette = 'cobalt' | 'emerald' | 'indigo' | 'amber';

/**
 * Descreve os metadados de uma opção de paleta monocromática da logo.
 */
export interface IBrandPaletteOption {
  id: BrandAccentPalette;
  label: string;
  description: string;
  darkSwatch: string;
  lightSwatch: string;
}
