<template>
  <div class="flex flex-col h-full w-full relative outline-none select-none" data-testid="editor-scene-section">
    
    <PropertySection title="Scene Properties" :icon="Monitor" :default-open="true" data-testid="scene-properties-section">
      <template #menu="{ close }">
        <div class="p-1 space-y-0.5 min-w-[160px]" role="menu">
          <button
            type="button"
            role="menuitem"
            data-testid="scene-properties-reset-btn"
            @click="resetSceneProperties(); close()"
            class="relative flex w-full cursor-pointer select-none items-center rounded-sm px-2 py-1.5 text-xs outline-none hover:bg-accent hover:text-accent-foreground transition-colors"
          >
            <RotateCcw class="w-3.5 h-3.5 mr-2 opacity-70" />
            Reset to Default
          </button>
        </div>
      </template>

      <div class="py-1">
        <PropertyRow label="Background Color">
          <BaseColor v-model="backgroundColor" :show-input="true" class="w-full" data-testid="scene-bg-color-picker" />
        </PropertyRow>
      </div>
    </PropertySection>

    <PropertySection title="World Physics" :icon="Wind" :default-open="false" data-testid="scene-physics-section">
      <template #menu="{ close }">
        <div class="p-1 space-y-0.5 min-w-[160px]" role="menu">
          <button
            type="button"
            role="menuitem"
            data-testid="scene-physics-reset-btn"
            @click="resetPhysics(); close()"
            class="relative flex w-full cursor-pointer select-none items-center rounded-sm px-2 py-1.5 text-xs outline-none hover:bg-accent hover:text-accent-foreground transition-colors"
          >
            <RotateCcw class="w-3.5 h-3.5 mr-2 opacity-70" />
            Reset to Default
          </button>
        </div>
      </template>

      <div class="space-y-2 py-1">
        <PropertyRow label="Gravity (Y)">
          <BaseNumber v-model="gravity" class="font-mono w-full" :step="10" data-testid="scene-gravity-input" />
        </PropertyRow>
        <PropertyRow label="Air Drag">
          <BaseNumber v-model="drag" class="font-mono w-full" :step="0.1" :min="0" data-testid="scene-drag-input" />
        </PropertyRow>
      </div>
    </PropertySection>

    <PropertySection title="World Boundaries" :icon="Maximize2" :default-open="false" data-testid="scene-world-bounds-section">
      <template #menu="{ close }">
        <div class="p-1 space-y-0.5 min-w-[160px]" role="menu">
          <button
            type="button"
            role="menuitem"
            data-testid="scene-world-bounds-reset-btn"
            @click="resetWorldBounds(); close()"
            class="relative flex w-full cursor-pointer select-none items-center rounded-sm px-2 py-1.5 text-xs outline-none hover:bg-accent hover:text-accent-foreground transition-colors"
          >
            <RotateCcw class="w-3.5 h-3.5 mr-2 opacity-70" />
            Reset to Default
          </button>
        </div>
      </template>

      <div class="space-y-2 py-1">
        <BaseCheckbox v-model="boundsActive" label="Enable Bounds" text-size="text-xs" data-testid="scene-bounds-active-toggle" />
        <div class="space-y-2 transition-opacity" :class="{ 'opacity-40 pointer-events-none': !boundsActive }">
          <PropertyRow label="Bounds X">
            <div class="grid grid-cols-2 gap-1.5">
              <BaseNumber v-model="x1" prefix="Min" class="font-mono" data-testid="scene-bounds-x1-input" />
              <BaseNumber v-model="x2" prefix="Max" class="font-mono" data-testid="scene-bounds-x2-input" />
            </div>
          </PropertyRow>
          <PropertyRow label="Bounds Y">
            <div class="grid grid-cols-2 gap-1.5">
              <BaseNumber v-model="y1" prefix="Min" class="font-mono" data-testid="scene-bounds-y1-input" />
              <BaseNumber v-model="y2" prefix="Max" class="font-mono" data-testid="scene-bounds-y2-input" />
            </div>
          </PropertyRow>
        </div>
      </div>
    </PropertySection>

    <PropertySection title="Camera" :icon="Camera" :default-open="false" data-testid="scene-camera-section">
      <template #menu="{ close }">
        <div class="p-1 space-y-0.5 min-w-[160px]" role="menu">
          <button
            type="button"
            role="menuitem"
            data-testid="scene-camera-menu-reset-btn"
            @click="resetCamera(); close()"
            class="relative flex w-full cursor-pointer select-none items-center rounded-sm px-2 py-1.5 text-xs outline-none hover:bg-accent hover:text-accent-foreground transition-colors"
          >
            <RotateCcw class="w-3.5 h-3.5 mr-2 opacity-70" />
            Reset to Default
          </button>
        </div>
      </template>

      <div class="space-y-2 py-1">
        <PropertyRow label="Position">
          <div class="flex items-center gap-1.5">
            <div class="grid grid-cols-2 gap-1.5 flex-1">
              <BaseNumber v-model="camX" prefix="X" class="font-mono" data-testid="scene-camera-x-input" />
              <BaseNumber v-model="camY" prefix="Y" class="font-mono" data-testid="scene-camera-y-input" />
            </div>
            <button
              type="button"
              @click="resetCameraPosition"
              class="h-8 w-8 flex items-center justify-center rounded-md border border-border bg-background text-muted-foreground hover:bg-muted hover:text-foreground transition-colors shrink-0 cursor-pointer"
              title="Reset to Center"
              data-testid="scene-camera-reset-btn"
            >
              <RotateCcw class="w-3.5 h-3.5" />
            </button>
          </div>
        </PropertyRow>
        <PropertyRow label="Zoom / Lerp">
          <div class="grid grid-cols-2 gap-1.5">
            <BaseNumber v-model="camZoom" prefix="Z" class="font-mono" :step="0.1" :min="0.1" data-testid="scene-camera-zoom-input" />
            <BaseNumber v-model="camLerp" prefix="L" class="font-mono" :step="0.01" :min="0" :max="1" data-testid="scene-camera-lerp-input" />
          </div>
        </PropertyRow>
      </div>
    </PropertySection>

  </div>
</template>

<script setup>
import { Monitor, Wind, Maximize2, Camera, RotateCcw } from 'lucide-vue-next';
import { useInspectorBinding } from "@inspectors/inspectors.js";
import { useProjectStore } from '@projects/projects.js';

import {
  PropertySection,
  PropertyRow,
  BaseColor,
  BaseNumber,
  BaseCheckbox
} from '@components/components.js';

const { bindSettingProp } = useInspectorBinding();
const projectStore = useProjectStore();

const backgroundColor = bindSettingProp(null, 'backgroundColor');

const gravity = bindSettingProp('physics', 'gravity');
const drag = bindSettingProp('physics', 'drag');

const boundsActive = bindSettingProp('worldBounds', 'active');
const x1 = bindSettingProp('worldBounds', 'x1');
const x2 = bindSettingProp('worldBounds', 'x2');
const y1 = bindSettingProp('worldBounds', 'y1');
const y2 = bindSettingProp('worldBounds', 'y2');

const camX = bindSettingProp('camera', 'x');
const camY = bindSettingProp('camera', 'y');
const camZoom = bindSettingProp('camera', 'zoom');
const camLerp = bindSettingProp('camera', 'lerp');

const resetSceneProperties = () => {
  backgroundColor.value = '#222222';
};

const resetPhysics = () => {
  gravity.value = 1200;
  drag.value = 5;
};

const resetWorldBounds = () => {
  boundsActive.value = false;
  x1.value = -960;
  x2.value = 2880;
  y1.value = -540;
  y2.value = 1620;
};

const resetCameraPosition = () => {
  const uiWidth = projectStore.project?.settings?.ui?.width || 1920;
  const uiHeight = projectStore.project?.settings?.ui?.height || 1080;
  camX.value = uiWidth / 2;
  camY.value = uiHeight / 2;
};

const resetCamera = () => {
  resetCameraPosition();
  camZoom.value = 1;
  camLerp.value = 0.1;
};
</script>

<style scoped>
:deep(.property-row) {
  margin-bottom: 0.25rem;
}
</style>