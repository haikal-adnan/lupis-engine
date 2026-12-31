<template>
  <div class="space-y-10">
    <section class="space-y-5">
      <div class="border-b border-border pb-2">
        <h4 class="text-sm font-bold text-foreground">Core Engine</h4>
        <p class="text-xs text-muted-foreground mt-0.5">Configure the startup scene and fixed simulation tick rate.</p>
      </div>
      
      <div class="space-y-6">
        <!-- Initial Scene Selector -->
        <PropertyRow label="Initial Scene">
          <BaseSelect 
            v-model="initialSceneId" 
            :options="sceneStore.sceneOptions"
            placeholder="Select Startup Scene..."
            height="2.5rem"
            class="w-full"
          />
        </PropertyRow>

        <PropertyRow label="Simulation Tick Rate">
          <div class="flex items-center gap-3">
            <BaseNumber v-model="tickRate" prefix="FPS" :min="1" :max="240" :step="1" height="2.5rem" text-size="text-sm" label-size="text-sm" class="font-mono flex-1" />
            <div class="text-sm font-mono text-muted-foreground bg-muted px-4 h-10 flex items-center rounded-md border border-border">
              {{ tickInterval }}ms
            </div>
          </div>
        </PropertyRow>
      </div>
    </section>

    <section class="space-y-5">
      <div class="border-b border-border pb-2">
        <h4 class="text-sm font-bold text-foreground">Viewport & Resolution</h4>
        <p class="text-xs text-muted-foreground mt-0.5">Configure resolution settings for the render canvas and UI layer.</p>
      </div>
      
      <div class="space-y-6">
        <div class="flex items-center gap-8 py-2">
          <BaseCheckbox v-model="active" label="Enable UI Layer" box-size="w-4 h-4" icon-size="w-3 h-3" text-size="text-sm" />
        </div>

        <div :class="{ 'opacity-50 pointer-events-none grayscale': !active }" class="transition-all duration-300 space-y-6">
          <PropertyRow label="Target Resolution">
            <div class="flex items-center gap-3">
              <div class="grid grid-cols-2 gap-3 flex-grow">
                <BaseNumber v-model="refWidth" prefix="W" :min="1" :step="10" height="2.5rem" text-size="text-sm" label-size="text-sm" class="font-mono" />
                <BaseNumber v-model="refHeight" prefix="H" :min="1" :step="10" height="2.5rem" text-size="text-sm" label-size="text-sm" class="font-mono" />
              </div>

              <BaseDropdown align="right">
                <template #trigger="{ isOpen }">
                  <button 
                    class="h-10 w-10 flex items-center justify-center rounded-md border transition-all focus:outline-none shrink-0"
                    :class="isOpen ? 'border-primary bg-primary/10 text-primary' : 'border-input bg-background hover:bg-accent text-muted-foreground shadow-sm'"
                    title="Resolution Presets"
                  >
                    <MonitorPlay class="w-4 h-4" />
                  </button>
                </template>
                <template #default="{ close }">
                  <div class="w-[220px] flex flex-col py-1">
                    <div class="px-3 py-2 text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Common Presets</div>
                    <button v-for="(preset, idx) in PRESETS" :key="idx" @click="applyPreset(preset); close()" class="relative flex items-center justify-between w-full px-3 py-2 text-xs text-left hover:bg-accent transition-colors" :class="isCurrent(preset) ? 'text-primary font-medium bg-primary/5' : 'text-foreground'">
                      <span>{{ preset.label }}</span>
                      <Check v-if="isCurrent(preset)" class="w-3.5 h-3.5" />
                      <span v-else class="text-[10px] text-muted-foreground font-mono">{{ preset.w }}x{{ preset.h }}</span>
                    </button>
                    <div class="h-px bg-border my-1"></div>
                    <button @click="swapDimensions(); close()" class="flex items-center w-full px-3 py-2 text-xs hover:bg-accent transition-colors text-foreground">
                      <ArrowRightLeft class="w-3.5 h-3.5 mr-2 text-muted-foreground" />
                      <span>Swap Orientation</span>
                    </button>
                  </div>
                </template>
              </BaseDropdown>
            </div>
          </PropertyRow>

          <PropertyRow label="Scale Mode">
            <BaseSelect
              data-testid="settings-scale-mode-select"
              v-model="scaleMode"
              :options="SCALE_MODE_OPTIONS"
              height="2.5rem"
              class="w-full"
            />
          </PropertyRow>

          <PropertyRow label="Orientation">
            <BaseSelect
              data-testid="settings-orientation-select"
              v-model="orientation"
              :options="ORIENTATION_OPTIONS"
              height="2.5rem"
              class="w-full"
            />
          </PropertyRow>

          <div class="flex items-center gap-8 py-1">
            <BaseCheckbox
              v-model="showFullscreenButton"
              label="Show Fullscreen Button"
              box-size="w-4 h-4"
              icon-size="w-3 h-3"
              text-size="text-sm"
              data-testid="settings-fullscreen-button-checkbox"
            />
          </div>
        </div>
      </div>
    </section>

    <section class="space-y-5" data-testid="settings-section-rendering">
      <div class="border-b border-border pb-2">
        <h4 class="text-sm font-bold text-foreground">Rendering</h4>
        <p class="text-xs text-muted-foreground mt-0.5">Default texture filter applied only when creating new sprites, tilemaps, or animator clips.</p>
      </div>

      <div class="space-y-4">
        <PropertyRow label="Default Texture Filter">
          <BaseSelect
            data-testid="settings-default-filter-mode-select"
            v-model="defaultFilterMode"
            :options="FILTER_MODE_OPTIONS"
            height="2.5rem"
            class="w-full"
          />
        </PropertyRow>
      </div>
    </section>

    <section class="space-y-5" data-testid="settings-section-audio">
      <div class="border-b border-border pb-2">
        <h4 class="text-sm font-bold text-foreground">Audio Defaults</h4>
        <p class="text-xs text-muted-foreground mt-0.5">Initial volume and mute state for each audio bus on game startup.</p>
      </div>

      <div class="space-y-4">
        <PropertyRow
          v-for="bus in AUDIO_BUSES"
          :key="bus.id"
          :label="bus.label"
        >
          <div class="flex items-center gap-4 w-full">
            <BaseNumber
              :data-testid="`settings-audio-${bus.id}-volume`"
              :modelValue="getAudioBus(bus.id).volume"
              @update:modelValue="(val) => setAudioVolume(bus.id, val)"
              :min="0"
              :max="100"
              :step="5"
              height="2.5rem"
              text-size="text-sm"
              label-size="text-sm"
              class="font-mono flex-1"
            />
            <span class="text-xs font-mono text-muted-foreground w-6 text-right">%</span>
            <BaseCheckbox
              :data-testid="`settings-audio-${bus.id}-mute`"
              :modelValue="getAudioBus(bus.id).isMute"
              @update:modelValue="(val) => setAudioMute(bus.id, val)"
              label="Mute"
              box-size="w-4 h-4"
              icon-size="w-3 h-3"
              text-size="text-sm"
              class="shrink-0"
            />
          </div>
        </PropertyRow>
      </div>
    </section>
  </div>
</template>

<script setup>
import { computed } from 'vue';
import { MonitorPlay, Check, ArrowRightLeft } from 'lucide-vue-next';
import { useInspectorBinding } from "@inspectors/inspectors.js";
import { useSceneStore } from '@scenes/scenes.js';
import { useProjectStore } from '@projects/projects.js';

import {
  PropertyRow,
  BaseNumber,
  BaseCheckbox,
  BaseDropdown,
  BaseSelect
} from '@components/components.js';

defineProps({ info: Object });

const sceneStore = useSceneStore();
const projectStore = useProjectStore();
const { bindSettingProp, updateUISettingsBulk } = useInspectorBinding();

// Setting Bindings
const initialSceneId = bindSettingProp(null, 'initialSceneId');
const tickRate = bindSettingProp(null, 'tickRate');
const active = bindSettingProp('ui', 'active');
const refWidth = bindSettingProp('ui', 'width');
const refHeight = bindSettingProp('ui', 'height');
const rawScaleMode = bindSettingProp('ui', 'scaleMode');
const rawOrientation = bindSettingProp('ui', 'orientation');
const rawShowFullscreenButton = bindSettingProp('ui', 'showFullscreenButton');

const FILTER_MODE_OPTIONS = [
  { label: 'Pixelated (Nearest)', value: 'pixelated' },
  { label: 'Smooth (Linear)', value: 'smooth' }
];

const AUDIO_BUSES = [
  { id: 'master', label: 'Master' },
  { id: 'background', label: 'Background' },
  { id: 'sfx', label: 'SFX' },
  { id: 'voice', label: 'Voice' }
];

const defaultFilterMode = computed({
  get: () => projectStore.project?.settings?.defaultFilterMode === 'smooth' ? 'smooth' : 'pixelated',
  set: (val) => {
    projectStore.setDefaultFilterMode(val);
  }
});

const getAudioBus = (busId) => {
  const bus = projectStore.project?.settings?.audio?.[busId];
  return {
    volume: bus?.volume !== undefined ? Number(bus.volume) : 100,
    isMute: Boolean(bus?.isMute ?? false)
  };
};

const setAudioVolume = (busId, val) => {
  projectStore.updateAudioSettings(busId, { volume: val });
};

const setAudioMute = (busId, val) => {
  projectStore.updateAudioSettings(busId, { isMute: Boolean(val) });
};

const scaleMode = computed({
  get: () => rawScaleMode.value || 'fit',
  set: (val) => { rawScaleMode.value = val === 'expand' ? 'expand' : 'fit'; }
});

const orientation = computed({
  get: () => rawOrientation.value || 'auto',
  set: (val) => { rawOrientation.value = (val === 'landscape' || val === 'portrait') ? val : 'auto'; }
});

const showFullscreenButton = computed({
  get: () => rawShowFullscreenButton.value !== false,
  set: (val) => { rawShowFullscreenButton.value = Boolean(val); }
});

const tickInterval = computed(() => (1000 / (tickRate.value || 60)).toFixed(2));

const SCALE_MODE_OPTIONS = [
  { label: 'Fit (Letterbox)', value: 'fit' },
  { label: 'Expand (Fill Screen)', value: 'expand' }
];

const ORIENTATION_OPTIONS = [
  { label: 'Auto', value: 'auto' },
  { label: 'Landscape', value: 'landscape' },
  { label: 'Portrait', value: 'portrait' }
];

const PRESETS = [
  { label: 'Desktop / HD (16:9)', w: 1280, h: 720 },
  { label: 'Full HD (16:9)', w: 1920, h: 1080 },
  { label: 'Mobile Portrait (9:16)', w: 720, h: 1280 },
  { label: 'Mobile Portrait HD (9:16)', w: 1080, h: 1920 },
  { label: 'Mobile Modern (19.5:9)', w: 844, h: 390 },
  { label: 'iPad / Tablet (4:3)', w: 1024, h: 768 },
  { label: '4K UHD', w: 3840, h: 2160 },
];

const applyPreset = (p) => updateUISettingsBulk({ width: p.w, height: p.h });
const isCurrent = (p) => refWidth.value === p.w && refHeight.value === p.h;
const swapDimensions = () => {
  const temp = refWidth.value;
  refWidth.value = refHeight.value;
  refHeight.value = temp;
};
</script>