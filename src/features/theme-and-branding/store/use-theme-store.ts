import { defineStore } from 'pinia';
import { ref, watch } from 'vue';
import type {
  BrandAccentPalette,
  IBrandPaletteOption,
  ThemeMode,
} from '../domain/brand-theme.interface';

/**
 * Lista oficial das 4 opções monocromáticas da logo e acento disponíveis para escolha do usuário.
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
    id: 'indigo',
    label: 'Índigo Profundo',
    description: 'Sobriedade técnica para revisão prolongada de tabelas.',
    darkSwatch: '#6366F1',
    lightSwatch: '#4338CA',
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
 * Gerencia o tema visual (escuro/claro) e a paleta monocromática da logo com Pinia.
 */
export const useThemeStore = defineStore('theme-and-branding', () => {
  // Inicializa em modo escuro por padrão em alinhamento com a referência do VS Code
  const themeMode = ref<ThemeMode>('dark');
  const accentPalette = ref<BrandAccentPalette>('cobalt');
  const logoGalleryOpen = ref<boolean>(false);

  /**
   * Sincroniza os atributos data-theme e data-accent no DOM e atualiza o chrome nativo da janela Electron.
   */
  function applyDocumentAttributes(): void {
    // Protege ambientes de teste sem document.documentElement disponível
    if (typeof document !== 'undefined') {
      document.documentElement.setAttribute('data-theme', themeMode.value);
      document.documentElement.setAttribute('data-accent', accentPalette.value);
    }

    // Sincroniza cor do titleBarOverlay e ícone nativo quando rodando dentro do Electron
    if (typeof window !== 'undefined' && window.extractApi) {
      void window.extractApi.syncWindowChrome(themeMode.value, accentPalette.value);
    }
  }

  /**
   * Alterna entre tema escuro e tema claro mantendo a paleta monocromática selecionada.
   */
  function toggleThemeMode(): void {
    // Inverte o modo atual e sincroniza o DOM imediatamente
    themeMode.value = themeMode.value === 'dark' ? 'light' : 'dark';
    applyDocumentAttributes();
  }

  /**
   * Define explicitamente o tema claro ou escuro.
   */
  function setThemeMode(mode: ThemeMode): void {
    // Aplica o modo escolhido e reflete nos atributos do documento
    themeMode.value = mode;
    applyDocumentAttributes();
  }

  /**
   * Seleciona uma das 4 paletas monocromáticas da logo e cor de acento.
   */
  function setAccentPalette(palette: BrandAccentPalette): void {
    // Atualiza a paleta ativa e reflete nos tokens CSS do aplicativo
    accentPalette.value = palette;
    applyDocumentAttributes();
  }

  /**
   * Abre ou fecha o comparador visual das opções da logo em fundo claro e escuro.
   */
  function setLogoGalleryOpen(isOpen: boolean): void {
    // Atualiza a visibilidade da galeria de aprovação da logo
    logoGalleryOpen.value = isOpen;
  }

  // Observa mudanças reativas para manter o DOM sempre sincronizado
  watch([themeMode, accentPalette], () => {
    applyDocumentAttributes();
  }, { immediate: true });

  return {
    themeMode,
    accentPalette,
    logoGalleryOpen,
    paletteOptions: BRAND_PALETTE_OPTIONS,
    toggleThemeMode,
    setThemeMode,
    setAccentPalette,
    setLogoGalleryOpen,
  };
});
