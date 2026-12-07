<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue';
import { AlertTriangle, CheckCircle2, FileText, FunctionSquare, X } from '@lucide/vue';
import { evaluateFormulaPreviewForRow } from '../../data-validation/domain/computed-column-transform.service';
import type { IExtractedTable, ITableColumn } from '../../pdf-extraction/domain/extracted-table.interface';
import { highlightFormulaSyntax } from '../domain/formula-syntax-highlighter.service';

const props = defineProps<{
  open: boolean;
  table: IExtractedTable | null;
  column: ITableColumn | null;
  sampleRowId?: string | null;
}>();

const emit = defineEmits<{
  close: [];
  apply: [payload: { columnId: string; expression: string; description?: string }];
  convertToText: [columnId: string];
}>();

const expressionDraft = ref<string>('');
const descriptionDraft = ref<string>('');
const textareaRef = ref<HTMLTextAreaElement | null>(null);
const highlightPreRef = ref<HTMLPreElement | null>(null);

// Sincroniza rascunho toda vez que o modal abre para uma coluna
watch(
  () => [props.open, props.column?.id] as const,
  async ([isOpen]) => {
    if (!isOpen || !props.column) {
      return;
    }
    expressionDraft.value = props.column.computedDisplayExpression ?? '';
    descriptionDraft.value = props.column.computedDisplayDescription ?? '';
    await nextTick();
    textareaRef.value?.focus();
  },
  { immediate: true },
);

// HTML com destaque sintático leve para renderizar no overlay sincronizado com o textarea
const highlightedHtml = computed<string>(() => {
  // Adiciona quebra final para manter a altura do <pre> sincronizada com a última linha do textarea
  return `${highlightFormulaSyntax(expressionDraft.value)}\n`;
});

// Avalia a fórmula ao vivo na linha clicada (ou primeira linha) sem alterar a tabela
const livePreview = computed(() => {
  if (!props.table) {
    return { ok: false as const, error: 'Nenhuma tabela ativa.' };
  }
  return evaluateFormulaPreviewForRow(
    props.table,
    expressionDraft.value,
    props.sampleRowId ?? undefined,
  );
});

// Indica se a coluna já possui uma fórmula ativa que pode ser convertida para texto
const hasExistingFormula = computed<boolean>(() =>
  Boolean(props.column?.computedDisplayExpression?.trim()),
);

/**
 * Sincroniza o scroll vertical e horizontal do overlay colorido com o textarea transparente.
 */
function syncEditorScroll(): void {
  // Espelha scrollTop e scrollLeft para que cursor e texto colorido fiquem perfeitamente alinhados
  if (!textareaRef.value || !highlightPreRef.value) {
    return;
  }
  highlightPreRef.value.scrollTop = textareaRef.value.scrollTop;
  highlightPreRef.value.scrollLeft = textareaRef.value.scrollLeft;
}

/**
 * Insere uma referência de coluna (row["Cabeçalho"]) na posição atual do cursor no editor.
 */
function insertColumnReference(header: string): void {
  // Escapa aspas duplas internas no cabeçalho para manter expressão JS válida
  const escapedHeader = header.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
  const snippet = `row["${escapedHeader}"]`;
  const el = textareaRef.value;

  if (!el) {
    expressionDraft.value += snippet;
    return;
  }

  // Insere no ponto exato da seleção atual e reposiciona o cursor ao final do trecho inserido
  const start = el.selectionStart ?? expressionDraft.value.length;
  const end = el.selectionEnd ?? expressionDraft.value.length;
  expressionDraft.value =
    expressionDraft.value.slice(0, start) + snippet + expressionDraft.value.slice(end);

  void nextTick(() => {
    el.focus();
    const nextPos = start + snippet.length;
    el.setSelectionRange(nextPos, nextPos);
    syncEditorScroll();
  });
}

/**
 * Emite o evento de aplicação quando a expressão está preenchida e válida no preview.
 */
function handleApply(): void {
  // Impede envio sem coluna ou com expressão vazia
  if (!props.column || !expressionDraft.value.trim()) {
    return;
  }
  emit('apply', {
    columnId: props.column.id,
    expression: expressionDraft.value.trim(),
    description: descriptionDraft.value.trim() || undefined,
  });
}

/**
 * Emite o evento para materializar os valores calculados em texto editável e remover a fórmula.
 */
function handleConvertToText(): void {
  if (!props.column) {
    return;
  }
  emit('convertToText', props.column.id);
}
</script>

<template>
  <Teleport to="body">
    <div
      v-if="open && column && table"
      class="formula-modal-backdrop"
      role="dialog"
      aria-modal="true"
      :aria-label="`Editor de fórmula da coluna ${column.header}`"
      @click.self="emit('close')"
      @keydown.escape="emit('close')"
    >
      <div class="formula-modal-card">
        <header class="formula-modal-header">
          <div class="formula-title-group">
            <span class="formula-fx-badge">
              <FunctionSquare :size="14" :stroke-width="2" />
              <span>fx</span>
            </span>
            <div>
              <h2 class="formula-modal-title">Fórmula · {{ column.header }}</h2>
              <p class="formula-modal-subtitle">
                Expressão local em JS/TS. Após editar dados da tabela, clique em <strong>Recalcular</strong> no cabeçalho da coluna.
              </p>
            </div>
          </div>
          <button
            type="button"
            class="formula-close-btn"
            aria-label="Fechar editor de fórmula"
            @click="emit('close')"
          >
            <X :size="16" :stroke-width="1.8" />
          </button>
        </header>

        <div class="formula-modal-body">
          <!-- Chips clicáveis para inserir referências de colunas sem erro de digitação -->
          <div class="formula-columns-bar">
            <span class="formula-section-label">Inserir coluna:</span>
            <div class="formula-column-chips">
              <button
                v-for="col in table.columns"
                :key="col.id"
                type="button"
                class="column-chip-btn"
                :title="`Inserir row[&quot;${col.header}&quot;]`"
                @click="insertColumnReference(col.header)"
              >
                {{ col.header }}
              </button>
            </div>
          </div>

          <!-- Editor leve com overlay colorido (TypeScript/JS syntax highlighting) -->
          <div class="formula-field-group">
            <div class="formula-label-row">
              <label for="formula-code-input" class="formula-section-label">
                Expressão (helpers disponíveis: <code>row["Coluna"]</code>, <code>num(v)</code>, <code>str(v)</code>)
              </label>
            </div>

            <div class="code-editor-shell">
              <pre
                ref="highlightPreRef"
                class="code-editor-highlight"
                aria-hidden="true"
                v-html="highlightedHtml"
              />
              <textarea
                id="formula-code-input"
                ref="textareaRef"
                v-model="expressionDraft"
                class="code-editor-textarea"
                spellcheck="false"
                autocomplete="off"
                autocapitalize="off"
                placeholder='Ex.: num(row["Freq. (%)"]) >= 75 ? "Aprovado" : "Reprovado"'
                @scroll="syncEditorScroll"
                @keydown.ctrl.enter.prevent="handleApply"
              />
            </div>
          </div>

          <!-- Descrição opcional da regra -->
          <div class="formula-field-group">
            <label for="formula-desc-input" class="formula-section-label">
              Descrição legível (opcional)
            </label>
            <input
              id="formula-desc-input"
              v-model="descriptionDraft"
              type="text"
              class="formula-desc-input"
              placeholder="Ex.: Classifica aprovação com corte mínimo de 75%"
            />
          </div>

          <!-- Preview ao vivo na linha de amostra -->
          <div
            class="formula-preview-box"
            :class="livePreview.ok ? 'is-ok' : 'is-error'"
          >
            <CheckCircle2 v-if="livePreview.ok" :size="14" :stroke-width="2" class="preview-icon" />
            <AlertTriangle v-else :size="14" :stroke-width="2" class="preview-icon" />
            <div class="preview-content">
              <span class="preview-label">
                {{ livePreview.ok ? 'Prévia (linha de amostra):' : 'Erro na expressão:' }}
              </span>
              <code class="preview-value">
                {{ livePreview.ok ? livePreview.value : livePreview.error }}
              </code>
            </div>
          </div>
        </div>

        <footer class="formula-modal-footer">
          <button
            v-if="hasExistingFormula"
            type="button"
            class="convert-text-btn"
            title="Grava os valores calculados atuais como texto editável e remove a fórmula"
            @click="handleConvertToText"
          >
            <FileText :size="13" :stroke-width="1.8" />
            <span>Converter para texto</span>
          </button>
          <div class="footer-right-actions">
            <button type="button" class="secondary-btn" @click="emit('close')">
              Cancelar
            </button>
            <button
              type="button"
              class="primary-btn"
              :disabled="!expressionDraft.trim()"
              @click="handleApply"
            >
              Aplicar fórmula
            </button>
          </div>
        </footer>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.formula-modal-backdrop {
  position: fixed;
  inset: 0;
  z-index: 200;
  background-color: rgba(0, 0, 0, 0.56);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
}

.formula-modal-card {
  width: min(680px, 100%);
  max-height: 88vh;
  display: flex;
  flex-direction: column;
  border-radius: 10px;
  border: 1px solid var(--border-subtle);
  background-color: var(--bg-elevated, var(--bg-sidebar));
  box-shadow: var(--shadow-popover);
  overflow: hidden;
}

.formula-modal-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  padding: 14px 16px;
  border-bottom: 1px solid var(--border-subtle);
}

.formula-title-group {
  display: flex;
  align-items: flex-start;
  gap: 10px;
}

.formula-fx-badge {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 3px 7px;
  border-radius: 5px;
  background-color: var(--accent-soft);
  border: 1px solid var(--accent-border);
  color: var(--accent-text);
  font-size: 11.5px;
  font-weight: 700;
  font-family: var(--font-mono, monospace);
}

.formula-modal-title {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  color: var(--text-primary);
}

.formula-modal-subtitle {
  margin: 2px 0 0;
  font-size: 11.5px;
  color: var(--text-secondary);
}

.formula-close-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  border-radius: 5px;
  border: none;
  background: transparent;
  color: var(--text-muted);
  cursor: pointer;
}

.formula-close-btn:hover {
  background-color: var(--bg-surface-hover);
  color: var(--text-primary);
}

.formula-modal-body {
  padding: 14px 16px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  overflow-y: auto;
}

.formula-columns-bar {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.formula-section-label {
  font-size: 11.5px;
  font-weight: 500;
  color: var(--text-secondary);
}

.formula-section-label code {
  font-family: var(--font-mono, monospace);
  font-size: 11px;
  padding: 1px 4px;
  border-radius: 3px;
  background-color: var(--bg-surface);
  color: var(--text-primary);
}

.formula-column-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
}

.column-chip-btn {
  padding: 3px 8px;
  border-radius: 999px;
  border: 1px solid var(--border-subtle);
  background-color: var(--bg-surface);
  color: var(--text-primary);
  font-size: 11px;
  cursor: pointer;
  transition: border-color 120ms ease, background-color 120ms ease;
}

.column-chip-btn:hover {
  border-color: var(--accent-primary);
  background-color: var(--accent-soft);
  color: var(--accent-text);
}

.formula-field-group {
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.code-editor-shell {
  position: relative;
  min-height: 118px;
  border-radius: 6px;
  border: 1px solid var(--border-subtle);
  background-color: var(--bg-editor);
  overflow: hidden;
}

.code-editor-shell:focus-within {
  border-color: var(--accent-primary);
}

.code-editor-highlight,
.code-editor-textarea {
  margin: 0;
  padding: 10px 12px;
  width: 100%;
  min-height: 118px;
  max-height: 220px;
  font-family: var(--font-mono, 'Cascadia Code', 'Fira Code', Consolas, monospace);
  font-size: 12.5px;
  line-height: 1.55;
  tab-size: 2;
  white-space: pre-wrap;
  word-wrap: break-word;
  overflow: auto;
  box-sizing: border-box;
}

.code-editor-highlight {
  position: absolute;
  inset: 0;
  pointer-events: none;
  color: var(--text-primary);
}

.code-editor-textarea {
  position: relative;
  z-index: 1;
  border: none;
  outline: none;
  resize: vertical;
  background: transparent;
  color: transparent;
  caret-color: var(--text-primary);
}

.code-editor-textarea::placeholder {
  color: var(--text-muted);
}

/* Cores leves de destaque sintático JS/TS compatíveis com temas escuro e claro */
.code-editor-highlight :deep(.tok-string) {
  color: #7ee787;
}

.code-editor-highlight :deep(.tok-number) {
  color: #f2cc60;
}

.code-editor-highlight :deep(.tok-helper) {
  color: #79c0ff;
  font-weight: 600;
}

.code-editor-highlight :deep(.tok-keyword) {
  color: #ff7b72;
  font-weight: 600;
}

.code-editor-highlight :deep(.tok-operator) {
  color: #d2a8ff;
}

.code-editor-highlight :deep(.tok-punct) {
  color: var(--text-secondary);
}

:global([data-theme='light']) .code-editor-highlight :deep(.tok-string) {
  color: #116329;
}

:global([data-theme='light']) .code-editor-highlight :deep(.tok-number) {
  color: #953800;
}

:global([data-theme='light']) .code-editor-highlight :deep(.tok-helper) {
  color: #0550ae;
}

:global([data-theme='light']) .code-editor-highlight :deep(.tok-keyword) {
  color: #cf222e;
}

:global([data-theme='light']) .code-editor-highlight :deep(.tok-operator) {
  color: #8250df;
}

.formula-desc-input {
  width: 100%;
  padding: 7px 10px;
  border-radius: 6px;
  border: 1px solid var(--border-subtle);
  background-color: var(--bg-input, var(--bg-editor));
  color: var(--text-primary);
  font-size: 12px;
}

.formula-desc-input:focus {
  outline: none;
  border-color: var(--accent-primary);
}

.formula-preview-box {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 9px 11px;
  border-radius: 6px;
  font-size: 12px;
}

.formula-preview-box.is-ok {
  background-color: var(--accent-soft);
  border: 1px solid var(--accent-border);
  color: var(--text-primary);
}

.formula-preview-box.is-error {
  background-color: var(--status-error-bg);
  border: 1px solid var(--status-error-border);
  color: var(--status-error-text);
}

.preview-icon {
  margin-top: 1px;
  flex-shrink: 0;
}

.preview-content {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 6px;
}

.preview-label {
  font-weight: 600;
}

.preview-value {
  font-family: var(--font-mono, monospace);
  font-size: 12px;
}

.formula-modal-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 12px 16px;
  border-top: 1px solid var(--border-subtle);
}

.footer-right-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-left: auto;
}

.convert-text-btn,
.secondary-btn,
.primary-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 12px;
  border-radius: 6px;
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
}

.convert-text-btn,
.secondary-btn {
  border: 1px solid var(--border-subtle);
  background-color: var(--bg-surface);
  color: var(--text-primary);
}

.convert-text-btn:hover,
.secondary-btn:hover {
  background-color: var(--bg-surface-hover);
}

.primary-btn {
  border: 1px solid transparent;
  background-color: var(--accent-primary);
  color: var(--text-inverse, #ffffff);
}

.primary-btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}
</style>
