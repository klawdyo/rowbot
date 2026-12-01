<script setup lang="ts">
import {
  AlertCircle,
  CheckCircle2,
  FileText,
  FolderArchive,
  Layers,
  Table2,
} from '@lucide/vue';
import { useWorkspaceStore } from '../store/use-workspace-store';

const workspaceStore = useWorkspaceStore();

/**
 * Abre um documento diretamente da lista de cache local na barra lateral.
 */
async function handleSelectCachedEntry(entryId: string): Promise<void> {
  // Carrega o documento salvo em ~/.extract/cache/<entryId>
  await workspaceStore.openCachedDocument(entryId);
}

/**
 * Traduz o identificador do perfil heurístico de extração para rótulo legível em português.
 */
function formatHeuristicProfileLabel(
  profile: 'standard' | 'dense-columns' | 'loose-alignment',
): string {
  // Mapeia cada perfil interno para sua descrição exibida na barra lateral
  switch (profile) {
    case 'dense-columns':
      return 'Colunas Densas';
    case 'loose-alignment':
      return 'Alinhamento Flexível';
    default:
      return 'Padrão';
  }
}

/**
 * Seleciona uma tabela específica do PDF ativo para inspeção na grade principal.
 */
function handleSelectTable(tableId: string): void {
  // Ativa a aba correspondente na store do workspace
  workspaceStore.selectTable(tableId);
}
</script>

<template>
  <aside class="explorer-sidebar" aria-label="Explorador de cache e tabelas">
    <div class="sidebar-header">
      <span class="sidebar-title">Explorador</span>
      <span class="sidebar-path mono-data" title="Pasta local na home do usuário">~/.extract</span>
    </div>

    <div class="sidebar-scroll">
      <!-- Seção de PDFs em cache local -->
      <section class="sidebar-section">
        <h2 class="sidebar-section-heading">
          <FolderArchive :size="13" :stroke-width="1.75" />
          <span>Cache Local</span>
        </h2>

        <ul class="sidebar-list">
          <li v-for="entry in workspaceStore.recentEntries" :key="entry.id">
            <button
              type="button"
              class="sidebar-item"
              :class="{
                'is-active':
                  workspaceStore.activeView === 'table' &&
                  workspaceStore.activeDocument?.summary.id === entry.id,
              }"
              @click="handleSelectCachedEntry(entry.id)"
            >
              <FileText :size="14" :stroke-width="1.75" class="item-icon" />
              <span class="item-label" :title="entry.fileName">{{ entry.fileName }}</span>
              <span
                v-if="entry.totalIssues > 0"
                class="item-badge item-badge-error tabular-nums"
                :title="`${entry.totalIssues} inconsistência(s)`"
              >
                {{ entry.totalIssues }}
              </span>
              <CheckCircle2
                v-else
                :size="13"
                :stroke-width="2"
                class="item-ok-icon"
                title="Sem inconsistências"
              />
            </button>
          </li>
        </ul>
      </section>

      <!-- Seção de tabelas extraídas do PDF atualmente aberto -->
      <section v-if="workspaceStore.activeDocument" class="sidebar-section">
        <h2 class="sidebar-section-heading">
          <Layers :size="13" :stroke-width="1.75" />
          <span>Tabelas Extraídas ({{ workspaceStore.activeDocument.tables.length }})</span>
        </h2>

        <ul class="sidebar-list">
          <li v-for="table in workspaceStore.activeDocument.tables" :key="table.id">
            <button
              type="button"
              class="sidebar-item"
              :class="{
                'is-active':
                  workspaceStore.activeView === 'table' &&
                  workspaceStore.activeTable?.id === table.id,
              }"
              @click="handleSelectTable(table.id)"
            >
              <Table2 :size="14" :stroke-width="1.75" class="item-icon" />
              <div class="table-item-text">
                <span class="item-label" :title="table.name">{{ table.name }}</span>
                <span class="item-sublabel tabular-nums">
                  p.{{ table.pageRange.start }}–{{ table.pageRange.end }} · {{ table.rows.length }} linhas
                </span>
              </div>
              <span
                v-if="table.issues.length > 0"
                class="item-badge item-badge-error tabular-nums"
              >
                {{ table.issues.length }}
              </span>
            </button>
          </li>
        </ul>
      </section>

      <!-- Diagnósticos das heurísticas multi-página aplicadas -->
      <section v-if="workspaceStore.activeDocument" class="sidebar-section">
        <h2 class="sidebar-section-heading">
          <AlertCircle :size="13" :stroke-width="1.75" />
          <span>Diagnóstico do PDF</span>
        </h2>

        <dl class="diagnostics-list tabular-nums">
          <div class="diag-row">
            <dt>Páginas lidas</dt>
            <dd>{{ workspaceStore.activeDocument.diagnostics.totalPages }}</dd>
          </div>
          <div class="diag-row">
            <dt>Cabeçalhos repetidos removidos</dt>
            <dd>{{ workspaceStore.activeDocument.diagnostics.repeatedHeadersRemoved }}</dd>
          </div>
          <div class="diag-row">
            <dt>Textos externos ignorados</dt>
            <dd>{{ workspaceStore.activeDocument.diagnostics.discardedTextBlocks }}</dd>
          </div>
          <div class="diag-row">
            <dt>Perfil heurístico</dt>
            <dd>{{ formatHeuristicProfileLabel(workspaceStore.activeDocument.diagnostics.heuristicProfile) }}</dd>
          </div>
        </dl>
      </section>
    </div>
  </aside>
</template>

<style scoped>
.explorer-sidebar {
  width: 256px;
  min-width: 220px;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  background-color: var(--bg-sidebar);
  border-right: 1px solid var(--border-subtle);
  overflow: hidden;
}

.sidebar-header {
  height: 36px;
  padding: 0 14px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  border-bottom: 1px solid var(--border-subtle);
}

.sidebar-title {
  font-size: 12px;
  font-weight: 600;
  color: var(--text-primary);
}

.sidebar-path {
  font-size: 11px;
  color: var(--text-muted);
}

.sidebar-scroll {
  flex: 1;
  overflow-y: auto;
  padding: 12px 0;
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.sidebar-section {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.sidebar-section-heading {
  margin: 0;
  padding: 0 14px 4px;
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 11.5px;
  font-weight: 600;
  color: var(--text-secondary);
}

.sidebar-list {
  list-style: none;
  margin: 0;
  padding: 0;
}

.sidebar-item {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 14px;
  border: none;
  background: transparent;
  color: var(--text-secondary);
  text-align: left;
  transition: background-color 120ms ease, color 120ms ease;
}

.sidebar-item:hover {
  background-color: var(--bg-surface-hover);
  color: var(--text-primary);
}

.sidebar-item.is-active {
  background-color: var(--accent-soft);
  color: var(--text-primary);
}

.item-icon {
  flex-shrink: 0;
  color: var(--text-muted);
}

.sidebar-item.is-active .item-icon {
  color: var(--accent-text);
}

.table-item-text {
  min-width: 0;
  flex: 1;
  display: flex;
  flex-direction: column;
}

.item-label {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 12.5px;
}

.item-sublabel {
  font-size: 11px;
  color: var(--text-muted);
}

.item-badge {
  padding: 1px 6px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 600;
  flex-shrink: 0;
}

.item-badge-error {
  color: var(--status-error-text);
  background-color: var(--status-error-bg);
  border: 1px solid var(--status-error-border);
}

.item-ok-icon {
  color: var(--status-success-text);
  flex-shrink: 0;
}

.diagnostics-list {
  margin: 0;
  padding: 4px 14px 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.diag-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 11.5px;
}

.diag-row dt {
  color: var(--text-muted);
}

.diag-row dd {
  margin: 0;
  color: var(--text-primary);
  font-weight: 500;
}
</style>
