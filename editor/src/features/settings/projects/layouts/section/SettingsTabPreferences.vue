<template>
  <div class="space-y-8 relative" data-testid="settings-tab-preferences-content">
    <!-- Section: Editor Appearance -->
    <section class="space-y-5">
      <div class="border-b border-border pb-2">
        <h4 class="text-sm font-bold text-foreground">Editor Appearance</h4>
        <p class="text-xs text-muted-foreground mt-0.5">Customize your editor color scheme and workspace theme.</p>
      </div>

      <div class="space-y-4">
        <PropertyRow label="Theme Mode">
          <div class="flex items-center gap-3">
            <BaseButton
              data-testid="theme-toggle-btn"
              :data-theme="isDark ? 'dark' : 'light'"
              @click="toggleTheme"
            >
              <Moon v-if="isDark" class="w-4 h-4 mr-2 text-blue-400" />
              <Sun v-else class="w-4 h-4 mr-2 text-amber-500" />
              <span>{{ isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode' }}</span>
            </BaseButton>
            <span class="text-xs text-muted-foreground">
              Current active theme: <strong class="font-mono text-foreground capitalize">{{ isDark ? 'dark' : 'light' }}</strong>
            </span>
          </div>
        </PropertyRow>
      </div>
    </section>

    <!-- Section: Grid & Guides -->
    <section class="space-y-5" data-testid="settings-section-grid-guides">
      <div class="border-b border-border pb-2">
        <h4 class="text-sm font-bold text-foreground">Grid & Guides</h4>
        <p class="text-xs text-muted-foreground mt-0.5">Visual guidelines, rulers, snapping, and UI overlays for the editor canvas.</p>
      </div>

      <div class="space-y-6">
        <div class="flex flex-wrap items-center gap-x-8 gap-y-3 py-1">
          <BaseCheckbox
            v-model="gridVisible"
            label="Show Grid"
            box-size="w-4 h-4"
            icon-size="w-3 h-3"
            text-size="text-sm"
            data-testid="preferences-grid-visible-toggle"
          />
          <BaseCheckbox
            v-model="gridSnap"
            label="Snap to Grid"
            box-size="w-4 h-4"
            icon-size="w-3 h-3"
            text-size="text-sm"
            data-testid="preferences-grid-snap-toggle"
          />
          <BaseCheckbox
            v-model="showRulers"
            label="Show Editor Rulers"
            box-size="w-4 h-4"
            icon-size="w-3 h-3"
            text-size="text-sm"
            data-testid="preferences-show-rulers-toggle"
          />
          <BaseCheckbox
            v-model="showBorder"
            label="Show UI Bounds"
            :disabled="!uiActive"
            box-size="w-4 h-4"
            icon-size="w-3 h-3"
            text-size="text-sm"
            data-testid="preferences-show-ui-bounds-toggle"
          />
          <BaseCheckbox
            v-model="smartGuides"
            label="Enable Smart Guides (UI)"
            :disabled="!uiActive"
            box-size="w-4 h-4"
            icon-size="w-3 h-3"
            text-size="text-sm"
            data-testid="settings-smart-guides-checkbox"
          />
        </div>

        <PropertyRow label="Cell Dimensions">
          <div class="flex items-center gap-3">
            <div class="grid grid-cols-2 gap-3 flex-grow">
              <BaseNumber v-model="gridWidth" @update:model-value="onWidthChange" prefix="W" height="2.5rem" text-size="text-sm" label-size="text-sm" :min="1" :step="1" class="font-mono" />
              <BaseNumber v-model="gridHeight" @update:model-value="onHeightChange" prefix="H" height="2.5rem" text-size="text-sm" label-size="text-sm" :min="1" :step="1" class="font-mono" />
            </div>
            <button
              type="button"
              @click="isRatioLocked = !isRatioLocked"
              class="h-10 w-10 flex items-center justify-center rounded-md border transition-colors focus:outline-none shrink-0 cursor-pointer"
              :class="isRatioLocked ? 'border-primary bg-primary/5 text-primary' : 'border-border bg-background text-muted-foreground hover:bg-muted'"
              :title="isRatioLocked ? 'Unlock Ratio' : 'Lock Ratio'"
            >
              <Lock v-if="isRatioLocked" class="w-4 h-4" />
              <Unlock v-else class="w-4 h-4 opacity-50" />
            </button>
          </div>
        </PropertyRow>

        <PropertyRow label="Line Style">
          <div class="flex gap-3">
            <BaseColor v-model="gridColor" height="2.5rem" class="flex-1" />
            <BaseNumber v-model="gridOpacity" height="2.5rem" text-size="text-sm" label-size="text-sm" :min="0" :max="1" :step="0.01" prefix="Op" class="w-24 font-mono" />
          </div>
        </PropertyRow>
      </div>
    </section>

    <!-- Section: Code Editor Preferences -->
    <section class="space-y-5">
      <div class="border-b border-border pb-2">
        <h4 class="text-sm font-bold text-foreground">Code Editor</h4>
        <p class="text-xs text-muted-foreground mt-0.5">Customize your script and custom node code editor settings.</p>
      </div>

      <div class="space-y-4">
        <PropertyRow label="Code Zoom Level">
          <div class="flex items-center gap-3">
            <BaseNumber
              v-model="codeZoom"
              :min="70"
              :max="200"
              :step="10"
              class="w-24 font-mono text-xs"
              data-testid="preferences-code-zoom-input"
            />
            <span class="text-xs text-muted-foreground">%</span>
          </div>
        </PropertyRow>
      </div>
    </section>

    <!-- Section: Mobile Editor -->
    <section class="space-y-5" data-testid="settings-section-mobile-editor">
      <div class="border-b border-border pb-2">
        <h4 class="text-sm font-bold text-foreground">Mobile Editor</h4>
        <p class="text-xs text-muted-foreground mt-0.5">Local workspace controls for touch devices. Not exported with the game.</p>
      </div>

      <div class="space-y-4">
        <PropertyRow label="Authoring Mobile">
          <BaseSelect
            v-model="authoringMobileMode"
            :options="AUTHORING_MOBILE_OPTIONS"
            height="2.5rem"
            class="w-full"
            data-testid="preferences-authoring-mobile-mode"
          />
        </PropertyRow>

        <div class="flex flex-col gap-3 py-1">
          <BaseCheckbox
            v-model="mobilePrefs.oneFingerPan"
            label="One-Finger Pan Default"
            :disabled="!isAuthoringMobileActive"
            box-size="w-4 h-4"
            icon-size="w-3 h-3"
            text-size="text-sm"
            data-testid="preferences-mobile-one-finger-pan"
          />
          <BaseCheckbox
            v-model="mobilePrefs.largeTouchHandles"
            label="Large Touch Handles"
            :disabled="!isAuthoringMobileActive"
            box-size="w-4 h-4"
            icon-size="w-3 h-3"
            text-size="text-sm"
            data-testid="preferences-mobile-large-handles"
          />
          <BaseCheckbox
            v-model="mobilePrefs.tapToConnectPins"
            label="Tap-to-Connect Pins"
            :disabled="!isAuthoringMobileActive"
            box-size="w-4 h-4"
            icon-size="w-3 h-3"
            text-size="text-sm"
            data-testid="preferences-mobile-tap-connect"
          />
          <BaseCheckbox
            v-model="mobilePrefs.inPagePreview"
            label="In-Page Preview"
            box-size="w-4 h-4"
            icon-size="w-3 h-3"
            text-size="text-sm"
            data-testid="settings-inpage-preview-checkbox"
          />
        </div>
      </div>
    </section>

    <!-- Section: Reset Local Preferences -->
    <section class="space-y-5" data-testid="settings-section-reset-local">
      <div class="border-b border-border pb-2">
        <h4 class="text-sm font-bold text-foreground">Local Storage</h4>
        <p class="text-xs text-muted-foreground mt-0.5">Reset local device preferences without modifying your project file.</p>
      </div>

      <PropertyRow label="Reset Preferences">
        <div class="flex items-center justify-between w-full gap-4">
          <span class="text-xs text-muted-foreground">Restore theme, mobile editor, and editor/preview resource settings to defaults.</span>
          <BaseButton
            data-testid="preferences-reset-local-btn"
            ghost
            height-class="h-9"
            text-size="text-xs"
            class="shrink-0"
            @click="handleResetLocalPrefs"
          >
            Reset Local
          </BaseButton>
        </div>
      </PropertyRow>
    </section>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue';
import { Sun, Moon, Lock, Unlock } from 'lucide-vue-next';
import { PropertyRow, BaseButton, BaseCheckbox, BaseColor, BaseNumber, BaseSelect } from '@components/components.js';
import { useTheme, useMobileEditor, useResourcePrefs, useConfirm, usePopAlert } from '@composables/composables.js';
import { useInspectorBinding } from '@inspectors/inspectors.js';
import { DEFAULT_EDITOR_RESOURCES, DEFAULT_PREVIEW_RESOURCES } from '@core/Schema/resourceSettings.js';

defineProps({ info: Object });

const { isDark, toggleTheme, resetToSystem } = useTheme();
const { mobilePrefs, resetPrefs: resetMobilePrefs } = useMobileEditor();
const { resourcePrefs } = useResourcePrefs();
const { confirm } = useConfirm();
const { showPop } = usePopAlert();
const { bindSettingProp } = useInspectorBinding();

const showRulers = bindSettingProp(null, 'showRulers');
const codeZoom = bindSettingProp('codeEditor', 'zoom');
const uiActive = bindSettingProp('ui', 'active');
const showBorder = bindSettingProp('ui', 'showUIBorder');
const smartGuides = bindSettingProp('ui', 'smartGuides');

const gridVisible = bindSettingProp('grid', 'visible');
const gridSnap = bindSettingProp('grid', 'snap');
const gridWidth = bindSettingProp('grid', 'width');
const gridHeight = bindSettingProp('grid', 'height');
const gridColor = bindSettingProp('grid', 'color');
const gridOpacity = bindSettingProp('grid', 'opacity');

const isRatioLocked = ref(true);
const onWidthChange = (newVal) => {
  gridWidth.value = newVal;
  if (isRatioLocked.value) gridHeight.value = newVal;
};
const onHeightChange = (newVal) => {
  gridHeight.value = newVal;
  if (isRatioLocked.value) gridWidth.value = newVal;
};

const AUTHORING_MOBILE_OPTIONS = [
  { label: 'Disable', value: 'disable' },
  { label: 'Active', value: 'active' }
];

const authoringMobileMode = computed({
  get: () => mobilePrefs.authoringMobileMode,
  set: (val) => {
    mobilePrefs.authoringMobileMode = val === 'active' ? 'active' : 'disable';
  }
});

const isAuthoringMobileActive = computed(() => authoringMobileMode.value === 'active');

async function handleResetLocalPrefs() {
  const confirmed = await confirm({
    title: 'Reset Local Preferences?',
    message: 'Theme, mobile editor, and editor/preview resource settings will be restored to default. Project data is not affected.',
    type: 'warning',
    confirmText: 'Reset'
  });
  if (!confirmed) return;

  resetToSystem();
  if (typeof localStorage !== 'undefined') {
    localStorage.removeItem('lupis_theme');
  }
  resetMobilePrefs();
  Object.assign(resourcePrefs.editor, DEFAULT_EDITOR_RESOURCES);
  Object.assign(resourcePrefs.preview, DEFAULT_PREVIEW_RESOURCES);

  showPop({
    title: 'Preferences Reset',
    message: 'Local editor preferences restored to defaults.',
    type: 'success'
  });
}
</script>

<style scoped>
:deep(.property-row) { margin-bottom: 0; }
</style>
