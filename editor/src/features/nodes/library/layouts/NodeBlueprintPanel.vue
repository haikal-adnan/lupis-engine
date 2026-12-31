<template>
  <div
    class="h-full w-full flex flex-col bg-background text-foreground select-none overflow-hidden"
    data-testid="node-library-panel"
  >
    <div class="shrink-0 h-10 px-3 border-b border-border flex items-center gap-2">
      <div class="relative flex-1 max-w-sm">
        <Search class="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground pointer-events-none" />
        <input
          type="text"
          data-testid="node-library-panel-search-input"
          v-model="searchQuery"
          placeholder="Search nodes..."
          class="w-full h-7 pl-8 pr-7 text-xs bg-background border border-input rounded-md focus:outline-none focus:ring-1 focus:ring-primary focus:border-primary text-foreground"
        />
        <button
          v-if="searchQuery"
          type="button"
          data-testid="node-library-panel-search-clear-button"
          aria-label="Clear search"
          class="absolute right-1.5 top-1/2 -translate-y-1/2 p-0.5 text-muted-foreground hover:text-foreground rounded cursor-pointer"
          @click="searchQuery = ''"
        >
          <X class="w-3 h-3" />
        </button>
      </div>

      <button
        type="button"
        data-testid="node-library-panel-add-custom-btn"
        class="shrink-0 h-7 px-2.5 text-xs font-medium rounded-md border border-border text-foreground hover:border-primary hover:text-primary cursor-pointer"
        @click="handleAddCustomNodeToCanvas"
      >
        Custom Script
      </button>
    </div>

    <div
      class="flex-1 min-h-0 flex overflow-hidden"
      :class="isMobileLayout ? 'flex-col' : 'flex-row'"
    >
      <nav
        data-testid="node-library-panel-categories"
        :class="isMobileLayout
          ? 'shrink-0 flex flex-row items-center gap-1 overflow-x-auto no-scrollbar border-b border-border p-2'
          : 'w-44 shrink-0 border-r border-border overflow-y-auto custom-scroll p-2 space-y-0.5'"
        aria-label="Node categories"
      >
        <button
          type="button"
          data-testid="node-library-panel-category-recent"
          class="flex items-center justify-between gap-1.5 px-2.5 py-1.5 rounded-md text-xs text-left cursor-pointer shrink-0 whitespace-nowrap"
          :class="[
            isMobileLayout ? '' : 'w-full',
            !searchQuery && activeCategory === RECENT_KEY
              ? 'bg-primary/10 text-primary font-medium'
              : 'text-muted-foreground hover:bg-muted hover:text-foreground'
          ]"
          @click="selectCategory(RECENT_KEY)"
        >
          <span class="truncate">Recent</span>
          <span class="text-[10px] opacity-70">{{ recentNodes.length }}</span>
        </button>

        <button
          type="button"
          data-testid="node-library-panel-category-all"
          class="flex items-center justify-between gap-1.5 px-2.5 py-1.5 rounded-md text-xs text-left cursor-pointer shrink-0 whitespace-nowrap"
          :class="[
            isMobileLayout ? '' : 'w-full',
            !searchQuery && activeCategory === ALL_KEY
              ? 'bg-primary/10 text-primary font-medium'
              : 'text-muted-foreground hover:bg-muted hover:text-foreground'
          ]"
          @click="selectCategory(ALL_KEY)"
        >
          <span class="truncate">All</span>
          <span class="text-[10px] opacity-70">{{ allItems.length }}</span>
        </button>

        <div :class="isMobileLayout ? 'w-px h-5 bg-border mx-1 shrink-0' : 'h-px bg-border my-1.5'"></div>

        <button
          v-for="group in libraryGroups"
          :key="group.label"
          type="button"
          data-testid="node-library-panel-category-btn"
          :data-category-label="group.label"
          class="flex items-center justify-between gap-1.5 px-2.5 py-1.5 rounded-md text-xs text-left cursor-pointer shrink-0 whitespace-nowrap"
          :class="[
            isMobileLayout ? '' : 'w-full',
            !searchQuery && activeCategory === group.label
              ? 'bg-primary/10 text-primary font-medium'
              : 'text-muted-foreground hover:bg-muted hover:text-foreground'
          ]"
          @click="selectCategory(group.label)"
        >
          <span class="truncate">{{ group.label }}</span>
          <span class="text-[10px] opacity-70 shrink-0">{{ group.items?.length || 0 }}</span>
        </button>
      </nav>

      <div class="flex-1 min-w-0 overflow-y-auto custom-scroll p-3">
        <div
          v-if="displayedItems.length > 0"
          data-testid="node-library-panel-items"
          class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-1.5"
        >
          <NodeListItem
            v-for="item in displayedItems"
            :key="`${item.type}-${item.label}`"
            :item="item"
            :draggable="!isTouchDevice"
            @dragstart="onDragNode($event, item)"
            @add="handleAddNodeToCanvas(item)"
          />
        </div>
        <div
          v-else
          data-testid="node-library-panel-empty"
          class="py-10 text-center text-xs text-muted-foreground"
        >
          <span v-if="searchQuery">No nodes found.</span>
          <span v-else-if="activeCategory === RECENT_KEY">No recent nodes.</span>
          <span v-else>No nodes in this category.</span>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue';
import { Search, X } from 'lucide-vue-next';
import {
  useNodeBlueprint,
  useNodePreferences,
  useGraphEditor,
  NodeListItem,
  createCustomNodeInstance
} from '@nodes/nodes.js';
import { useScriptHistory } from '@historys/historys.js';
import { usePopAlert, useMobileEditor } from '@composables/composables.js';

const RECENT_KEY = '__recent__';
const ALL_KEY = '__all__';

const { addNodeAtSpawn, getCenterPos, store } = useGraphEditor();
const { libraryGroups, searchQuery, filteredGroups, onDragNode } = useNodeBlueprint();
const { recentNodes } = useNodePreferences();
const scriptHistory = useScriptHistory();
const { showPop } = usePopAlert();
const { isPhoneDevice, isMobileLayout, showFloatingToolbar } = useMobileEditor();
const isTouchDevice = computed(() => Boolean(isPhoneDevice.value || showFloatingToolbar.value));

const activeCategory = ref(ALL_KEY);

const allItems = computed(() =>
  libraryGroups.value.flatMap(g => g.items || [])
);

const displayedItems = computed(() => {
  if (searchQuery.value) {
    return filteredGroups.value.flatMap(g => g.items || []);
  }
  if (activeCategory.value === RECENT_KEY) {
    return recentNodes.value || [];
  }
  if (activeCategory.value === ALL_KEY) {
    return allItems.value;
  }
  const group = libraryGroups.value.find(g => g.label === activeCategory.value);
  return group?.items || [];
});

const selectCategory = (key) => {
  searchQuery.value = '';
  activeCategory.value = key;
};

const handleAddNodeToCanvas = (template) => {
  addNodeAtSpawn(template);
};

const handleAddCustomNodeToCanvas = () => {
  const centerPos = getCenterPos();
  const newNode = createCustomNodeInstance({
    x: Math.round((centerPos.x - 100) / 20) * 20,
    y: Math.round((centerPos.y - 50) / 20) * 20
  });

  store.addNodeToActive(newNode);
  scriptHistory.recordAddNode(newNode);
  store.setSelectedNode(newNode.id);
  showPop({
    title: 'Custom Node Added',
    message: 'A new custom node template has been added to the graph canvas.',
    type: 'success'
  });
};
</script>

<style scoped>
.custom-scroll { scrollbar-width: thin; scrollbar-color: rgba(156, 163, 175, 0.35) transparent; }
.custom-scroll::-webkit-scrollbar { width: 5px; height: 5px; }
.custom-scroll::-webkit-scrollbar-thumb { background-color: rgba(156, 163, 175, 0.35); border-radius: 9999px; }
</style>
