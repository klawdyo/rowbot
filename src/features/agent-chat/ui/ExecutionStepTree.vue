<script setup lang="ts">
import { computed, ref } from 'vue';
import {
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Cloud,
  Loader2,
  Lock,
  XCircle,
} from '@lucide/vue';
import type {
  IChatExecutionStep,
  IExecutionStepPayload,
} from '../domain/agent-chat.interface';
import { renderChatMarkdown } from '../domain/markdown-renderer.service';

const props = defineProps<{
  steps: IChatExecutionStep[];
}>();

const groupExpanded = ref(false);
const expandedStepIds = ref<Record<string, boolean>>({});

const hasLiveRunningStep = computed(() =>
  props.steps.some((step) => step.status === 'running' || step.status === 'blocked'),
);

const isGroupOpen = computed(() => groupExpanded.value || hasLiveRunningStep.value);

/**
 * Alterna a expansão do bloco hierárquico de etapas da resposta.
 */
function toggleGroup(): void {
  groupExpanded.value = !isGroupOpen.value;
}

/**
 * Alterna a abertura individual de um passo para inspecionar os dados enviados e recebidos.
 */
function toggleStepDetails(step: IChatExecutionStep): void {
  if (!hasPayloads(step)) {
    return;
  }
  expandedStepIds.value[step.id] = !expandedStepIds.value[step.id];
}

/**
 * Verifica se uma etapa possui payloads detalhados de entrada ou saída para inspeção.
 */
function hasPayloads(step: IChatExecutionStep): boolean {
  return Boolean(step.inputPayload || step.outputPayload);
}

/**
 * Extrai colunas e linhas quando o payload está no formato tabular.
 */
function extractTablePayload(data: unknown): {
  columns: Array<{ id: string; header: string }>;
  rows: Array<{ id: string; cells: Record<string, string> }>;
} | null {
  if (!data || typeof data !== 'object' || !('rows' in data)) {
    return null;
  }
  const candidate = data as {
    columns?: Array<{ id?: string; header?: string }>;
    rows?: Array<{ id?: string; cells?: Record<string, string> }>;
  };
  if (!Array.isArray(candidate.rows)) {
    return null;
  }
  const rows = candidate.rows.slice(0, 12).map((r, idx) => ({
    id: r.id ?? `row-${idx}`,
    cells: r.cells ?? {},
  }));
  const columns =
    Array.isArray(candidate.columns) && candidate.columns.length > 0
      ? candidate.columns.map((c, idx) => ({
          id: c.id ?? `col-${idx}`,
          header: c.header ?? c.id ?? `Col ${idx + 1}`,
        }))
      : Object.keys(rows[0]?.cells ?? {}).map((key) => ({ id: key, header: key }));

  return { columns, rows };
}

/**
 * Formata e colore sintaticamente um objeto JSON para exibição segura nos logs expansíveis.
 */
function highlightJsonToHtml(data: unknown): string {
  const rawJson = typeof data === 'string' ? data : JSON.stringify(data, null, 2);
  const escaped = rawJson
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

  return escaped.replace(
    /("(\\u[a-zA-Z0-9]{4}|\\[^u]|[^\\"])*"(\s*:)?|\b(true|false|null)\b|-?\d+(?:\.\d*)?(?:[eE][+\-]?\d+)?)/g,
    (match) => {
      let cls = 'json-number';
      if (/^"/.test(match)) {
        cls = /:$/.test(match) ? 'json-key' : 'json-string';
      } else if (/true|false/.test(match)) {
        cls = 'json-boolean';
      } else if (/null/.test(match)) {
        cls = 'json-null';
      }
      return `<span class="${cls}">${match}</span>`;
    },
  );
}

/**
 * Converte payload de texto ou Markdown em HTML sanitizado para leitura no log.
 */
function renderPayloadMarkdown(payload: IExecutionStepPayload): string {
  const text = typeof payload.data === 'string' ? payload.data : JSON.stringify(payload.data, null, 2);
  return renderChatMarkdown(text);
}
</script>

<template>
  <div class="steps-hierarchy">
    <button
      type="button"
      class="steps-group-toggle"
      :aria-expanded="isGroupOpen"
      @click="toggleGroup"
    >
      <ChevronDown v-if="isGroupOpen" :size="13" :stroke-width="2" />
      <ChevronRight v-else :size="13" :stroke-width="2" />
      <Loader2 v-if="hasLiveRunningStep" :size="12" :stroke-width="2" class="extract-spin" />
      <span>
        {{
          hasLiveRunningStep
            ? `Executando (${steps.length} etapa(s))...`
            : `Etapas de execução (${steps.length})`
        }}
      </span>
    </button>

    <Transition name="steps-collapse">
      <div v-if="isGroupOpen" class="steps-tree-body">
        <TransitionGroup name="step-arrive" tag="div" class="steps-list">
          <div v-for="step in steps" :key="step.id" class="step-node">
            <button
              type="button"
              class="step-row"
              :class="{
                'is-clickable': hasPayloads(step),
                'is-expanded': Boolean(expandedStepIds[step.id]),
              }"
              @click="toggleStepDetails(step)"
            >
              <span class="step-left">
                <ChevronDown
                  v-if="hasPayloads(step) && expandedStepIds[step.id]"
                  :size="12"
                  :stroke-width="2"
                  class="step-chevron"
                />
                <ChevronRight
                  v-else-if="hasPayloads(step)"
                  :size="12"
                  :stroke-width="2"
                  class="step-chevron"
                />
                <CheckCircle2
                  v-if="step.status === 'done'"
                  :size="12"
                  :stroke-width="2"
                  class="step-icon-ok"
                />
                <Loader2
                  v-else-if="step.status === 'running'"
                  :size="12"
                  :stroke-width="2"
                  class="extract-spin step-icon-running"
                />
                <XCircle
                  v-else
                  :size="12"
                  :stroke-width="2"
                  class="step-icon-warn"
                />
                <span class="step-label">{{ step.label }}</span>
              </span>

              <span class="step-right">
                <span v-if="step.durationMs !== undefined" class="step-duration mono-data">
                  {{ step.durationMs }}ms
                </span>
                <span class="step-scope" :class="step.scope === 'local' ? 'scope-local' : 'scope-cloud'">
                  <Lock v-if="step.scope === 'local'" :size="10" :stroke-width="2" />
                  <Cloud v-else :size="10" :stroke-width="2" />
                  {{ step.scope === 'local' ? 'Local' : 'Nuvem' }}
                </span>
              </span>
            </button>

            <Transition name="steps-collapse">
              <div
                v-if="hasPayloads(step) && expandedStepIds[step.id]"
                class="step-payloads"
              >
                <div
                  v-for="(payload, pIdx) in [step.inputPayload, step.outputPayload].filter((p): p is IExecutionStepPayload => Boolean(p))"
                  :key="pIdx"
                  class="payload-block"
                >
                  <div class="payload-label">{{ payload.label }}</div>

                  <div
                    v-if="payload.format === 'table' && extractTablePayload(payload.data)"
                    class="payload-table-wrap"
                  >
                    <table class="payload-table">
                      <thead>
                        <tr>
                          <th
                            v-for="col in extractTablePayload(payload.data)!.columns"
                            :key="col.id"
                          >
                            {{ col.header }}
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr
                          v-for="row in extractTablePayload(payload.data)!.rows"
                          :key="row.id"
                        >
                          <td
                            v-for="col in extractTablePayload(payload.data)!.columns"
                            :key="col.id"
                          >
                            {{ row.cells[col.id] ?? '—' }}
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>

                  <pre
                    v-else-if="payload.format === 'json'"
                    class="payload-json mono-data"
                    v-html="highlightJsonToHtml(payload.data)"
                  />

                  <div
                    v-else
                    class="payload-markdown markdown-body"
                    v-html="renderPayloadMarkdown(payload)"
                  />
                </div>
              </div>
            </Transition>
          </div>
        </TransitionGroup>
      </div>
    </Transition>
  </div>
</template>

<style scoped>
.steps-hierarchy {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.steps-group-toggle {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  align-self: flex-start;
  padding: 4px 8px;
  border-radius: 5px;
  border: 1px solid var(--border-subtle);
  background-color: var(--bg-shell);
  color: var(--text-secondary);
  font-size: 11.5px;
  font-weight: 500;
  cursor: pointer;
}

.steps-group-toggle:hover {
  background-color: var(--bg-surface-hover);
  color: var(--text-primary);
}

.steps-tree-body {
  padding-left: 10px;
  border-left: 1px solid var(--border-subtle);
}

.steps-list {
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.step-node {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.step-row {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 5px 8px;
  border-radius: 4px;
  border: 1px solid var(--border-subtle);
  background-color: var(--bg-shell);
  font-size: 11.5px;
  color: var(--text-secondary);
  text-align: left;
  cursor: default;
}

.step-row.is-clickable {
  cursor: pointer;
}

.step-row.is-clickable:hover {
  background-color: var(--bg-surface-hover);
  border-color: var(--border-strong);
}

.step-left {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.step-chevron {
  flex-shrink: 0;
  color: var(--text-muted);
}

.step-label {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.step-right {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}

.step-duration {
  font-size: 10.5px;
  color: var(--text-muted);
}

.step-icon-ok {
  color: var(--status-ok-text);
  flex-shrink: 0;
}

.step-icon-running {
  color: var(--accent-text);
  flex-shrink: 0;
}

.step-icon-warn {
  color: var(--status-warning-text);
  flex-shrink: 0;
}

.step-scope {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 1px 6px;
  border-radius: 999px;
  font-size: 10px;
  font-weight: 500;
}

.scope-local {
  color: var(--status-ok-text);
  background-color: var(--status-ok-bg);
}

.scope-cloud {
  color: var(--status-warning-text);
  background-color: var(--status-warning-bg);
}

.step-payloads {
  margin-left: 14px;
  padding: 8px;
  border-radius: 5px;
  border: 1px solid var(--border-subtle);
  background-color: var(--bg-editor);
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.payload-block {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.payload-label {
  font-size: 10.5px;
  font-weight: 600;
  color: var(--text-muted);
  text-transform: uppercase;
  letter-spacing: 0.03em;
}

.payload-json {
  margin: 0;
  padding: 8px;
  border-radius: 4px;
  background-color: var(--bg-shell);
  border: 1px solid var(--border-subtle);
  font-size: 11px;
  line-height: 1.45;
  overflow-x: auto;
  max-height: 220px;
  color: var(--text-primary);
}

.payload-json :deep(.json-key) {
  color: var(--accent-text);
}

.payload-json :deep(.json-string) {
  color: var(--status-ok-text);
}

.payload-json :deep(.json-number) {
  color: var(--status-warning-text);
}

.payload-json :deep(.json-boolean),
.payload-json :deep(.json-null) {
  color: var(--status-error-text);
}

.payload-table-wrap {
  overflow-x: auto;
  max-height: 200px;
  border: 1px solid var(--border-subtle);
  border-radius: 4px;
}

.payload-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 11px;
}

.payload-table th,
.payload-table td {
  padding: 4px 8px;
  border-bottom: 1px solid var(--border-subtle);
  text-align: left;
  white-space: nowrap;
}

.payload-table th {
  background-color: var(--bg-shell);
  color: var(--text-secondary);
  font-weight: 600;
}

.payload-markdown {
  font-size: 12px;
  line-height: 1.45;
  color: var(--text-primary);
}

.step-arrive-enter-active {
  transition: opacity 0.24s cubic-bezier(0.22, 1, 0.36, 1),
    transform 0.24s cubic-bezier(0.22, 1, 0.36, 1);
}

.step-arrive-enter-from {
  opacity: 0;
  transform: translateY(6px);
}

.steps-collapse-enter-active,
.steps-collapse-leave-active {
  transition: opacity 0.18s ease, transform 0.18s ease;
}

.steps-collapse-enter-from,
.steps-collapse-leave-to {
  opacity: 0;
  transform: translateY(-4px);
}

@media (prefers-reduced-motion: reduce) {
  .step-arrive-enter-active,
  .steps-collapse-enter-active,
  .steps-collapse-leave-active {
    transition: none;
  }
}
</style>
