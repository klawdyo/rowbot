<script setup lang="ts">
import { Check, X } from '@lucide/vue';
import type { BrandAccentPalette } from '../domain/brand-theme.interface';
import { useThemeStore } from '../store/use-theme-store';
import ExtractLogo from './ExtractLogo.vue';

const themeStore = useThemeStore();

/**
 * Seleciona a paleta monocromática clicada e atualiza toda a interface em tempo real.
 */
function handleSelectPalette(paletteId: BrandAccentPalette): void {
  // Aplica a paleta escolhida na store Pinia de tema e marca
  themeStore.setAccentPalette(paletteId);
}

/**
 * Fecha o painel lateral de comparação das opções da logo.
 */
function handleCloseGallery(): void {
  // Atualiza o estado de visibilidade do painel de galeria
  themeStore.setLogoGalleryOpen(false);
}
</script>

<template>
  <aside
    v-if="themeStore.logoGalleryOpen"
    class="gallery-backdrop"
    role="dialog"
    aria-label="Opções de logo do Extract"
    @click.self="handleCloseGallery"
  >
    <div class="gallery-drawer">
      <header class="gallery-header">
        <div>
          <h2 class="gallery-title">Opções de Logo e Cor de Acento</h2>
          <p class="gallery-subtitle">
            Ícone monocromático com gradientes sutis e fundo transparente em versões calibradas para fundo escuro e fundo claro.
          </p>
        </div>
        <button
          type="button"
          class="icon-btn"
          aria-label="Fechar opções de logo"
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
          :class="{ 'is-selected': themeStore.accentPalette === option.id }"
        >
          <div class="palette-row-header">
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
            <button
              type="button"
              class="select-btn"
              :class="{ 'is-active': themeStore.accentPalette === option.id }"
              @click="handleSelectPalette(option.id)"
            >
              <Check
                v-if="themeStore.accentPalette === option.id"
                :size="14"
                :stroke-width="2"
              />
              <span>{{ themeStore.accentPalette === option.id ? 'Aplicada' : 'Testar na tela' }}</span>
            </button>
          </div>

          <div class="surface-pair">
            <div class="preview-surface preview-dark">
              <span class="surface-caption">Fundo escuro</span>
              <div class="icon-scale-strip">
                <ExtractLogo :palette="option.id" theme="dark" :size="42" />
                <ExtractLogo :palette="option.id" theme="dark" :size="24" />
                <ExtractLogo :palette="option.id" theme="dark" :size="16" />
              </div>
              <span class="file-hint mono-data">extract-logo-{{ option.id }}-dark.svg</span>
            </div>

            <div class="preview-surface preview-light">
              <span class="surface-caption">Fundo claro</span>
              <div class="icon-scale-strip">
                <ExtractLogo :palette="option.id" theme="light" :size="42" />
                <ExtractLogo :palette="option.id" theme="light" :size="24" />
                <ExtractLogo :palette="option.id" theme="light" :size="16" />
              </div>
              <span class="file-hint mono-data">extract-logo-{{ option.id }}-light.svg</span>
            </div>
          </div>
        </section>
      </div>
    </div>
  </aside>
</template>

<style scoped>
.gallery-backdrop {
  position: fixed;
  inset: 0;
  z-index: 60;
  display: flex;
  justify-content: flex-end;
  background-color: rgba(10, 12, 16, 0.55);
}

.gallery-drawer {
  width: 540px;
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
  margin: 4px 0 0;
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
}

.icon-btn:hover {
  background-color: var(--bg-surface-hover);
  color: var(--text-primary);
}

.gallery-list {
  flex: 1;
  overflow-y: auto;
  padding: 12px 16px 16px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.palette-row {
  padding: 10px 12px;
  border-radius: 6px;
  border: 1px solid var(--border-subtle);
  background-color: var(--bg-editor);
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.palette-row.is-selected {
  border-color: var(--accent-primary);
}

.palette-row-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.palette-meta {
  display: flex;
  align-items: center;
  gap: 10px;
}

.palette-dot {
  width: 12px;
  height: 12px;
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
  margin: 2px 0 0;
  font-size: 12px;
  color: var(--text-secondary);
}

.select-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 10px;
  border-radius: 5px;
  border: 1px solid var(--border-strong);
  background-color: var(--bg-surface);
  color: var(--text-primary);
  font-size: 12px;
  font-weight: 500;
  white-space: nowrap;
}

.select-btn:hover {
  background-color: var(--bg-surface-hover);
}

.select-btn.is-active {
  background-color: var(--accent-button-bg);
  border-color: var(--accent-button-bg);
  color: var(--text-on-accent);
}

.surface-pair {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
}

.preview-surface {
  padding: 9px 10px;
  border-radius: 5px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.preview-dark {
  background-color: #16191e;
  border: 1px solid #2a303b;
  color: #a4aebd;
}

.preview-light {
  background-color: #ffffff;
  border: 1px solid #dce2ea;
  color: #4a5568;
}

.surface-caption {
  font-size: 11px;
  font-weight: 500;
}

.icon-scale-strip {
  display: flex;
  align-items: flex-end;
  gap: 14px;
  padding: 4px 0;
}

.file-hint {
  font-size: 10.5px;
  opacity: 0.85;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
