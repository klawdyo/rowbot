<script setup lang="ts">
import { computed, useId } from 'vue';
import type {
  BrandAccentPalette,
  ThemeMode,
} from '../domain/brand-theme.interface';
import { resolveRowbotLogoColors } from '../domain/rowbot-logo.generator';

const props = withDefaults(
  defineProps<{
    palette: BrandAccentPalette;
    theme: ThemeMode;
    size?: number;
  }>(),
  {
    size: 28,
  },
);

const uniqueId = useId();
const gradientId = computed(() => `rowbot-grad-${uniqueId}`);
const maskId = computed(() => `rowbot-smile-${uniqueId}`);

/**
 * Calcula dinamicamente as cores de fundo e gradiente da logo conforme paleta e tema ativos.
 */
const logoColors = computed(() => resolveRowbotLogoColors(props.palette, props.theme));
</script>

<template>
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 512 512"
    :width="props.size"
    :height="props.size"
    role="img"
    :aria-label="`Ícone Rowbot (${props.palette} · ${props.theme})`"
    class="extract-logo"
  >
    <defs>
      <linearGradient :id="gradientId" gradientUnits="userSpaceOnUse" x1="80" y1="80" x2="432" y2="410">
        <stop offset="0%" :stop-color="logoColors.gradientStart" />
        <stop offset="100%" :stop-color="logoColors.gradientEnd" />
      </linearGradient>
      <mask :id="maskId">
        <rect width="512" height="512" fill="white" />
        <path d="M 228 340 Q 256 348 284 340 A 28 24 0 0 1 228 340 Z" fill="black" />
      </mask>
    </defs>
    <rect x="20" y="20" width="472" height="472" rx="116" :fill="logoColors.background" />
    <g :fill="`url(#${gradientId})`" :mask="`url(#${maskId})`">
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
  </svg>
</template>

<style scoped>
.extract-logo {
  display: block;
  flex-shrink: 0;
  user-select: none;
}
</style>
