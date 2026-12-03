<script setup lang="ts">
import { computed, nextTick, ref } from 'vue';
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  FileUp,
  FolderOpen,
  Palette,
  Pencil,
  Trash2,
} from '@lucide/vue';
import { useThemeStore } from '../../theme-and-branding/store/use-theme-store';
import ExtractLogo from '../../theme-and-branding/ui/ExtractLogo.vue';
import { useWorkspaceStore } from '../../table-workspace/store/use-workspace-store';

const workspaceStore = useWorkspaceStore();
const themeStore = useThemeStore();

const fileInputRef = ref<HTMLInputElement | null>(null);
const isDropActive = ref<boolean>(false);
const renamingProjectId = ref<string | null>(null);
const renamingProjectDraft = ref<string>('');

/**
 * Unifica projetos e entradas legadas de cache em uma lista única de Recentes.
 */
const unifiedRecentItems = computed(() => {
  const projectItems = workspaceStore.recentProjects.map((proj) => ({
    kind: 'project' as const,
    id: proj.projectId,
    name: proj.name,
    path: proj.projectDirectoryPath,
    fileCount: proj.fileCount,
    tableCount: proj.tableCount,
    totalRows: proj.totalRows,
    totalIssues: proj.totalIssues,
  }));

  const legacyItems = workspaceStore.recentEntries.map((entry) => ({
    kind: 'legacy' as const,
    id: entry.id,
    name: entry.fileName,
    path: entry.cacheDirectoryPath,
    fileCount: 1,
    tableCount: entry.tableCount,
    totalRows: entry.totalRows,
    totalIssues: entry.totalIssues,
  }));

  return [...projectItems, ...legacyItems];
});

/**
 * Aciona o diálogo nativo do Electron (ou seletor HTML em modo navegador) para abrir um ou vários arquivos.
 */
async function triggerPdfFileDialog(): Promise<void> {
  // Em ambiente Electron, usa o diálogo nativo com seleção múltipla
  if (window.extractApi) {
    const selectedPaths = await window.extractApi.pickFiles();
    if (selectedPaths.length > 0) {
      const mapped = selectedPaths.map((selectedPath) => ({
        fileName: selectedPath.split(/[\\/]/).pop() ?? selectedPath,
        sourcePath: selectedPath,
      }));
      await workspaceStore.ingestFiles(mapped);
    }
    return;
  }

  // Em modo navegador (prévia), dispara o clique programático no input de arquivo múltiplo
  fileInputRef.value?.click();
}

/**
 * Trata a escolha de um ou vários arquivos através do seletor de arquivos do sistema.
 */
async function handleFileInputChange(event: Event): Promise<void> {
  const target = event.target as HTMLInputElement;
  const selectedFiles = Array.from(target.files ?? []);
  if (selectedFiles.length === 0) {
    return;
  }

  // Resolve o caminho nativo quando disponível via preload do Electron e cria um projeto único
  const mapped = selectedFiles.map((selectedFile) => ({
    fileName: selectedFile.name,
    sourcePath: window.extractApi
      ? window.extractApi.getPathForFile(selectedFile)
      : selectedFile.name,
  }));

  await workspaceStore.ingestFiles(mapped);
  target.value = '';
}

/**
 * Inicia a renomeação inline de um projeto diretamente na lista de Recentes.
 */
async function startRecentRename(projectId: string, currentName: string): Promise<void> {
  renamingProjectId.value = projectId;
  renamingProjectDraft.value = currentName;
  await nextTick();
  const input = document.querySelector<HTMLInputElement>('.recent-rename-input');
  input?.focus();
  input?.select();
}

/**
 * Confirma a renomeação do projeto na lista de Recentes.
 */
async function commitRecentRename(projectId: string): Promise<void> {
  if (renamingProjectId.value !== projectId) {
    return;
  }
  const nextName = renamingProjectDraft.value.trim();
  renamingProjectId.value = null;
  renamingProjectDraft.value = '';
  if (nextName) {
    await workspaceStore.renameProject(projectId, nextName);
  }
}

/**
 * Cancela a renomeação inline na lista de Recentes.
 */
function cancelRecentRename(): void {
  renamingProjectId.value = null;
  renamingProjectDraft.value = '';
}

/**
 * Sinaliza visualmente que um arquivo está sendo arrastado sobre a zona de soltura.
 */
function handleDragOver(event: DragEvent): void {
  // Previne comportamento padrão do navegador e ativa destaque da zona de drop
  event.preventDefault();
  isDropActive.value = true;
}

/**
 * Remove o destaque visual quando o cursor sai da zona de soltura.
 */
function handleDragLeave(): void {
  // Restaura o estado padrão da zona de drag-and-drop
  isDropActive.value = false;
}

/**
 * Limpa o destaque visual da área de soltura; a ingestão unificada ocorre no handler global de App.vue.
 */
function handleDrop(): void {
  isDropActive.value = false;
}

/**
 * Abre um PDF de demonstração multi-página para revisão imediata das telas de tabela e validação.
 */
async function handleOpenDemoDocument(): Promise<void> {
  // Abre o primeiro documento recente já presente no cache de demonstração
  const firstEntry = workspaceStore.recentEntries[0];
  if (firstEntry) {
    await workspaceStore.openCachedDocument(firstEntry.id);
    return;
  }

  // Caso a lista ainda esteja vazia, executa ingestão de um arquivo sintético de demonstração
  await workspaceStore.ingestPdfFile('relatorio-servidores-2026.pdf');
}

/**
 * Abre o painel comparador com as 4 opções monocromáticas da logo em fundo claro e escuro.
 */
function handleOpenLogoGallery(): void {
  // Exibe a galeria de aprovação da logo
  themeStore.setLogoGalleryOpen(true);
}
</script>

<template>
  <div class="welcome-scroll">
    <div class="welcome-container">
      <!-- Cabeçalho inspirado na Welcome Page do VS Code -->
      <header class="welcome-header">
        <ExtractLogo
          :palette="themeStore.accentPalette"
          :theme="themeStore.themeMode"
          :size="48"
        />
        <div>
          <h1 class="brand-heading">Rowbot</h1>
          <p class="brand-subtitle">
            Extração local de tabelas em PDF com auditoria de E-mail, CPF e Telefone
          </p>
        </div>
      </header>

      <!-- Grade principal em duas colunas estilo VS Code -->
      <div class="welcome-columns">
        <!-- Coluna Esquerda: Start + Recent -->
        <div class="welcome-left">
          <section class="welcome-section" aria-labelledby="start-heading">
            <h2 id="start-heading" class="section-heading">Iniciar</h2>
            <ul class="action-list">
              <li>
                <button type="button" class="start-link" @click="triggerPdfFileDialog">
                  <FileUp :size="16" :stroke-width="1.75" />
                  <span>Abrir arquivo PDF, Excel ou CSV...</span>
                </button>
              </li>
              <li>
                <button type="button" class="start-link" @click="handleOpenLogoGallery">
                  <Palette :size="16" :stroke-width="1.75" />
                  <span>Tema e cor da logo...</span>
                </button>
              </li>
              <li>
                <div class="cache-path-row">
                  <FolderOpen :size="15" :stroke-width="1.75" />
                  <span>Dados locais:</span>
                  <code class="mono-data">AppData\Rowbot\projects</code>
                </div>
              </li>
            </ul>
            <input
              ref="fileInputRef"
              type="file"
              multiple
              accept=".pdf,.xlsx,.xls,.csv,application/pdf,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
              class="sr-only-input"
              @change="handleFileInputChange"
            />
          </section>

          <section class="welcome-section" aria-labelledby="recent-heading">
            <h2 id="recent-heading" class="section-heading">Recentes</h2>
            <ul v-if="unifiedRecentItems.length > 0" class="recent-list">
              <li
                v-for="item in unifiedRecentItems"
                :key="`${item.kind}-${item.id}`"
                class="recent-row-wrap"
              >
                <div
                  v-if="renamingProjectId === item.id"
                  class="recent-item recent-item-editing"
                >
                  <input
                    v-model="renamingProjectDraft"
                    type="text"
                    class="recent-rename-input"
                    aria-label="Novo nome do projeto"
                    @keydown.enter="commitRecentRename(item.id)"
                    @keydown.escape="cancelRecentRename()"
                    @blur="commitRecentRename(item.id)"
                  />
                </div>
                <button
                  v-else
                  type="button"
                  class="recent-item"
                  @click="
                    item.kind === 'project'
                      ? workspaceStore.openProject(item.id)
                      : workspaceStore.openCachedDocument(item.id)
                  "
                  @contextmenu.prevent="
                    item.kind === 'project' ? startRecentRename(item.id, item.name) : undefined
                  "
                >
                  <div class="recent-primary">
                    <span class="recent-name">{{ item.name }}</span>
                    <span class="recent-path mono-data">{{ item.path }}</span>
                  </div>
                  <div class="recent-meta tabular-nums">
                    <span>
                      {{ item.fileCount }} arquivo(s) · {{ item.tableCount }} tabela(s) ·
                      {{ item.totalRows }} linhas
                    </span>
                    <span
                      v-if="item.totalIssues > 0"
                      class="status-pill status-pill-error"
                    >
                      <AlertCircle :size="12" :stroke-width="2" />
                      {{ item.totalIssues }} inconsistência(s)
                    </span>
                    <span v-else class="status-pill status-pill-ok">
                      <CheckCircle2 :size="12" :stroke-width="2" />
                      Validado
                    </span>
                  </div>
                </button>
                <div class="recent-row-actions">
                  <button
                    v-if="item.kind === 'project'"
                    type="button"
                    class="recent-action-btn"
                    title="Renomear projeto"
                    aria-label="Renomear projeto"
                    @click="startRecentRename(item.id, item.name)"
                  >
                    <Pencil :size="13" :stroke-width="1.75" />
                  </button>
                  <button
                    v-if="item.kind === 'legacy'"
                    type="button"
                    class="recent-action-btn"
                    title="Abrir original.pdf"
                    aria-label="Abrir PDF original"
                    @click="workspaceStore.openOriginalPdf(item.id)"
                  >
                    <ExternalLink :size="13" :stroke-width="1.75" />
                  </button>
                  <button
                    type="button"
                    class="recent-action-btn recent-action-danger"
                    title="Excluir projeto"
                    aria-label="Excluir projeto"
                    @click="
                      item.kind === 'project'
                        ? workspaceStore.deleteProject(item.id)
                        : workspaceStore.deleteCachedEntry(item.id)
                    "
                  >
                    <Trash2 :size="13" :stroke-width="1.75" />
                  </button>
                </div>
              </li>
            </ul>
            <p v-else class="empty-recent">
              Nenhum projeto analisado ainda. Arraste um ou mais arquivos ao lado para criar um
              projeto em <code class="mono-data">~/.extract/projects</code>.
            </p>
          </section>
        </div>

        <!-- Coluna Direita: marca d'água discreta e dica de drag-and-drop estilo VS Code -->
        <div
          class="welcome-watermark"
          :class="{ 'is-dragover': isDropActive }"
          @dragover="handleDragOver"
          @dragleave="handleDragLeave"
          @drop="handleDrop"
        >
          <div class="watermark-logo-wrap">
            <ExtractLogo
              :palette="themeStore.accentPalette"
              :theme="themeStore.themeMode"
              :size="156"
            />
          </div>
          <p class="watermark-hint">
            Arraste um ou mais arquivos <code class="mono-data">.pdf</code>,
            <code class="mono-data">.xlsx</code> ou <code class="mono-data">.csv</code> para
            criar um projeto
          </p>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.welcome-scroll {
  flex: 1;
  overflow-y: auto;
  background-color: var(--bg-editor);
  display: flex;
  align-items: center;
  justify-content: center;
}

.welcome-container {
  width: 100%;
  max-width: 920px;
  margin: 0 auto;
  padding: 28px 40px;
  display: flex;
  flex-direction: column;
  gap: 22px;
}

.welcome-header {
  display: flex;
  align-items: center;
  gap: 12px;
}

.brand-heading {
  margin: 0;
  font-size: 24px;
  font-weight: 500;
  letter-spacing: -0.02em;
  color: var(--text-primary);
  line-height: 1.15;
}

.brand-subtitle {
  margin: 2px 0 0;
  font-size: 13px;
  color: var(--text-secondary);
}

.welcome-columns {
  display: grid;
  grid-template-columns: minmax(300px, 1.05fr) minmax(320px, 0.95fr);
  gap: 32px;
  align-items: start;
}

.welcome-left,
.welcome-right {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.welcome-section {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.section-heading {
  margin: 0;
  font-size: 16px;
  font-weight: 500;
  color: var(--text-primary);
}

.action-list,
.recent-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.start-link {
  display: inline-flex;
  align-items: center;
  gap: 9px;
  padding: 4px 6px;
  margin-left: -6px;
  border: 1px solid transparent;
  border-radius: 4px;
  background: transparent;
  color: var(--accent-text);
  font-size: 13px;
  text-align: left;
}

.start-link:hover {
  background-color: var(--accent-soft);
  text-decoration: underline;
  text-underline-offset: 3px;
}

.cache-path-row {
  margin-top: 6px;
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  font-size: 12px;
  color: var(--text-muted);
}

.sr-only-input {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
}

.recent-row-wrap {
  display: flex;
  align-items: stretch;
  gap: 6px;
}

.recent-row-wrap .recent-item {
  flex: 1;
  min-width: 0;
}

.recent-row-actions {
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 4px;
}

.recent-action-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  border: 1px solid var(--border-subtle);
  border-radius: 4px;
  background: var(--bg-surface);
  color: var(--text-muted);
  cursor: pointer;
}

.recent-action-btn:hover {
  color: var(--text-primary);
  background: var(--bg-surface-hover);
}

.recent-action-danger:hover {
  color: var(--status-error-text);
  border-color: var(--status-error-border);
}

.recent-item {
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 5px;
  padding: 8px 10px;
  margin-left: -10px;
  border-radius: 5px;
  border: 1px solid transparent;
  background: transparent;
  text-align: left;
}

.recent-item:hover {
  background-color: var(--bg-surface-hover);
  border-color: var(--border-subtle);
}

.recent-primary {
  display: flex;
  align-items: baseline;
  gap: 10px;
  flex-wrap: wrap;
}

.recent-name {
  font-size: 13px;
  font-weight: 500;
  color: var(--accent-text);
}

.recent-path {
  font-size: 11.5px;
  color: var(--text-muted);
}

.recent-meta {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 12px;
  color: var(--text-secondary);
}

.status-pill {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 1px 7px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 500;
}

.status-pill-error {
  color: var(--status-error-text);
  background-color: var(--status-error-bg);
  border: 1px solid var(--status-error-border);
}

.status-pill-ok {
  color: var(--status-success-text);
  background-color: var(--status-success-bg);
  border: 1px solid var(--status-success-border);
}

.empty-recent {
  margin: 0;
  color: var(--text-secondary);
  font-size: 12.5px;
}

.drop-surface {
  padding: 13px 16px;
  border-radius: 8px;
  border: 1px dashed var(--border-strong);
  background-color: var(--bg-surface);
  display: flex;
  flex-direction: column;
  gap: 6px;
  transition: border-color 160ms ease, background-color 160ms ease;
}

.drop-surface.is-dragover {
  border-color: var(--accent-primary);
  background-color: var(--accent-soft);
}

.drop-icon-wrap {
  width: 30px;
  height: 30px;
  border-radius: 7px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background-color: var(--accent-soft);
  color: var(--accent-text);
}

.drop-heading {
  margin: 1px 0 0;
  font-size: 14px;
  font-weight: 600;
  color: var(--text-primary);
}

.drop-copy {
  margin: 0;
  font-size: 12px;
  color: var(--text-secondary);
  max-width: 58ch;
}

.drop-actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 4px;
}

.primary-btn {
  padding: 6px 13px;
  border-radius: 5px;
  border: 1px solid var(--accent-button-bg);
  background-color: var(--accent-button-bg);
  color: var(--text-on-accent);
  font-size: 12.5px;
  font-weight: 500;
}

.primary-btn:hover {
  background-color: var(--accent-button-hover);
  border-color: var(--accent-button-hover);
}

.secondary-btn {
  padding: 7px 13px;
  border-radius: 5px;
  border: 1px solid var(--border-strong);
  background-color: var(--bg-editor);
  color: var(--text-primary);
  font-size: 12.5px;
  font-weight: 500;
}

.secondary-btn:hover {
  background-color: var(--bg-surface-hover);
}

.walkthrough-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.walkthrough-item {
  width: 100%;
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 8px 11px;
  border-radius: 6px;
  border: 1px solid var(--border-subtle);
  background-color: var(--bg-surface);
  text-align: left;
  transition: background-color 140ms ease, border-color 140ms ease;
}

.walkthrough-item:hover {
  background-color: var(--bg-surface-hover);
  border-color: var(--border-strong);
}

.walkthrough-icon {
  margin-top: 2px;
  color: var(--accent-text);
  flex-shrink: 0;
}

.walkthrough-text {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.walkthrough-title {
  font-size: 13px;
  font-weight: 500;
  color: var(--text-primary);
}

.walkthrough-desc {
  font-size: 12px;
  color: var(--text-secondary);
}

.welcome-watermark {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 16px;
  padding: 24px;
  border-radius: 8px;
  border: 1px dashed transparent;
  transition: border-color 0.16s ease, background-color 0.16s ease;
}

.welcome-watermark.is-dragover {
  border-color: var(--accent-border);
  background-color: var(--accent-soft);
}

.watermark-logo-wrap {
  opacity: 0.13;
  filter: grayscale(1);
  pointer-events: none;
  user-select: none;
}

.watermark-hint {
  margin: 0;
  font-size: 12px;
  color: var(--text-muted);
  text-align: center;
  max-width: 280px;
  line-height: 1.5;
}

.recent-item-editing {
  padding: 8px 10px;
}

.recent-rename-input {
  width: 100%;
  height: 28px;
  padding: 0 8px;
  border-radius: 4px;
  border: 1px solid var(--accent-primary);
  background-color: var(--bg-editor);
  color: var(--text-primary);
  font-size: 13px;
  outline: none;
}

@media (max-width: 860px) {
  .welcome-container {
    padding: 24px 20px;
  }

  .welcome-columns {
    grid-template-columns: 1fr;
    gap: 28px;
  }
}
</style>
