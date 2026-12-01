<script setup lang="ts">
import { Check, X } from '@lucide/vue';
import type {
  BrandAccentPalette,
  ThemeMode,
} from '../domain/brand-theme.interface';
import { useThemeStore } from '../store/use-theme-store';
import ExtractLogo from './ExtractLogo.vue';

const themeStore = useThemeStore();

/**
 * Aplica em 1 único clique a combinação exata de paleta monocromática e modo (escuro ou claro).
 */
function handlePickVariant(paletteId: BrandAccentPalette, mode: ThemeMode): void {
  // Atualiza simultaneamente a paleta de acento/logo e o tema claro/escuro na store
  themeStore.setAccentPalette(paletteId);
  themeStore.setThemeMode(mode);
}

/**
 * Verifica se uma combinação específica de paleta e modo está atualmente ativa.
 */
function isVariantActive(paletteId: BrandAccentPalette, mode: ThemeMode): boolean {
  // Compara os dois atributos ativos na store Pinia
  return themeStore.accentPalette === paletteId && themeStore.themeMode === mode;
}

/**
 * Fecha o painel lateral de escolha de tema e cor da logo.
 */
function handleCloseGallery(): void {
  themeStore.setLogoGalleryOpen(false);
}
</script>

<template>
  <aside
    v-if="themeStore.logoGalleryOpen"
    class="gallery-backdrop"
    role="dialog"
    aria-label="Tema e opções de logo do Extract"
    @click.self="handleCloseGallery"
  >
    <div class="gallery-drawer">
      <header class="gallery-header">
        <div>
          <h2 class="gallery-title">Tema e Logo</h2>
          <p class="gallery-subtitle">
            Clique diretamente na versão escura ou clara da cor desejada para aplicar na hora.
          </p>
        </div>
        <button
          type="button"
          class="icon-btn"
          aria-label="Fechar painel de tema e logo"
          @click="handleCloseGallery"
        >
          <X :size="16" :stroke-width="1.75" />
        </button>
      </header>

      <div class="gallery-list">
        <section
          v-for="option in themeStore.paletteOptions"
          :key="option.id"
          class="palette-row"
        >
          <div class="palette-meta">
            <span
              class="palette-dot"
              :style="{
                backgroundColor:
                  themeStore.themeMode === 'dark' ? option.darkSwatch : option.lightSwatch,
              }"
            />
            <div>
              <h3 class="palette-name">{{ option.label }}</h3>
              <p class="palette-desc">{{ option.description }}</p>
            </div>
          </div>

          <!-- Cartões diretamente clicáveis: 1 clique aplica tema (escuro/claro) + cor da logo -->
          <div class="surface-pair">
            <button
              type="button"
              class="preview-surface preview-dark"
              :class="{ 'is-active': isVariantActive(option.id, 'dark') }"
              :aria-pressed="isVariantActive(option.id, 'dark')"
              @click="handlePickVariant(option.id, 'dark')"
            >
              <div class="surface-top">
                <span class="surface-caption">Escuro</span>
                <span v-if="isVariantActive(option.id, 'dark')" class="active-check">
                  <Check :size="12" :stroke-width="2.5" />
                </span>
              </div>
              <div class="icon-scale-strip">
                <ExtractLogo :palette="option.id" theme="dark" :size="40" />
                <ExtractLogo :palette="option.id" theme="dark" :size="24" />
                <ExtractLogo :palette="option.id" theme="dark" :size="16" />
              </div>
            </button>

            <button
              type="button"
              class="preview-surface preview-light"
              :class="{ 'is-active': isVariantActive(option.id, 'light') }"
              :aria-pressed="isVariantActive(option.id, 'light')"
              @click="handlePickVariant(option.id, 'light')"
            >
              <div class="surface-top">
                <span class="surface-caption">Claro</span>
                <span v-if="isVariantActive(option.id, 'light')" class="active-check">
                  <Check :size="12" :stroke-width="2.5" />
                </span>
              </div>
              <div class="icon-scale-strip">
                <ExtractLogo :palette="option.id" theme="light" :size="40" />
                <ExtractLogo :palette="option.id" theme="light" :size="24" />
                <ExtractLogo :palette="option.id" theme="light" :size="16" />
              </div>
            </button>
          </div>
        </section>
      </div>
    </div>
  </aside>
</template>

<style scoped>
/* Começa abaixo da Title Bar de 40px para nunca colidir com os controles nativos Minimizar/Maximizar/Fechar */
.gallery-backdrop {
  position: fixed;
  top: 40px;
  right: 0;
  bottom: 0;
  left: 0;
  z-index: 60;
  display: flex;
  justify-content: flex-end;
  background-color: rgba(10, 12, 16, 0.55);
}

.gallery-drawer {
  width: 470px;
  max-width: 94vw;
  height: 100%;
  display: flex;
  flex-direction: column;
  background-color: var(--bg-sidebar);
  border-left: 1px solid var(--border-subtle);
  box-shadow: var(--shadow-drawer);
}

.gallery-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  padding: 14px 18px;
  border-bottom: 1px solid var(--border-subtle);
}

.gallery-title {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
  color: var(--text-primary);
}

.gallery-subtitle {
  margin: 3px 0 0;
  font-size: 12px;
  color: var(--text-secondary);
}

.icon-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border-radius: 5px;
  border: 1px solid transparent;
  background: transparent;
  color: var(--text-secondary);
  transition: background-color 120ms ease, color 120ms ease;
}

.icon-btn:hover {
  background-color: var(--bg-surface-hover);
  color: var(--text-primary);
}

.gallery-list {
  flex: 1;
  overflow-y: auto;
  padding: 14px 16px 18px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.palette-row {
  padding: 11px 13px;
  border-radius: 6px;
  border: 1px solid var(--border-subtle);
  background-color: var(--bg-editor);
  display: flex;
  flex-direction: column;
  gap: 9px;
}

.palette-meta {
  display: flex;
  align-items: center;
  gap: 9px;
}

.palette-dot {
  width: 11px;
  height: 11px;
  border-radius: 50%;
  flex-shrink: 0;
}

.palette-name {
  margin: 0;
  font-size: 13px;
  font-weight: 600;
  color: var(--text-primary);
}

.palette-desc {
  margin: 1px 0 0;
  font-size: 11.5px;
  color: var(--text-secondary);
}

.surface-pair {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 9px;
}

.preview-surface {
  padding: 10px 12px;
  border-radius: 6px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  text-align: left;
  transition: border-color 140ms ease, background-color 140ms ease, transform 120ms ease;
}

.preview-dark {
  background-color: #16191e;
  border: 1px solid #2e3542;
  color: #c2cbd8;
}

.preview-dark:hover {
  background-color: #1f252e;
  border-color: #5c687e;
}

.preview-light {
  background-color: #ffffff;
  border: 1px solid #cfd7e2;
  color: #3a4556;
}

.preview-light:hover {
  background-color: #f4f7fb;
  border-color: #8b9bb3;
}

.preview-surface.is-active {
  border-color: var(--accent-primary);
  box-shadow: 0 0 0 1px var(--accent-primary);
}

.surface-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
}

.surface-caption {
  font-size: 11.5px;
  font-weight: 600;
}

.active-check {
  width: 18px;
  height: 18px;
  border-radius: 50%;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background-color: var(--accent-button-bg);
  color: var(--text-on-accent);
}

.icon-scale-strip {
  display: flex;
  align-items: flex-end;
  gap: 12px;
}
</style>
