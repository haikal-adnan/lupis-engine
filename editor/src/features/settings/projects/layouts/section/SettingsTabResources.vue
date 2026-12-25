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

    <!-- Runtime -->
    <section class="space-y-5" data-testid="resources-section-runtime">
      <div class="border-b border-border pb-2">
        <h4 class="text-sm font-bold text-foreground">Runtime</h4>
        <p class="text-xs text-muted-foreground mt-0.5">Saved in project and applied to exported builds. FPS follows Simulation Tick Rate.</p>
      </div>

      <div class="space-y-5">
        <PropertyRow label="Preset">
          <BaseSelect
            data-testid="resource-runtime-preset"
            :modelValue="runtimePreset"
            @update:modelValue="onRuntimePresetChange"
            :options="PRESET_OPTIONS"
            height="2.5rem"
            class="w-full"
          />
        </PropertyRow>

        <PropertyRow label="Max DPR">
          <BaseSelect
            data-testid="resource-runtime-max-dpr"
            :modelValue="runtimeResources.maxDpr"
            @update:modelValue="(val) => updateRuntimeField('maxDpr', val)"
            :options="DPR_OPTIONS"
            height="2.5rem"
            class="w-full"
          />
        </PropertyRow>

        <PropertyRow label="Texture Scale">
          <BaseSelect
            data-testid="resource-runtime-texture-scale"
            :modelValue="runtimeResources.textureScale"
            @update:modelValue="(val) => updateRuntimeField('textureScale', val)"
            :options="TEXTURE_SCALE_OPTIONS"
            height="2.5rem"
            class="w-full"
          />
        </PropertyRow>

        <PropertyRow label="Max Texture Size">
          <BaseSelect
            data-testid="resource-runtime-max-texture-size"
            :modelValue="runtimeResources.maxTextureSize"
            @update:modelValue="(val) => updateRuntimeField('maxTextureSize', val)"
            :options="MAX_TEXTURE_SIZE_OPTIONS"
            height="2.5rem"
            class="w-full"
          />
        </PropertyRow>

        <PropertyRow label="GPU Power Preference">
          <BaseSelect
            data-testid="resource-runtime-power"
            :modelValue="runtimeResources.powerPreference"
            @update:modelValue="(val) => updateRuntimeField('powerPreference', val)"
            :options="POWER_OPTIONS"
            height="2.5rem"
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
    </section>
  </div>
</template>

<script setup>
import { computed } from 'vue';
import { useProjectStore } from '@projects/projects.js';
import { useResourcePrefs, usePerformance } from '@composables/composables.js';
import {
  RESOURCE_PRESETS,
  normalizeRuntimeResources,
  detectPreset,
  getPresetValues
} from '@core/Schema/resourceSettings.js';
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

function onRuntimePresetChange(presetId) {
  const values = getPresetValues('runtime', presetId);
  if (values) {
    projectStore.updateResourceSettings(values);
  }
}

function updateRuntimeField(key, val) {
  projectStore.updateResourceSettings({ [key]: val });
}
</script>

<style scoped>
:deep(.property-row) { margin-bottom: 0; }
</style>
