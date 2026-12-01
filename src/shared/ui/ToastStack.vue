<script setup lang="ts">
import { AlertCircle, CheckCircle2, Info, X } from '@lucide/vue';
import { useToastStore } from '../store/use-toast-store';

const toastStore = useToastStore();
</script>

<template>
  <div class="toast-stack" aria-live="polite" aria-label="Notificações do sistema">
    <TransitionGroup name="extract-toast">
      <div
        v-for="toast in toastStore.items"
        :key="toast.id"
        class="toast-card"
        :class="`tone-${toast.tone}`"
        role="status"
      >
        <CheckCircle2 v-if="toast.tone === 'success'" :size="15" :stroke-width="2" class="toast-icon" />
        <AlertCircle v-else-if="toast.tone === 'error'" :size="15" :stroke-width="2" class="toast-icon" />
        <Info v-else :size="15" :stroke-width="2" class="toast-icon" />
        <span class="toast-message">{{ toast.message }}</span>
        <button
          type="button"
          class="toast-close"
          aria-label="Fechar notificação"
          @click="toastStore.dismissToast(toast.id)"
        >
          <X :size="13" :stroke-width="2" />
        </button>
      </div>
    </TransitionGroup>
  </div>
</template>

<style scoped>
.toast-stack {
  position: fixed;
  right: 16px;
  bottom: 36px;
  z-index: 90;
  display: flex;
  flex-direction: column;
  gap: 8px;
  max-width: min(420px, calc(100vw - 32px));
  pointer-events: none;
}

.toast-card {
  pointer-events: auto;
  display: flex;
  align-items: center;
  gap: 9px;
  padding: 10px 12px;
  border-radius: 7px;
  border: 1px solid var(--border-strong);
  background: var(--bg-surface);
  color: var(--text-primary);
  font-size: 12px;
  line-height: 1.4;
  box-shadow: var(--shadow-popover);
}

.toast-card.tone-success {
  border-color: var(--status-success-border);
}

.toast-card.tone-success .toast-icon {
  color: var(--status-success-text);
}

.toast-card.tone-error {
  border-color: var(--status-error-border);
}

.toast-card.tone-error .toast-icon {
  color: var(--status-error-text);
}

.toast-card.tone-info .toast-icon {
  color: var(--accent-text);
}

.toast-icon {
  flex-shrink: 0;
}

.toast-message {
  flex: 1;
  min-width: 0;
}

.toast-close {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: none;
  background: transparent;
  color: var(--text-muted);
  cursor: pointer;
  padding: 2px;
  border-radius: 4px;
}

.toast-close:hover {
  color: var(--text-primary);
  background: var(--bg-surface-hover);
}

.extract-toast-enter-active,
.extract-toast-leave-active {
  transition: opacity 0.2s ease, transform 0.22s cubic-bezier(0.16, 1, 0.3, 1);
}

.extract-toast-enter-from,
.extract-toast-leave-to {
  opacity: 0;
  transform: translateY(10px) scale(0.98);
}
</style>
