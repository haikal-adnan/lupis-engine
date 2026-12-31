<template>
  <div class="min-h-full flex flex-col justify-between max-w-5xl mx-auto font-sans">
    
    <div class="space-y-4 sm:space-y-5">
      <!-- Section Header (Deskripsi Ringkas, Tanpa Icon) -->
      <div class="flex items-center justify-between pb-3 border-b border-border">
        <div>
          <h2 class="text-base font-bold text-foreground">
            Build & Publish
          </h2>
          <p class="text-xs text-muted-foreground mt-0.5">
            Configure release metadata and export your project into standalone web or desktop builds.
          </p>
        </div>
      </div>

      <!-- Release Metadata -->
      <div class="bg-card/50 border border-border rounded-xl p-3.5 sm:p-4 space-y-4" data-testid="publish-release-metadata">
        <h3 class="font-bold text-sm text-foreground">Release Metadata</h3>
        <PropertyRow label="Game Title">
          <BaseInput
            data-testid="project-game-title-input"
            v-model="gameTitle"
            :placeholder="projectStore.project?.name || 'Use project name...'"
            height="2.25rem"
            text-size="text-sm"
            class="w-full max-w-sm"
          />
        </PropertyRow>
        <PropertyRow label="Version">
          <BaseInput
            data-testid="project-version-input"
            v-model="projectVersion"
            prefix="v"
            placeholder="1.0.0"
            height="2.25rem"
            text-size="text-sm"
            class="w-full max-w-xs"
          />
        </PropertyRow>
        <PropertyRow label="Game Icon">
          <div class="flex flex-wrap items-center gap-3">
            <div class="w-12 h-12 rounded-lg border border-border bg-muted/30 overflow-hidden flex items-center justify-center shrink-0">
              <img
                v-if="appIcon"
                :src="appIcon"
                alt="Game Icon"
                data-testid="project-app-icon-preview"
                class="w-full h-full object-contain"
              />
              <span v-else class="text-[10px] font-mono text-muted-foreground">Icon</span>
            </div>
            <input
              ref="appIconFileInput"
              type="file"
              accept="image/png,image/jpeg,image/webp,image/svg+xml,image/x-icon"
              class="hidden"
              data-testid="app-icon-file-input"
              @change="onAppIconFileSelected"
            />
            <button
              type="button"
              data-testid="upload-app-icon-btn"
              @click="triggerAppIconUpload"
              class="h-8 px-3 text-xs font-medium rounded-md border border-border bg-background hover:bg-muted text-foreground cursor-pointer"
            >
              Upload Icon
            </button>
            <button
              v-if="appIcon"
              type="button"
              data-testid="delete-app-icon-btn"
              @click="deleteAppIcon"
              class="h-8 px-3 text-xs font-medium rounded-md border border-border bg-background hover:bg-destructive hover:text-destructive-foreground text-muted-foreground cursor-pointer"
            >
              Remove
            </button>
            <span class="text-[11px] text-muted-foreground">Used for web favicon and desktop EXE icon (PNG recommended).</span>
          </div>
        </PropertyRow>
      </div>

      <!-- Runtime Profile -->
      <div class="bg-card/50 border border-border rounded-xl p-3.5 sm:p-4 space-y-4" data-testid="resources-section-runtime">
        <div>
          <h3 class="font-bold text-sm text-foreground">Runtime Profile</h3>
          <p class="text-xs text-muted-foreground mt-0.5">Saved in project and applied to exported builds. FPS follows Simulation Tick Rate.</p>
        </div>

        <div class="space-y-4">
          <PropertyRow label="Preset">
            <BaseSelect
              data-testid="resource-runtime-preset"
              :modelValue="runtimePreset"
              @update:modelValue="onRuntimePresetChange"
              :options="PRESET_OPTIONS"
              height="2.25rem"
              class="w-full"
            />
          </PropertyRow>

          <PropertyRow label="Max DPR">
            <BaseSelect
              data-testid="resource-runtime-max-dpr"
              :modelValue="runtimeResources.maxDpr"
              @update:modelValue="(val) => updateRuntimeField('maxDpr', val)"
              :options="DPR_OPTIONS"
              height="2.25rem"
              class="w-full"
            />
          </PropertyRow>

          <PropertyRow label="Texture Scale">
            <BaseSelect
              data-testid="resource-runtime-texture-scale"
              :modelValue="runtimeResources.textureScale"
              @update:modelValue="(val) => updateRuntimeField('textureScale', val)"
              :options="TEXTURE_SCALE_OPTIONS"
              height="2.25rem"
              class="w-full"
            />
          </PropertyRow>

          <PropertyRow label="Max Texture Size">
            <BaseSelect
              data-testid="resource-runtime-max-texture-size"
              :modelValue="runtimeResources.maxTextureSize"
              @update:modelValue="(val) => updateRuntimeField('maxTextureSize', val)"
              :options="MAX_TEXTURE_SIZE_OPTIONS"
              height="2.25rem"
              class="w-full"
            />
          </PropertyRow>

          <PropertyRow label="GPU Power Preference">
            <BaseSelect
              data-testid="resource-runtime-power"
              :modelValue="runtimeResources.powerPreference"
              @update:modelValue="(val) => updateRuntimeField('powerPreference', val)"
              :options="POWER_OPTIONS"
              height="2.25rem"
              class="w-full"
            />
          </PropertyRow>

          <div class="py-1">
            <BaseCheckbox
              data-testid="resource-runtime-suspend-hidden"
              :modelValue="runtimeResources.suspendWhenHidden"
              @update:modelValue="(val) => updateRuntimeField('suspendWhenHidden', Boolean(val))"
              label="Suspend When Hidden"
              box-size="w-4 h-4"
              icon-size="w-3 h-3"
              text-size="text-sm"
            />
          </div>
        </div>
      </div>

      <!-- Export Options Stack -->
      <div class="space-y-3.5">
        
        <!-- Option 1: Web Standalone (.ZIP) -->
        <div class="bg-card/50 hover:bg-card border border-border hover:border-primary/40 rounded-xl p-3.5 sm:p-4 transition-all duration-200 flex flex-col md:flex-row md:items-start justify-between gap-3 md:gap-4">
          <div class="space-y-1 flex-1 min-w-0">
            <div class="flex flex-wrap items-center gap-2">
              <h3 class="font-bold text-sm text-foreground">Web Standalone (.ZIP)</h3>
              <span class="text-[10px] font-semibold px-2 py-0.5 rounded text-primary border border-primary">HTML5</span>
              <span class="text-[10px] font-semibold px-2 py-0.5 rounded bg-muted text-muted-foreground border border-border">Dev &amp; Release</span>
            </div>
            <p class="text-xs text-muted-foreground leading-relaxed">
              Export modular HTML5 web package ready for browser deployment.
            </p>
          </div>

          <div class="flex flex-col sm:flex-row md:flex-col gap-2 shrink-0 w-full md:w-48">
            <!-- Tombol Export Web Development -->
            <button
              data-testid="export-web-dev-btn"
              @click="handleAppExport('zip', 'development')"
              :disabled="isProcessing"
              title="Export Web Development Bundle with Source Maps and unminified assets"
              class="w-full h-9 px-3 text-xs font-bold rounded-lg border border-amber-500/40 text-amber-600 dark:text-amber-400 hover:bg-amber-500/20 transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              {{ isExporting && exportType === 'zip' && exportMode === 'development' ? 'Exporting Dev...' : 'Development (.ZIP)' }}
            </button>

            <!-- Tombol Export Web Release -->
            <button
              data-testid="export-web-release-btn"
              @click="handleAppExport('zip', 'release')"
              :disabled="isProcessing"
              title="Export optimized, obfuscated Web Release Bundle with encrypted assets"
              class="w-full h-9 px-3 text-xs font-bold rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer shadow-sm"
            >
              {{ isExporting && exportType === 'zip' && exportMode === 'release' ? 'Exporting Release...' : 'Release (.ZIP)' }}
            </button>
          </div>
        </div>

        <!-- Option 2: Windows Executable (.EXE) -->
        <div class="bg-card/50 hover:bg-card border border-border hover:border-primary/40 rounded-xl p-3.5 sm:p-4 transition-all duration-200 flex flex-col md:flex-row md:items-start justify-between gap-3 md:gap-4">
          <div class="space-y-1 flex-1 min-w-0">
            <div class="flex flex-wrap items-center gap-2">
              <h3 class="font-bold text-sm text-foreground">Desktop App (.EXE)</h3>
              <span class="text-[10px] font-semibold px-2 py-0.5 rounded text-primary border border-primary">Windows</span>
              <span class="text-[10px] font-semibold px-2 py-0.5 rounded bg-muted text-muted-foreground border border-border">Dev &amp; Release</span>
            </div>
            <p class="text-xs text-muted-foreground leading-relaxed">
              Export standalone Windows desktop executable with Electron.
            </p>
          </div>

          <!-- Dynamic Action Buttons in a Clean Column -->
          <div class="flex flex-col sm:flex-row md:flex-col gap-2 shrink-0 w-full md:w-48">
            <!-- Build Dev EXE -->
            <button
              data-testid="export-exe-dev-btn"
              @click="handleAppExport('exe', 'development')"
              :disabled="isProcessing"
              title="Build Windows executable with DevTools enabled and unminified code"
              class="w-full h-9 px-3 text-xs font-bold rounded-lg border border-amber-500/40 text-amber-600 dark:text-amber-400 hover:bg-amber-500/20 transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              {{ isExporting && exportType === 'exe' && exportMode === 'development' ? 'Building Dev...' : 'Development (.EXE)' }}
            </button>

            <!-- Build Release EXE -->
            <button
              data-testid="export-exe-release-btn"
              @click="handleAppExport('exe', 'release')"
              :disabled="isProcessing"
              title="Build optimized standalone Windows production executable"
              class="w-full h-9 px-3 text-xs font-bold rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer shadow-sm"
            >
              {{ isExporting && exportType === 'exe' && exportMode === 'release' ? 'Building Release...' : 'Release (.EXE)' }}
            </button>
          </div>
        </div>

      </div>
    </div>

    <!-- Bottom Footer Status Info -->
    <div class="mt-6 pt-3 border-t border-border flex items-center justify-between text-[11px] text-muted-foreground font-mono">
      <span class="flex items-center gap-2">
        Project: <strong class="text-foreground" data-testid="target-project-name">{{ currentProjectName || 'None Selected' }}</strong>
      </span>
      <span>Lupis Engine v{{ ENGINE_VERSION }}</span>
    </div>

    <!-- Export App Blocking Modal with Loading Bar & Percentage -->
    <ExportAppModal
      :is-open="showExportModal"
      :is-exporting="isExporting"
      :is-complete="isExportComplete"
      :progress="exportProgress"
      :status="exportStatus"
      :error="exportError"
      :export-type="exportType"
      :export-mode="exportMode"
      :project-name="currentProjectName"
      :can-download-exe="canDownloadExeInModal"
      @close="handleCloseModal"
      @download="handleModalDownload"
    />

  </div>
</template>

<script setup>
import { computed, ref } from 'vue';
import { useWorkspaceStore } from '@workspaces/workspaces.js';
import { useProjectStore } from '@projects/projects.js';
import { useExportApp, usePopAlert } from '@composables/composables.js';
import { PropertyRow, BaseInput, BaseSelect, BaseCheckbox } from '@components/components.js';
import { ENGINE_VERSION } from '@utils/constanta.js';
import {
  RESOURCE_PRESETS,
  normalizeRuntimeResources,
  detectPreset,
  getPresetValues
} from '@core/Schema/resourceSettings.js';
import ExportAppModal from './ExportAppModal.vue';

const props = defineProps({
  info: {
    type: Object,
    default: () => ({})
  }
});

const workspaceStore = useWorkspaceStore();
const projectStore = useProjectStore();
const { showPop } = usePopAlert();

const exportAppComposable = useExportApp();
const isExporting = exportAppComposable.isExporting;
const exportType = exportAppComposable.exportType;
const exportMode = exportAppComposable.exportMode;
const exeDownloadUrl = exportAppComposable.exeDownloadUrl;
const exportApp = exportAppComposable.exportApp;
const downloadExeFile = exportAppComposable.downloadExeFile;

const exportProgress = exportAppComposable.exportProgress ?? ref(0);
const exportStatus = exportAppComposable.exportStatus ?? ref('');
const exportError = exportAppComposable.exportError ?? ref(null);
const isExportComplete = exportAppComposable.isExportComplete ?? ref(false);
const showExportModal = exportAppComposable.showExportModal ?? ref(false);
const closeExportModal = exportAppComposable.closeExportModal ?? (() => { showExportModal.value = false; });

const appIconFileInput = ref(null);

const gameTitle = computed({
  get: () => projectStore.project?.gameTitle || '',
  set: (val) => {
    projectStore.updateProjectGameTitle(val);
  }
});

const projectVersion = computed({
  get: () => projectStore.project?.version || '1.0.0',
  set: (val) => {
    projectStore.updateProjectVersion(val);
  }
});

const appIcon = computed(() => projectStore.project?.appIcon || null);

function triggerAppIconUpload() {
  appIconFileInput.value?.click();
}

function onAppIconFileSelected(e) {
  const file = e.target.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (event) => {
    const dataUrl = event.target?.result;
    if (dataUrl) {
      projectStore.updateProjectAppIcon(dataUrl);
      showPop({
        title: 'Game Icon Updated',
        message: 'Release icon updated successfully.',
        type: 'success'
      });
    }
  };
  reader.readAsDataURL(file);
  e.target.value = '';
}

function deleteAppIcon() {
  projectStore.updateProjectAppIcon(null);
}

const runtimeResources = computed(() => normalizeRuntimeResources(projectStore.project?.settings?.resources));
const runtimePreset = computed(() => detectPreset(runtimeResources.value, RESOURCE_PRESETS.runtime));

const PRESET_OPTIONS = [
  { label: 'High Quality', value: 'high' },
  { label: 'Balanced', value: 'balanced' },
  { label: 'Low Quality', value: 'low' },
  { label: 'Custom', value: 'custom' }
];

const DPR_OPTIONS = [
  { label: '0.75x', value: 0.75 },
  { label: '1x', value: 1 },
  { label: '1.25x', value: 1.25 },
  { label: '1.5x', value: 1.5 },
  { label: '2x', value: 2 }
];

const TEXTURE_SCALE_OPTIONS = [
  { label: '100%', value: 1 },
  { label: '75%', value: 0.75 },
  { label: '50%', value: 0.5 },
  { label: '25%', value: 0.25 }
];

const MAX_TEXTURE_SIZE_OPTIONS = [
  { label: 'Auto', value: 0 },
  { label: '1024', value: 1024 },
  { label: '2048', value: 2048 },
  { label: '4096', value: 4096 }
];

const POWER_OPTIONS = [
  { label: 'Default', value: 'default' },
  { label: 'High Performance', value: 'high-performance' },
  { label: 'Low Power', value: 'low-power' }
];

function onRuntimePresetChange(presetId) {
  const values = getPresetValues('runtime', presetId);
  if (values) {
    projectStore.updateResourceSettings(values);
  }
}

function updateRuntimeField(key, val) {
  projectStore.updateResourceSettings({ [key]: val });
}

const currentProjectId = computed(() => {
  return projectStore.project?.id || workspaceStore.activeProjectId || props.info?.id || props.info?.project?.id || props.info?.projectId || null;
});

const currentProjectName = computed(() => {
  return projectStore.projectName || projectStore.project?.name || workspaceStore.project?.name || props.info?.name || props.info?.project?.name || currentProjectId.value || 'Project';
});

const isProcessing = computed(() => isExporting.value);

const canDownloadExeInModal = computed(() => {
  return exportType.value === 'exe' && isExportComplete.value && Boolean(exeDownloadUrl.value);
});

const handleCloseModal = () => {
  closeExportModal(currentProjectId.value);
};

const handleModalDownload = () => {
  downloadExeFile(currentProjectId.value, exportMode.value, currentProjectName.value);
};

const handleAppExport = async (format, mode = 'release') => {
  const pid = currentProjectId.value;
  if (!pid || isProcessing.value) {
    if (!pid) {
      showPop({
        title: 'Export Failed',
        message: 'No active project ID found in workspace.',
        type: 'error'
      });
    }
    return;
  }

  await exportApp(pid, format, mode);
};
</script>
