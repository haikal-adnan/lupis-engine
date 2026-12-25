<!-- EditorView.vue -->
<script setup>
import { ref, shallowRef, computed, watch, onMounted, onUnmounted } from 'vue';

import { 
  useLayoutState,
  useTab,
  useAppInit,
  useMobileEditor,
  usePreview
} from '@composables/composables.js';

import { useWorkspaceStore } from '@workspaces/workspaces.js';
import { useScriptStore } from '@scripts/scripts.js';
import { useSceneStore } from '@scenes/scenes.js';

import EditorLayout from '@layouts/EditorLayout.vue';
import TopBar from '@layouts/parts/TopBar.vue';
import LeftPanel from '@layouts/parts/LeftPanel.vue';
import AppLoading from '@layouts/AppLoading.vue';
import RightPanel from '@layouts/parts/RightPanel.vue';
import BottomBar from '@layouts/parts/BottomBar.vue';
import BottomOverlay from '@layouts/parts/BottomOverlay.vue';
import { useHistory } from '@historys/historys.js'

import { AssetPanel } from '@assets/assets.js';
import { EditorSettingsModal } from '@settings/settings.js';

const { setupListeners, cleanupListeners } = useHistory();

const LANDSCAPE_DISMISSED_KEY = 'lupis_landscape_prompt_dismissed';
const showLandscapePrompt = ref(false);
const landscapeError = ref('');

const isSessionDismissed = () => {
  try {
    return typeof sessionStorage !== 'undefined' && sessionStorage.getItem(LANDSCAPE_DISMISSED_KEY) === '1';
  } catch {
    return false;
  }
};

const isMobilePortrait = () => {
  if (typeof window === 'undefined') return false;
  const isCoarseOrNarrow = Boolean(window.matchMedia?.('(pointer: coarse)')?.matches) || window.innerWidth < 768;
  return isCoarseOrNarrow && window.innerHeight > window.innerWidth;
};

const syncLandscapePrompt = () => {
  if (isSessionDismissed()) {
    showLandscapePrompt.value = false;
    return;
  }
  if (!isMobilePortrait()) {
    showLandscapePrompt.value = false;
    landscapeError.value = '';
    return;
  }
  showLandscapePrompt.value = true;
};

const dismissLandscapePrompt = () => {
  try {
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.setItem(LANDSCAPE_DISMISSED_KEY, '1');
    }
  } catch {}
  showLandscapePrompt.value = false;
  landscapeError.value = '';
};

const enterLandscape = async () => {
  landscapeError.value = '';
  try {
    if (typeof screen === 'undefined' || typeof screen.orientation?.lock !== 'function') {
      landscapeError.value = 'This browser does not support automatic orientation lock. Rotate your device manually.';
      return;
    }
    if (typeof document !== 'undefined' && !document.fullscreenElement && typeof document.documentElement?.requestFullscreen === 'function') {
      await document.documentElement.requestFullscreen();
    }
    await screen.orientation.lock('landscape');
    showLandscapePrompt.value = false;
  } catch {
    landscapeError.value = 'Could not lock orientation automatically. Rotate your device manually.';
  }
};

onMounted(() => {
  setupListeners();
  syncLandscapePrompt();
  window.addEventListener('resize', syncLandscapePrompt);
  window.addEventListener('orientationchange', syncLandscapePrompt);
});

onUnmounted(() => {
  cleanupListeners();
  window.removeEventListener('resize', syncLandscapePrompt);
  window.removeEventListener('orientationchange', syncLandscapePrompt);
});

const handleOpenSettings = () => {
  workspaceStore.openSettingsModal();
};

const { isLoading } = useAppInit();
const { isMobileLayout: isNarrowScreen } = useMobileEditor();
const { isInPagePreviewOpen, inPagePreviewUrl, closeInPagePreview } = usePreview();

const {
  layoutRef,
  isLeftSidebarCollapsed,
  isRightSidebarCollapsed,
  toggleLeftSidebar,
  toggleRightSidebar
} = useLayoutState();

watch(
  isNarrowScreen,
  (narrow) => {
    if (narrow) {
      isLeftSidebarCollapsed.value = true;
      isRightSidebarCollapsed.value = true;
    }
  },
  { immediate: true }
);

const { currentLayout } = useTab();

const currentBottomComponent = shallowRef(AssetPanel);

const isLeftHidden = computed(() => !currentLayout.value.left);
const isRightHidden = computed(() => !currentLayout.value.right);
const isBottomHidden = computed(() => !currentLayout.value.showBottom);

const workspaceStore = useWorkspaceStore();
const scriptStore = useScriptStore();
const sceneStore = useSceneStore();

watch(
  () => workspaceStore.activeTabId, 
  (newTabId) => {
    const currentTab = workspaceStore.activeTab;
    if (!currentTab) return;

    if (currentTab.type === 'diagram') {
      const targetScript = scriptStore.getScriptById(newTabId);
      if (targetScript) {
        scriptStore.setActiveScript(targetScript);
        scriptStore.setSelectedNode(null);
      } else {
        scriptStore.setActiveScript(null);
      }
    } 
    else if (currentTab.type === 'tilemap') {
      const entityId = newTabId;

      if (!sceneStore.selectedEntityIds.includes(entityId)) {
         sceneStore.selectedEntityIds = [entityId];
      }
      
      scriptStore.setActiveScript(null);
    }
    else if (currentTab.type === 'scene') {
      scriptStore.setActiveScript(null);
    }
    else if (currentTab.type === 'ui') {
        scriptStore.setActiveScript(null);
    }
  },
  { immediate: true }
);

const handleComponentUpdate = (component) => {
  currentBottomComponent.value = component;
};

watch(
  () => workspaceStore.isBottomBarOpen,
  (isOpen) => {
    layoutRef.value?.setBottomPanel(isOpen);
  }
);

const onLayoutClosePanel = () => {
  if (workspaceStore.isBottomBarOpen) {
    workspaceStore.toggleBottomBar();
  }
};

const onLayoutDragOpen = () => {
  if (!workspaceStore.isBottomBarOpen) {
    workspaceStore.toggleBottomBar();
  }
};
</script>

<template>
  <div class="relative w-full h-full"> 
    <EditorLayout 
      ref="layoutRef"
      :is-left-collapsed="isLeftSidebarCollapsed"
      @update:is-left-collapsed="val => isLeftSidebarCollapsed = val"
      :is-right-collapsed="isRightSidebarCollapsed"
      @update:is-right-collapsed="val => isRightSidebarCollapsed = val"
      :hide-left="isLeftHidden"
      :hide-right="isRightHidden"
      :hide-bottom="isBottomHidden"
      :class="{ 'pointer-events-none select-none': workspaceStore.isSettingsModalOpen }"
      @close="onLayoutClosePanel"
      @drag-open="onLayoutDragOpen"
    >
      <template #canvas>
        <KeepAlive>
          <component :is="currentLayout.center" />
        </KeepAlive>
      </template>

      <template #topbar>
        <TopBar @settings="handleOpenSettings" />
      </template>

      <template #left-panel>
        <LeftPanel 
          v-if="!isLeftHidden" 
          :collapsed="isLeftSidebarCollapsed"
          :title="currentLayout.leftTitle"
          :locked="workspaceStore.isSettingsModalOpen"
          @toggle="toggleLeftSidebar" 
        >
          <component :is="currentLayout.left" />
        </LeftPanel>
      </template>

      <template #right-panel>
        <RightPanel 
          v-if="!isRightHidden"
          :collapsed="isRightSidebarCollapsed"
          :title="currentLayout.rightTitle"
          :locked="workspaceStore.isSettingsModalOpen"
          @toggle="toggleRightSidebar" 
        >
          <component :is="currentLayout.right" />
        </RightPanel>
      </template>

      <template #bottom-panel="{ close }">
        <div v-if="!isBottomHidden" class="h-full w-full bg-background flex flex-col overflow-hidden">
          <KeepAlive>
            <component 
              :is="currentBottomComponent" 
              @close="close" 
            />
          </KeepAlive>
        </div>
      </template>

      <template #bottom-bar>
        <BottomBar 
          v-if="!isBottomHidden"
          @update:component="handleComponentUpdate"
        />
      </template>

      <template #overlays>
        <BottomOverlay v-if="currentLayout.overlay" />
      </template>
    </EditorLayout>

    <EditorSettingsModal 
      :is-open="workspaceStore.isSettingsModalOpen" 
      @close="workspaceStore.closeSettingsModal" 
    />

    <div
      v-if="showLandscapePrompt"
      data-testid="landscape-prompt-overlay"
      role="dialog"
      aria-modal="true"
      aria-label="Landscape Mode"
      class="fixed inset-0 z-[150] bg-black/70 flex items-center justify-center p-4"
    >
      <div class="w-full max-w-xs bg-background border border-border rounded-lg p-4 space-y-3">
        <h3 class="text-sm font-semibold text-foreground">Landscape Mode</h3>
        <p class="text-xs text-muted-foreground leading-relaxed">
          The editor works best in landscape orientation.
        </p>
        <p
          v-if="landscapeError"
          data-testid="landscape-prompt-error"
          class="text-xs text-destructive leading-relaxed"
        >
          {{ landscapeError }}
        </p>
        <div class="flex items-center justify-end gap-2 pt-1">
          <button
            type="button"
            data-testid="landscape-prompt-later-btn"
            class="h-8 px-3 rounded-md border border-border bg-background text-foreground text-xs font-medium hover:bg-muted cursor-pointer"
            @click="dismissLandscapePrompt"
          >
            Later
          </button>
          <button
            type="button"
            data-testid="landscape-prompt-switch-btn"
            class="h-8 px-3 rounded-md bg-primary text-primary-foreground text-xs font-medium hover:opacity-90 cursor-pointer"
            @click="enterLandscape"
          >
            Switch to landscape
          </button>
        </div>
      </div>
    </div>

    <div
      v-if="isInPagePreviewOpen"
      data-testid="inpage-preview-overlay"
      class="fixed inset-0 z-[120] bg-black flex flex-col"
    >
      <button
        type="button"
        data-testid="close-inpage-preview-btn"
        aria-label="Close Preview"
        class="fixed top-3 left-3 z-[130] w-9 h-9 rounded-lg border border-white/25 bg-black/70 text-white flex items-center justify-center text-lg leading-none cursor-pointer"
        style="top: calc(12px + env(safe-area-inset-top, 0px)); left: calc(12px + env(safe-area-inset-left, 0px));"
        @click="closeInPagePreview"
      >
        ×
      </button>
      <iframe
        v-if="inPagePreviewUrl"
        :src="inPagePreviewUrl"
        title="Game Preview"
        class="w-full h-full border-0 bg-black"
      ></iframe>
    </div>

    <transition
      enter-active-class="transition duration-300 ease-out"
      enter-from-class="opacity-0 scale-95"
      enter-to-class="opacity-100 scale-100"
      leave-active-class="transition duration-200 ease-in"
      leave-from-class="opacity-100 scale-100"
      leave-to-class="opacity-0 scale-95"
    >
      <div 
        v-if="isLoading" 
        class="absolute inset-0 z-[9999] flex items-center justify-center bg-black/75"
        data-testid="editor-loading-overlay"
      >
        <AppLoading />
      </div>
    </transition>
  </div>
</template>