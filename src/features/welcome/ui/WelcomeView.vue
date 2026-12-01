<script setup lang="ts">
import { ref } from 'vue';
import {
  AlertCircle,
  Bot,
  CheckCircle2,
  ExternalLink,
  FileSpreadsheet,
  FileUp,
  FolderOpen,
  Palette,
  ShieldCheck,
  Table2,
  Trash2,
  Upload,
} from '@lucide/vue';
import { useThemeStore } from '../../theme-and-branding/store/use-theme-store';
import ExtractLogo from '../../theme-and-branding/ui/ExtractLogo.vue';
import { useWorkspaceStore } from '../../table-workspace/store/use-workspace-store';

const workspaceStore = useWorkspaceStore();
const themeStore = useThemeStore();

const fileInputRef = ref<HTMLInputElement | null>(null);
const isDropActive = ref<boolean>(false);

/**
 * Aciona o diálogo nativo do Electron (ou seletor HTML em modo navegador) para abrir um arquivo PDF real.
 */
async function triggerPdfFileDialog(): Promise<void> {
  // Em ambiente Electron, usa o diálogo nativo para obter o caminho real no disco
  if (window.extractApi) {
    const selectedPath = await window.extractApi.pickPdfFile();
    if (selectedPath) {
      const fileName = selectedPath.split(/[\\/]/).pop() ?? selectedPath;
      await workspaceStore.ingestPdfFile(fileName, selectedPath);
    }
    return;
  }

  // Em modo navegador (prévia), dispara o clique programático no input de arquivo PDF
  fileInputRef.value?.click();
}

/**
 * Trata a escolha de um arquivo PDF através do seletor de arquivos do sistema.
 */
async function handleFileInputChange(event: Event): Promise<void> {
  // Obtém o primeiro arquivo selecionado pelo usuário
  const target = event.target as HTMLInputElement;
  const selectedFile = target.files?.[0];
  if (!selectedFile) {
    return;
  }

  // Resolve o caminho nativo quando disponível via preload do Electron
  const resolvedPath = window.extractApi
    ? window.extractApi.getPathForFile(selectedFile)
    : selectedFile.name;

  // Envia o arquivo escolhido para ingestão na store do workspace e limpa o input
  await workspaceStore.ingestPdfFile(selectedFile.name, resolvedPath);
  target.value = '';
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
 * Recebe o arquivo PDF solto na área de drag-and-drop e inicia a extração.
 */
async function handleDrop(event: DragEvent): Promise<void> {
  // Impede abertura direta do PDF pelo navegador e desativa estado de hover
  event.preventDefault();
  isDropActive.value = false;

  // Extrai o primeiro arquivo arrastado, resolve o caminho nativo no Electron e encaminha para a store
  const droppedFile = event.dataTransfer?.files?.[0];
  if (!droppedFile) {
    return;
  }

  const resolvedPath = window.extractApi
    ? window.extractApi.getPathForFile(droppedFile)
    : droppedFile.name;

  await workspaceStore.ingestPdfFile(droppedFile.name, resolvedPath);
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
          <h1 class="brand-heading">Extract</h1>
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
                <button type="button" class="start-link" @click="handleOpenDemoDocument">
                  <Table2 :size="16" :stroke-width="1.75" />
                  <span>Abrir extração de demonstração (multi-página)</span>
                </button>
              </li>
              <li>
                <button type="button" class="start-link" @click="handleOpenLogoGallery">
                  <Palette :size="16" :stroke-width="1.75" />
                  <span>Comparar opções de logo (claro e escuro)...</span>
                </button>
              </li>
              <li>
                <div class="cache-path-row">
                  <FolderOpen :size="15" :stroke-width="1.75" />
                  <span>Cache salvo na pasta do usuário:</span>
                  <code class="mono-data">~/.extract/cache</code>
                </div>
              </li>
            </ul>
            <input
              ref="fileInputRef"
              type="file"
              accept=".pdf,.xlsx,.xls,.csv,application/pdf,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
              class="sr-only-input"
              @change="handleFileInputChange"
            />
          </section>

          <section
            v-if="workspaceStore.recentProjects.length > 0"
            class="welcome-section"
            aria-labelledby="projects-heading"
          >
            <h2 id="projects-heading" class="section-heading">Projetos Multi-PDF</h2>
            <ul class="recent-list">
              <li v-for="proj in workspaceStore.recentProjects" :key="proj.projectId">
                <button
                  type="button"
                  class="recent-item"
                  @click="workspaceStore.openProject(proj.projectId)"
                >
                  <div class="recent-primary">
                    <span class="recent-name">{{ proj.name }}</span>
                    <span class="recent-path mono-data">{{ proj.projectDirectoryPath }}</span>
                  </div>
                  <div class="recent-meta tabular-nums">
                    <span>
                      {{ proj.fileCount }} arquivo(s) · {{ proj.tableCount }} tabela(s) ·
                      {{ proj.totalRows }} linhas
                    </span>
                    <span v-if="proj.totalIssues > 0" class="status-pill status-pill-error">
                      <AlertCircle :size="12" :stroke-width="2" />
                      {{ proj.totalIssues }} inconsistência(s)
                    </span>
                    <span v-else class="status-pill status-pill-ok">
                      <CheckCircle2 :size="12" :stroke-width="2" />
                      Validado
                    </span>
                  </div>
                </button>
              </li>
            </ul>
          </section>

          <section class="welcome-section" aria-labelledby="recent-heading">
            <h2 id="recent-heading" class="section-heading">Recentes</h2>
            <ul v-if="workspaceStore.recentEntries.length > 0" class="recent-list">
              <li
                v-for="entry in workspaceStore.recentEntries"
                :key="entry.id"
                class="recent-row-wrap"
              >
                <button
                  type="button"
                  class="recent-item"
                  @click="workspaceStore.openCachedDocument(entry.id)"
                >
                  <div class="recent-primary">
                    <span class="recent-name">{{ entry.fileName }}</span>
                    <span class="recent-path mono-data">{{ entry.cacheDirectoryPath }}</span>
                  </div>
                  <div class="recent-meta tabular-nums">
                    <span>{{ entry.tableCount }} tabela(s) · {{ entry.totalRows }} linhas</span>
                    <span
                      v-if="entry.totalIssues > 0"
                      class="status-pill status-pill-error"
                    >
                      <AlertCircle :size="12" :stroke-width="2" />
                      {{ entry.totalIssues }} inconsistência(s)
                    </span>
                    <span v-else class="status-pill status-pill-ok">
                      <CheckCircle2 :size="12" :stroke-width="2" />
                      Validado
                    </span>
                  </div>
                </button>
                <div class="recent-row-actions">
                  <button
                    type="button"
                    class="recent-action-btn"
                    title="Abrir original.pdf"
                    aria-label="Abrir PDF original"
                    @click="workspaceStore.openOriginalPdf(entry.id)"
                  >
                    <ExternalLink :size="13" :stroke-width="1.75" />
                  </button>
                  <button
                    type="button"
                    class="recent-action-btn recent-action-danger"
                    title="Excluir entrada do cache"
                    aria-label="Excluir entrada do cache"
                    @click="workspaceStore.deleteCachedEntry(entry.id)"
                  >
                    <Trash2 :size="13" :stroke-width="1.75" />
                  </button>
                </div>
              </li>
            </ul>
            <p v-else class="empty-recent">
              Nenhum PDF analisado ainda. Arraste um arquivo ao lado para iniciar o cache em
              <code class="mono-data">~/.extract/</code>.
            </p>
          </section>
        </div>

        <!-- Coluna Direita: Drag & Drop + Guia Rápido (Walkthroughs) -->
        <div class="welcome-right">
          <section
            class="drop-surface"
            :class="{ 'is-dragover': isDropActive }"
            aria-label="Área para arrastar arquivo PDF"
            @dragover="handleDragOver"
            @dragleave="handleDragLeave"
            @drop="handleDrop"
          >
            <div class="drop-icon-wrap">
              <Upload :size="22" :stroke-width="1.75" />
            </div>
            <h2 class="drop-heading">Arraste um PDF, Excel ou CSV para começar</h2>
            <p class="drop-copy">
              Solte o documento aqui ou em qualquer ponto da janela. O Extract copia o arquivo para
              <code class="mono-data">~/.extract/</code>, isola apenas os dados das tabelas e audita
              E-mail, CPF e Telefone.
            </p>
            <div class="drop-actions">
              <button type="button" class="primary-btn" @click="triggerPdfFileDialog">
                Selecionar arquivo
              </button>
              <button type="button" class="secondary-btn" @click="handleOpenDemoDocument">
                Ver tabela de exemplo
              </button>
            </div>
          </section>

          <section class="welcome-section" aria-labelledby="walkthrough-heading">
            <h2 id="walkthrough-heading" class="section-heading">Fluxo de Trabalho</h2>
            <div class="walkthrough-list">
              <button type="button" class="walkthrough-item" @click="handleOpenDemoDocument">
                <ShieldCheck :size="18" :stroke-width="1.75" class="walkthrough-icon" />
                <div class="walkthrough-text">
                  <span class="walkthrough-title">Auditoria automática com validation-br</span>
                  <span class="walkthrough-desc">
                    Identifica colunas de CPF, E-mail e Telefone e destaca qualquer célula divergente.
                  </span>
                </div>
              </button>

              <button type="button" class="walkthrough-item" @click="handleOpenDemoDocument">
                <FileSpreadsheet :size="18" :stroke-width="1.75" class="walkthrough-icon" />
                <div class="walkthrough-text">
                  <span class="walkthrough-title">Exportação .xlsx sob medida</span>
                  <span class="walkthrough-desc">
                    Escolha com ou sem cabeçalho, selecione colunas e reordene antes de gerar a planilha.
                  </span>
                </div>
              </button>

              <button type="button" class="walkthrough-item" @click="handleOpenDemoDocument">
                <Bot :size="18" :stroke-width="1.75" class="walkthrough-icon" />
                <div class="walkthrough-text">
                  <span class="walkthrough-title">Ajustes via Antigravity CLI (agy)</span>
                  <span class="walkthrough-desc">
                    Selecione um agente instalado na máquina no painel inferior para editar a planilha extraída.
                  </span>
                </div>
              </button>
            </div>
          </section>
        </div>
      </div>

      <footer class="demo-footnote">
        <span>
          Prévia visual de aprovação · Dados da demonstração são sintéticos e auditados em tempo real via
          <code class="mono-data">validation-br</code>.
        </span>
      </footer>
    </div>
  </div>
</template>

<style scoped>
.welcome-scroll {
  flex: 1;
  overflow-y: auto;
  background-color: var(--bg-editor);
}

.welcome-container {
  max-width: 1020px;
  margin: 0 auto;
  padding: 18px 36px 14px;
  display: flex;
  flex-direction: column;
  gap: 16px;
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
  border-radius: var(--radius-sm);
  background: var(--bg-surface);
  color: var(--text-muted);
  cursor: pointer;
}

.recent-action-btn:hover {
  color: var(--text-primary);
  background: var(--bg-hover);
}

.recent-action-danger:hover {
  color: var(--status-error);
  border-color: var(--status-error);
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
  background-color: var(--bg-surface);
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

.demo-footnote {
  padding-top: 8px;
  border-top: 1px solid var(--border-subtle);
  font-size: 11.5px;
  color: var(--text-muted);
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
