<script setup lang="ts">
import { computed } from 'vue';
import cobaltDarkUrl from '../../../../assets/logos/extract-logo-cobalt-dark.svg';
import cobaltLightUrl from '../../../../assets/logos/extract-logo-cobalt-light.svg';
import emeraldDarkUrl from '../../../../assets/logos/extract-logo-emerald-dark.svg';
import emeraldLightUrl from '../../../../assets/logos/extract-logo-emerald-light.svg';
import indigoDarkUrl from '../../../../assets/logos/extract-logo-indigo-dark.svg';
import indigoLightUrl from '../../../../assets/logos/extract-logo-indigo-light.svg';
import amberDarkUrl from '../../../../assets/logos/extract-logo-amber-dark.svg';
import amberLightUrl from '../../../../assets/logos/extract-logo-amber-light.svg';
import type {
  BrandAccentPalette,
  ThemeMode,
} from '../domain/brand-theme.interface';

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

// Mapa estático associando cada combinação de paleta monocromática e tema ao seu SVG transparente
const LOGO_ASSET_MAP: Record<BrandAccentPalette, Record<ThemeMode, string>> = {
  cobalt: { dark: cobaltDarkUrl, light: cobaltLightUrl },
  emerald: { dark: emeraldDarkUrl, light: emeraldLightUrl },
  indigo: { dark: indigoDarkUrl, light: indigoLightUrl },
  amber: { dark: amberDarkUrl, light: amberLightUrl },
};

/**
 * Resolve o caminho do ícone SVG transparente correspondente à paleta e ao tema atuais.
 */
const logoSrc = computed<string>(() => {
  // Consulta diretamente a tabela de variantes claro/escuro da paleta selecionada
  return LOGO_ASSET_MAP[props.palette][props.theme];
});
</script>

<template>
  <img
    :src="logoSrc"
    :width="props.size"
    :height="props.size"
    :alt="`Ícone Extract (${props.palette} · ${props.theme})`"
    class="extract-logo"
    draggable="false"
  />
</template>

<style scoped>
.extract-logo {
  display: block;
  flex-shrink: 0;
  object-fit: contain;
  user-select: none;
}
</style>
