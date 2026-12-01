<script setup lang="ts">
import { Check, Moon, Sun, X } from '@lucide/vue';
import type {
  BrandAccentPalette,
  ThemeMode,
} from '../domain/brand-theme.interface';
import { useThemeStore } from '../store/use-theme-store';
import ExtractLogo from './ExtractLogo.vue';

const themeStore = useThemeStore();

/**
 * Alterna imediatamente o tema visual entre Claro e Escuro sincronizando o chrome da janela Electron.
 */
function handleSelectTheme(mode: ThemeMode): void {
  themeStore.setThemeMode(mode);
}

/**
 * Seleciona a paleta monocromática clicada e atualiza toda a interface e o ícone do aplicativo em tempo real.
 */
function handleSelectPalette(paletteId: BrandAccentPalette): void {
  themeStore.setAccentPalette(paletteId);
}

/**
 * Fecha o painel unificado de tema e opções da logo.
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
          <h2 class="gallery-title">Tema e Aparência</h2>
          <p class="gallery-subtitle">
            Escolha entre tema claro ou escuro e selecione a cor monocromática da logo do Extract.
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
        <!-- Seletor direto de Tema Claro / Escuro em 1 clique -->
        <section class="theme-mode-section" aria-label="Modo de tema da interface">
          <h3 class="section-label">Modo de Tema</h3>
          <div class="theme-mode-grid">
            <button
              type="button"
              class="theme-option-btn"
              :class="{ 'is-active': themeStore.themeMode === 'dark' }"
              @click="handleSelectTheme('dark')"
            >
              <Moon :size="15" :stroke-width="1.75" />
              <div class="theme-option-text">
                <strong>Escuro</strong>
                <span>Fundo grafite estilo VS Code</span>
              </div>
              <Check v-if="themeStore.themeMode === 'dark'" :size="14" :stroke-width="2" />
            </button>

            <button
              type="button"
              class="theme-option-btn"
              :class="{ 'is-active': themeStore.themeMode === 'light' }"
              @click="handleSelectTheme('light')"
            >
              <Sun :size="15" :stroke-width="1.75" />
              <div class="theme-option-text">
                <strong>Claro</strong>
                <span>Superfície limpa de alto contraste</span>
              </div>
              <Check v-if="themeStore.themeMode === 'light'" :size="14" :stroke-width="2" />
            </button>
          </div>
        </section>

        <!-- Opções de cor monocromática da logo com prévia em fundo escuro e claro -->
        <h3 class="section-label">Cor Monocromática e Logo</h3>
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
                <h4 class="palette-name">{{ option.label }}</h4>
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
              <span>{{ themeStore.accentPalette === option.id ? 'Aplicada' : 'Aplicar' }}</span>
            </button>
          </div>

          <div class="surface-pair">
            <div class="preview-surface preview-dark">
              <span class="surface-caption">Fundo escuro</span>
              <div class="icon-scale-strip">
                <ExtractLogo :palette="option.id" theme="dark" :size="36" />
                <ExtractLogo :palette="option.id" theme="dark" :size="22" />
                <ExtractLogo :palette="option.id" theme="dark" :size="16" />
              </div>
            </div>

            <div class="preview-surface preview-light">
              <span class="surface-caption">Fundo claro</span>
              <div class="icon-scale-strip">
                <ExtractLogo :palette="option.id" theme="light" :size="36" />
                <ExtractLogo :palette="option.id" theme="light" :size="22" />
                <ExtractLogo :palette="option.id" theme="light" :size="16" />
              </div>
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
  width: 500px;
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
  gap: 10px;
}

.theme-mode-section {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-bottom: 4px;
}

.section-label {
  margin: 0;
  font-size: 12px;
  font-weight: 600;
  color: var(--text-secondary);
}

.theme-mode-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}

.theme-option-btn {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  border-radius: 6px;
  border: 1px solid var(--border-subtle);
  background-color: var(--bg-editor);
  color: var(--text-primary);
  text-align: left;
}

.theme-option-btn:hover {
  background-color: var(--bg-surface-hover);
}

.theme-option-btn.is-active {
  border-color: var(--accent-primary);
  background-color: var(--accent-soft);
}

.theme-option-text {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 1px;
}

.theme-option-text strong {
  font-size: 12.5px;
  font-weight: 600;
}

.theme-option-text span {
  font-size: 11px;
  color: var(--text-secondary);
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
  gap: 10px;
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
  font-size: 12.5px;
  font-weight: 600;
  color: var(--text-primary);
}

.palette-desc {
  margin: 1px 0 0;
  font-size: 11.5px;
  color: var(--text-secondary);
}

.select-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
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
  gap: 8px;
}

.preview-surface {
  padding: 8px 10px;
  border-radius: 5px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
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
  gap: 10px;
}
</style>
