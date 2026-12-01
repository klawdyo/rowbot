import { defineStore } from 'pinia';
import { ref } from 'vue';

export type ToastTone = 'info' | 'success' | 'error';

export interface IToastNotification {
  id: string;
  message: string;
  tone: ToastTone;
}

/**
 * Gerencia notificações toast flutuantes temporárias no canto inferior direito sem deslocar o layout.
 */
export const useToastStore = defineStore('toast-notifications', () => {
  const items = ref<IToastNotification[]>([]);

  /**
   * Exibe um novo toast temporário com remoção automática após o tempo configurado.
   */
  function pushToast(message: string, tone: ToastTone = 'info', durationMs = 4500): string {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    items.value.push({ id, message, tone });

    // Agenda remoção automática sem bloquear testes ou interações
    if (durationMs > 0) {
      setTimeout(() => {
        dismissToast(id);
      }, durationMs);
    }

    return id;
  }

  /**
   * Remove manualmente uma notificação toast pelo seu identificador.
   */
  function dismissToast(id: string): void {
    items.value = items.value.filter((item) => item.id !== id);
  }

  return {
    items,
    pushToast,
    dismissToast,
  };
});
