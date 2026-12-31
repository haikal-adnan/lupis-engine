<template>
  <div 
    v-if="overlayConfig"
    data-testid="viewport-overlay-container"
    class="absolute left-0 right-0 pointer-events-none flex items-center justify-center z-50 px-2"
    :class="{ 'translate-y-10 opacity-0': !overlayConfig.showGrid && !overlayConfig.showGraphTools && !overlayConfig.showPlay && !showFloatingToolbar }"
  >
    <div class="flex items-center p-1 bg-background rounded-xl border border-border shadow-lg pointer-events-auto gap-1 max-w-full overflow-x-auto no-scrollbar">
      
      <template v-if="showFloatingToolbar">
        <div
          data-testid="mobile-floating-toolbar"
          class="flex items-center gap-0.5 shrink-0"
        >
          <button
            type="button"
            data-testid="mobile-tool-pan"
            aria-label="Pan"
            title="Pan"
            :class="mobileBtnClass(activeMobileTool === 'pan')"
            @click="setMobileTool('pan')"
          >
            <Hand class="w-4 h-4" />
          </button>

          <button
            v-if="!isDiagram"
            type="button"
            data-testid="mobile-tool-move"
            aria-label="Move"
            title="Move"
            :class="mobileBtnClass(activeMobileTool === 'move')"
            @click="setMobileTool('move')"
          >
            <Move class="w-4 h-4" />
          </button>

          <button
            v-if="!isDiagram"
            type="button"
            data-testid="mobile-tool-resize"
            aria-label="Resize"
            title="Resize"
            :class="mobileBtnClass(activeMobileTool === 'resize')"
            @click="setMobileTool('resize')"
          >
            <Scaling class="w-4 h-4" />
          </button>

          <button
            v-if="isDiagram"
            type="button"
            data-testid="mobile-tool-connect"
            aria-label="Connect Pins"
            title="Connect Pins"
            :class="mobileBtnClass(activeMobileTool === 'connect')"
            @click="setMobileTool(activeMobileTool === 'connect' ? 'pan' : 'connect')"
          >
            <Link2 class="w-4 h-4" />
          </button>

          <button
            v-if="isDiagram"
            type="button"
            data-testid="mobile-tool-marquee"
            aria-label="Marquee Select"
            title="Marquee Select"
            :class="mobileBtnClass(activeMobileTool === 'marquee')"
            @click="setMobileTool(activeMobileTool === 'marquee' ? 'pan' : 'marquee')"
          >
            <BoxSelect class="w-4 h-4" />
          </button>

          <button
            type="button"
            data-testid="mobile-tool-add"
            :aria-label="isDiagram ? 'Add Node' : 'Add Entity'"
            :title="isDiagram ? 'Add Node' : 'Add Entity'"
            :class="mobileBtnClass(false)"
            @click="handleMobileAdd"
          >
            <Plus class="w-4 h-4" />
          </button>

          <button
            type="button"
            data-testid="mobile-tool-delete"
            aria-label="Delete"
            title="Delete"
            :disabled="!canDelete"
            :class="[mobileBtnClass(false), !canDelete ? 'opacity-40 pointer-events-none' : 'text-destructive']"
            @click="handleMobileDelete"
          >
            <Trash2 class="w-4 h-4" />
          </button>

          <template v-if="isDiagram">
            <div class="h-4 w-[1px] bg-border mx-1 shrink-0"></div>
            <button
              type="button"
              data-testid="mobile-graph-snap-button"
              aria-label="Snap to Grid"
              :title="graphPrefs.snapToGrid ? 'Snap On' : 'Snap Off'"
              :class="mobileBtnClass(graphPrefs.snapToGrid)"
              @click="graphPrefs.snapToGrid = !graphPrefs.snapToGrid"
            >
              <Magnet class="w-4 h-4" />
            </button>
            <button
              type="button"
              data-testid="mobile-graph-wires-button"
              aria-label="Toggle Wires"
              :title="graphPrefs.hideWires ? 'Show Wires' : 'Hide Wires'"
              :class="mobileBtnClass(!graphPrefs.hideWires)"
              @click="graphPrefs.hideWires = !graphPrefs.hideWires"
            >
              <Spline class="w-4 h-4" />
            </button>
          </template>
        </div>

        <div class="h-4 w-[1px] bg-border mx-1 shrink-0"></div>
      </template>

      <div v-if="overlayConfig.showCoords && !showFloatingToolbar" data-testid="viewport-overlay-coords" class="flex items-center gap-3 px-3 mr-1">
        <span class="font-mono text-[10px] font-bold flex items-center gap-1 text-muted-foreground">
          <span class="text-emerald-500">X</span> {{ coords.x.toFixed(0) }}
        </span>
        <span class="font-mono text-[10px] font-bold flex items-center gap-1 text-muted-foreground">
          <span class="text-rose-500">Y</span> {{ coords.y.toFixed(0) }}
        </span>
      </div>

      <div v-if="overlayConfig.showCoords && !showFloatingToolbar" class="h-4 w-[1px] bg-border"></div>

      <IconButton 
        v-if="overlayConfig.showGrid && projectStore.project"
        data-testid="viewport-overlay-snap-button"
        @click="projectStore.toggleMagnet()"
        :active="projectStore.project.settings.grid.snap"
        :tooltip="projectStore.project.settings.grid.snap ? 'Snap On' : 'Snap Off'"
        class="w-8 h-8 shrink-0"
      >
        <Magnet class="w-4 h-4" />
      </IconButton>

      <IconButton 
        v-if="overlayConfig.showGrid && projectStore.project"
        data-testid="viewport-overlay-grid-button"
        @click="projectStore.toggleGrid()"
        :active="projectStore.project.settings.grid.visible"
        tooltip="Toggle Grid"
        class="w-8 h-8 shrink-0"
      >
        <Grid3X3 class="w-4 h-4" />
      </IconButton>

      <template v-if="overlayConfig.showGraphTools && !showFloatingToolbar">
        <IconButton
          data-testid="viewport-overlay-graph-snap-button"
          @click="graphPrefs.snapToGrid = !graphPrefs.snapToGrid"
          :active="graphPrefs.snapToGrid"
          :tooltip="graphPrefs.snapToGrid ? 'Snap On' : 'Snap Off'"
          class="w-8 h-8 shrink-0"
        >
          <Magnet class="w-4 h-4" />
        </IconButton>

        <IconButton
          data-testid="viewport-overlay-graph-wires-button"
          @click="graphPrefs.hideWires = !graphPrefs.hideWires"
          :active="!graphPrefs.hideWires"
          :tooltip="graphPrefs.hideWires ? 'Show Wires' : 'Hide Wires'"
          class="w-8 h-8 shrink-0"
        >
          <Spline class="w-4 h-4" />
        </IconButton>

        <IconButton
          data-testid="viewport-overlay-graph-overlap-button"
          @click="graphPrefs.preventOverlap = !graphPrefs.preventOverlap"
          :active="graphPrefs.preventOverlap"
          :tooltip="graphPrefs.preventOverlap ? 'Prevent Overlap On' : 'Prevent Overlap Off'"
          class="w-8 h-8 shrink-0"
        >
          <CopyX class="w-4 h-4" />
        </IconButton>
      </template>

      <div v-if="overlayConfig.showPlay && (overlayConfig.showGrid || (overlayConfig.showGraphTools && !showFloatingToolbar))" class="h-4 w-[1px] bg-border mx-1 shrink-0"></div>
      <BaseButton 
        v-if="overlayConfig.showPlay"
        @click="openOrUpdatePreview"
        :active="isPreviewing" 
        data-testid="viewport-overlay-play-button"
        class="h-8 rounded-full px-4 gap-2 text-xs font-bold shrink-0"
      >
        <RefreshCw v-if="isPreviewing" class="w-3.5 h-3.5" />
        <Play v-else class="w-3.5 h-3.5 fill-current" />
        <span>{{ isPreviewing ? 'Update' : 'Play' }}</span>
      </BaseButton>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted, onBeforeUnmount, computed } from 'vue';
import {
  Magnet, Grid3X3, Play, RefreshCw, Spline, CopyX,
  Hand, Move, Scaling, Link2, BoxSelect, Plus, Trash2
} from 'lucide-vue-next';
import { bus } from "@core/Util/EventBus.js";

import { 
  usePreview,
  useTab,
  useMobileEditor,
} from '@composables/composables.js';

import { useWorkspaceStore } from '@workspaces/workspaces.js';
import { useProjectStore } from '@projects/projects.js';
import { useSceneStore } from '@scenes/scenes.js';
import { useScriptStore } from '@scripts/scripts.js';
import { useGraphPreferences } from '@nodes/graph/composables/useGraphPreferences.js';

import { IconButton, BaseButton } from '@components/components.js';

const { isPreviewing, openOrUpdatePreview } = usePreview();
const { currentLayout } = useTab();
const { showFloatingToolbar, activeMobileTool, setMobileTool } = useMobileEditor();
const workspaceStore = useWorkspaceStore();
const projectStore = useProjectStore();
const sceneStore = useSceneStore();
const scriptStore = useScriptStore();
const { graphPrefs } = useGraphPreferences();

const overlayConfig = computed(() => currentLayout.value.overlay || null);
const isDiagram = computed(() => workspaceStore.activeTab?.type === 'diagram');
const coords = ref({ x: 0, y: 0 });

const canDelete = computed(() => {
  if (isDiagram.value) {
    const nodeCount = Array.isArray(scriptStore.selectedNodeIds)
      ? scriptStore.selectedNodeIds.length
      : (scriptStore.selectedNodeId ? 1 : 0);
    return nodeCount > 0 || Boolean(scriptStore.selectedEdgeId);
  }
  return Array.isArray(sceneStore.selectedEntityIds) && sceneStore.selectedEntityIds.length > 0;
});

const mobileBtnClass = (active) => [
  'w-8 h-8 rounded-lg flex items-center justify-center shrink-0 transition-colors cursor-pointer',
  active
    ? 'bg-primary text-primary-foreground'
    : 'text-foreground hover:bg-accent'
];

const emitAction = (eventName) => {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(eventName));
  }
};

const handleMobileAdd = () => {
  emitAction(isDiagram.value ? 'lupis:graph-add-node' : 'lupis:mobile-add-entity');
};

const handleMobileDelete = () => {
  if (!canDelete.value) return;
  emitAction(isDiagram.value ? 'lupis:graph-delete' : 'lupis:mobile-delete-entity');
};

function updateCoords(pos) {
  if (overlayConfig.value?.showCoords) {
    coords.value = pos;
  }
}

onMounted(() => {
  bus.on("pointer:coords", updateCoords);
});

onBeforeUnmount(() => {
  bus.off("pointer:coords", updateCoords);
});
</script>