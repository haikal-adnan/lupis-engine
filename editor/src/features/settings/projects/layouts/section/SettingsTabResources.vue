<template>
  <div class="space-y-10" data-testid="settings-tab-resources-content">
    <!-- Editor -->
    <section class="space-y-5" data-testid="resources-section-editor">
      <div class="border-b border-border pb-2">
        <h4 class="text-sm font-bold text-foreground">Editor</h4>
        <p class="text-xs text-muted-foreground mt-0.5">Local device setting. Not exported.</p>
      </div>

      <div class="space-y-5">
        <PropertyRow label="Preset">
          <BaseSelect
            data-testid="resource-editor-preset"
            :modelValue="editorPreset"
            @update:modelValue="onEditorPresetChange"
            :options="PRESET_OPTIONS"
            height="2.5rem"
            class="w-full"
          />
        </PropertyRow>

        <PropertyRow label="Max DPR">
          <BaseSelect
            data-testid="resource-editor-max-dpr"
            v-model="resourcePrefs.editor.maxDpr"
            :options="DPR_OPTIONS"
            height="2.5rem"
            class="w-full"
          />
        </PropertyRow>

        <PropertyRow label="Texture Scale">
          <BaseSelect
            data-testid="resource-editor-texture-scale"
            v-model="resourcePrefs.editor.textureScale"
            :options="TEXTURE_SCALE_OPTIONS"
            height="2.5rem"
            class="w-full"
          />
        </PropertyRow>

        <PropertyRow label="Max Texture Size">
          <BaseSelect
            data-testid="resource-editor-max-texture-size"
            v-model="resourcePrefs.editor.maxTextureSize"
            :options="MAX_TEXTURE_SIZE_OPTIONS"
            height="2.5rem"
            class="w-full"
          />
        </PropertyRow>

        <PropertyRow label="Render FPS Cap">
          <BaseSelect
            data-testid="resource-editor-fps-cap"
            v-model="resourcePrefs.editor.renderFpsCap"
            :options="RENDER_FPS_OPTIONS"
            height="2.5rem"
            class="w-full"
          />
        </PropertyRow>

        <PropertyRow label="Max Undo History">
          <BaseNumber
            data-testid="resource-editor-undo"
            v-model="resourcePrefs.editor.maxUndoHistory"
            :min="5"
            :max="200"
            :step="5"
            height="2.5rem"
            text-size="text-sm"
            label-size="text-sm"
            class="w-full font-mono"
          />
        </PropertyRow>

        <PropertyRow label="GPU Power Preference">
          <BaseSelect
            data-testid="resource-editor-power"
            v-model="resourcePrefs.editor.powerPreference"
            :options="POWER_OPTIONS"
            height="2.5rem"
            class="w-full"
          />
        </PropertyRow>

        <div class="py-1">
          <BaseCheckbox
            data-testid="resource-editor-reduce-motion"
            v-model="resourcePrefs.editor.reduceMotion"
            label="Reduce UI Motion"
            box-size="w-4 h-4"
            icon-size="w-3 h-3"
            text-size="text-sm"
          />
        </div>

        <p class="text-xs text-muted-foreground">
          Texture Scale, Max Texture Size, and GPU Power Preference apply after restarting the editor canvas.
        </p>
      </div>
    </section>

    <!-- Preview -->
    <section class="space-y-5" data-testid="resources-section-preview">
      <div class="border-b border-border pb-2">
        <h4 class="text-sm font-bold text-foreground">Preview</h4>
        <p class="text-xs text-muted-foreground mt-0.5">Local device setting. Not exported. FPS follows Simulation Tick Rate.</p>
      </div>

      <div class="space-y-5">
        <PropertyRow label="Preset">
          <BaseSelect
            data-testid="resource-preview-preset"
            :modelValue="previewPreset"
            @update:modelValue="onPreviewPresetChange"
            :options="PRESET_OPTIONS"
            height="2.5rem"
            class="w-full"
          />
        </PropertyRow>

        <PropertyRow label="Max DPR">
          <BaseSelect
            data-testid="resource-preview-max-dpr"
            v-model="resourcePrefs.preview.maxDpr"
            :options="DPR_OPTIONS"
            height="2.5rem"
            class="w-full"
          />
        </PropertyRow>

        <PropertyRow label="Texture Scale">
          <BaseSelect
            data-testid="resource-preview-texture-scale"
            v-model="resourcePrefs.preview.textureScale"
            :options="TEXTURE_SCALE_OPTIONS"
            height="2.5rem"
            class="w-full"
          />
        </PropertyRow>

        <PropertyRow label="Max Texture Size">
          <BaseSelect
            data-testid="resource-preview-max-texture-size"
            v-model="resourcePrefs.preview.maxTextureSize"
            :options="MAX_TEXTURE_SIZE_OPTIONS"
            height="2.5rem"
            class="w-full"
          />
        </PropertyRow>

        <PropertyRow label="GPU Power Preference">
          <BaseSelect
            data-testid="resource-preview-power"
            v-model="resourcePrefs.preview.powerPreference"
            :options="POWER_OPTIONS"
            height="2.5rem"
            class="w-full"
          />
        </PropertyRow>

        <div class="flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-8 py-1">
          <BaseCheckbox
            data-testid="resource-preview-pause-editor-loop"
            v-model="resourcePrefs.preview.pauseEditorLoop"
            label="Pause Editor Loop"
            box-size="w-4 h-4"
            icon-size="w-3 h-3"
            text-size="text-sm"
          />
          <BaseCheckbox
            data-testid="resource-preview-preload-audio"
            v-model="resourcePrefs.preview.preloadAudio"
            label="Preload Audio"
            box-size="w-4 h-4"
            icon-size="w-3 h-3"
            text-size="text-sm"
          />
        </div>

        <p class="text-xs text-muted-foreground">
          Texture Scale, Max Texture Size, and GPU Power Preference apply on the next preview session.
        </p>
      </div>
    </section>

    <!-- Mini Console Diagnostics -->
    <section class="space-y-5" data-testid="resources-section-debug">
      <div class="border-b border-border pb-2">
        <h4 class="text-sm font-bold text-foreground">Mini Console Diagnostics</h4>
        <p class="text-xs text-muted-foreground mt-0.5">
          Saved in project. Displays logs and notification outputs over game preview (Toggle with Ctrl + F2).
        </p>
      </div>

      <div class="space-y-6">
        <div class="flex items-center justify-between p-4 rounded-xl bg-card border border-border">
          <div class="space-y-0.5">
            <span class="text-sm font-medium text-foreground">Enable Mini Console</span>
            <p class="text-xs text-muted-foreground">
              Displays logs and notification outputs directly over the game preview viewport.
            </p>
          </div>
          <BaseCheckbox
            v-model="debugSettings.active"
            @update:modelValue="saveDebugSettings"
            box-size="w-5 h-5"
          />
        </div>

        <div :class="{ 'opacity-40 pointer-events-none filter grayscale': !debugSettings.active }" class="space-y-6 transition-all duration-300">
          <PropertyRow label="Console Screen Position">
            <div class="flex flex-col gap-3 w-full">
              <div class="grid grid-cols-3 gap-2 w-48 h-48 p-2 bg-muted/40 border border-border rounded-xl mx-auto md:mx-0">
                <button
                  v-for="pos in positionOptions"
                  :key="pos.value"
                  type="button"
                  @click="setDebugPosition(pos.value)"
                  :title="pos.label"
                  :class="[
                    'rounded-lg border text-[10px] font-mono font-bold flex items-center justify-center transition-all duration-150 cursor-pointer',
                    debugSettings.position === pos.value
                      ? 'bg-primary text-primary-foreground border-primary shadow-sm scale-105'
                      : 'bg-card border-border hover:bg-muted text-muted-foreground'
                  ]"
                >
                  {{ pos.short }}
                </button>
              </div>
              <p class="text-[11px] text-muted-foreground italic text-center md:text-left">
                Current Anchor: <span class="font-semibold text-foreground">{{ currentPositionLabel }}</span>
              </p>
            </div>
          </PropertyRow>

          <PropertyRow label="Dimensions (Pixels)">
            <div class="grid grid-cols-2 gap-3 w-full">
              <BaseNumber
                v-model="debugSettings.width"
                @update:modelValue="saveDebugSettings"
                prefix="W"
                height="2.5rem"
                text-size="text-xs"
                :min="200"
                :max="1200"
                :step="10"
              />
              <BaseNumber
                v-model="debugSettings.height"
                @update:modelValue="saveDebugSettings"
                prefix="H"
                height="2.5rem"
                text-size="text-xs"
                :min="100"
                :max="800"
                :step="10"
              />
            </div>
          </PropertyRow>

          <PropertyRow label="Max Log History">
            <BaseNumber
              v-model="debugSettings.maxLogs"
              @update:modelValue="saveDebugSettings"
              prefix="Logs"
              height="2.5rem"
              text-size="text-xs"
              class="w-full"
              :min="10"
              :max="500"
              :step="10"
            />
          </PropertyRow>
        </div>
      </div>
    </section>
  </div>
</template>

<script setup>
import { computed, reactive, watch } from 'vue';
import { useProjectStore } from '@projects/projects.js';
import { useResourcePrefs, usePerformance } from '@composables/composables.js';
import {
  PropertyRow,
  BaseSelect,
  BaseNumber,
  BaseCheckbox
} from '@components/components.js';

defineProps({ info: Object });

const projectStore = useProjectStore();
const {
  resourcePrefs,
  editorPreset,
  previewPreset,
  applyEditorPreset,
  applyPreviewPreset
} = useResourcePrefs();

// Keep <html class="reduce-motion"> synced with editor resourcePrefs
usePerformance();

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

const RENDER_FPS_OPTIONS = [
  { label: 'Auto', value: 0 },
  { label: '60', value: 60 },
  { label: '30', value: 30 }
];

const POWER_OPTIONS = [
  { label: 'Default', value: 'default' },
  { label: 'High Performance', value: 'high-performance' },
  { label: 'Low Power', value: 'low-power' }
];

function onEditorPresetChange(presetId) {
  if (presetId && presetId !== 'custom') {
    applyEditorPreset(presetId);
  }
}

function onPreviewPresetChange(presetId) {
  if (presetId && presetId !== 'custom') {
    applyPreviewPreset(presetId);
  }
}

const positionOptions = [
  { value: 'top-left', label: 'Top Left', short: 'TL' },
  { value: 'top-center', label: 'Top Center', short: 'TC' },
  { value: 'top-right', label: 'Top Right', short: 'TR' },
  { value: 'middle-left', label: 'Middle Left', short: 'ML' },
  { value: 'middle-center', label: 'Center', short: 'MC' },
  { value: 'middle-right', label: 'Middle Right', short: 'MR' },
  { value: 'bottom-left', label: 'Bottom Left', short: 'BL' },
  { value: 'bottom-center', label: 'Bottom Center', short: 'BC' },
  { value: 'bottom-right', label: 'Bottom Right', short: 'BR' },
];

const currentDebug = computed(() => projectStore.project?.settings?.debug || {});

const debugSettings = reactive({
  active: currentDebug.value.active ?? true,
  position: currentDebug.value.position || 'top-right',
  width: currentDebug.value.width ?? 360,
  height: currentDebug.value.height ?? 220,
  maxLogs: currentDebug.value.maxLogs ?? 50
});

watch(currentDebug, (newVal) => {
  if (newVal) {
    debugSettings.active = newVal.active ?? true;
    debugSettings.position = newVal.position || 'top-right';
    debugSettings.width = newVal.width ?? 360;
    debugSettings.height = newVal.height ?? 220;
    debugSettings.maxLogs = newVal.maxLogs ?? 50;
  }
}, { deep: true });

const currentPositionLabel = computed(() => {
  const match = positionOptions.find(p => p.value === debugSettings.position);
  return match ? match.label : 'Top Right';
});

const setDebugPosition = (pos) => {
  debugSettings.position = pos;
  saveDebugSettings();
};

const saveDebugSettings = () => {
  projectStore.updateDebugSettings({
    active: Boolean(debugSettings.active),
    position: debugSettings.position,
    width: Number(debugSettings.width),
    height: Number(debugSettings.height),
    maxLogs: Number(debugSettings.maxLogs)
  });
};
</script>

<style scoped>
:deep(.property-row) { margin-bottom: 0; }
</style>
