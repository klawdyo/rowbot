import { describe, expect, it } from 'vitest';
import {
  BRAND_PALETTE_OPTIONS,
  buildRowbotLogoSvg,
  resolveRowbotLogoColors,
} from '../domain/rowbot-logo.generator';

describe('Rowbot Programmatic Logo Generator', () => {
  it('generates distinct dark and light SVG logos with unified userSpaceOnUse gradient for all palettes', () => {
    expect(BRAND_PALETTE_OPTIONS.length).toBeGreaterThanOrEqual(8);

    const generatedSvgs = new Set<string>();
    for (const option of BRAND_PALETTE_OPTIONS) {
      for (const theme of ['dark', 'light'] as const) {
        const colors = resolveRowbotLogoColors(option.id, theme);
        const svg = buildRowbotLogoSvg(option.id, theme);

        expect(svg).toContain('gradientUnits="userSpaceOnUse"');
        expect(svg).toContain(`fill="${colors.background}"`);
        expect(svg).toContain(`stop-color="${colors.gradientStart}"`);
        expect(svg).toContain(`stop-color="${colors.gradientEnd}"`);
        generatedSvgs.add(svg);
      }
    }

    // Garante que cada combinação de paleta e tema produz uma variante única
    expect(generatedSvgs.size).toBe(BRAND_PALETTE_OPTIONS.length * 2);
  });
});
