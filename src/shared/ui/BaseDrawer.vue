<script setup lang="ts">
import { X } from '@lucide/vue';

interface IBaseDrawerProps {
  open: boolean;
  title: string;
  subtitle?: string;
  ariaLabel?: string;
  width?: string;
  closeLabel?: string;
}

withDefaults(defineProps<IBaseDrawerProps>(), {
  subtitle: '',
  ariaLabel: '',
  width: '420px',
  closeLabel: 'Fechar painel',
});

const emit = defineEmits<{
  close: [];
}>();
</script>

<template>
  <Transition name="extract-drawer">
    <aside
      v-if="open"
      class="base-drawer-backdrop"
      role="dialog"
      :aria-label="ariaLabel || title"
      @click.self="emit('close')"
    >
      <div class="base-drawer-panel" :style="{ width }">
        <header class="base-drawer-header">
          <div class="base-drawer-heading">
            <h2 class="base-drawer-title">{{ title }}</h2>
            <p v-if="subtitle" class="base-drawer-subtitle">{{ subtitle }}</p>
          </div>
          <button
            type="button"
            class="icon-btn"
            :aria-label="closeLabel"
            @click="emit('close')"
          >
            <X :size="16" :stroke-width="1.75" />
          </button>
        </header>

        <div class="base-drawer-body">
          <slot />
        </div>

        <footer v-if="$slots.footer" class="base-drawer-footer">
          <slot name="footer" />
        </footer>
      </div>
    </aside>
  </Transition>
</template>

<style scoped>
.base-drawer-backdrop {
  position: fixed;
  top: 40px;
  right: 0;
  bottom: 0;
  left: 0;
  z-index: 60;
  background: rgba(0, 0, 0, 0.45);
  display: flex;
  justify-content: flex-end;
}

.base-drawer-panel {
  max-width: 94vw;
  height: 100%;
  background: var(--bg-sidebar);
  border-left: 1px solid var(--border-subtle);
  box-shadow: var(--shadow-drawer);
  display: flex;
  flex-direction: column;
}

.base-drawer-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  padding: 16px 18px;
  border-bottom: 1px solid var(--border-subtle);
}

.base-drawer-heading {
  min-width: 0;
}

.base-drawer-title {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
  color: var(--text-primary);
}

.base-drawer-subtitle {
  margin: 4px 0 0;
  font-size: 12px;
  line-height: 1.45;
  color: var(--text-secondary);
}

.base-drawer-body {
  flex: 1;
  overflow-y: auto;
  padding: 16px 18px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.base-drawer-footer {
  padding: 14px 18px;
  border-top: 1px solid var(--border-subtle);
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}

/* Transição suave padrão do sistema para gavetas laterais */
.extract-drawer-enter-active,
.extract-drawer-leave-active {
  transition: opacity 0.2s ease;
}

.extract-drawer-enter-active .base-drawer-panel,
.extract-drawer-leave-active .base-drawer-panel {
  transition: transform 0.24s cubic-bezier(0.16, 1, 0.3, 1);
}

.extract-drawer-enter-from,
.extract-drawer-leave-to {
  opacity: 0;
}

.extract-drawer-enter-from .base-drawer-panel,
.extract-drawer-leave-to .base-drawer-panel {
  transform: translateX(28px);
}
</style>
