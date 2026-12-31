<template>
  <PropertySection 
    title="Node Library" 
    :showMenu="false"
    :defaultOpen="true"
    test-id="node-library-section"
  >
    <div class="flex flex-col gap-3 py-1">
      
      <BaseButton 
        data-testid="node-library-open-modal-btn"
        @click="openNodesPanel"
        variant="outline"
        class="w-full justify-center gap-2 border-dashed border-2 hover:border-primary/50 hover:bg-primary/5 text-foreground hover:text-primary transition-colors"
      >
        <Component class="w-4 h-4" />
        Open Node Library
      </BaseButton>

      <div class="relative mt-1">
        <Search class="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground pointer-events-none" />
        <input 
          type="text" 
          data-testid="node-library-sidebar-search-input"
          v-model="sidebarSearchQuery"
          placeholder="Search nodes or categories..." 
          class="w-full h-8 pl-8 pr-7 text-xs bg-background border border-input rounded-md focus:outline-none focus:ring-1 focus:ring-primary focus:border-primary transition-colors text-foreground"
        />
        <button 
          v-if="sidebarSearchQuery"
          data-testid="node-library-sidebar-search-clear-button"
          @click="sidebarSearchQuery = ''"
          class="absolute right-1.5 top-1/2 -translate-y-1/2 p-1 hover:bg-muted rounded text-muted-foreground transition-colors"
        >
          <X class="w-3 h-3" />
        </button>
      </div>

      <div v-if="!sidebarSearchQuery" class="flex flex-col gap-4 mt-1">
        
        <div>
          <div class="flex items-center gap-2 text-[10px] font-bold text-muted-foreground uppercase tracking-wider mb-2">
            <Clock class="w-3.5 h-3.5" /> Recent
          </div>
          <div v-if="recentNodes.length > 0" class="space-y-1">
            <div 
              v-for="node in recentNodes" :key="'rec-'+node.type"
              data-testid="node-library-sidebar-recent-item"
              :data-node-type="node.type"
              :draggable="!isTouchDevice"
              @dragstart="onDragNode($event, node)"
              @click="isTouchDevice && handleAddNodeToCanvas(node)"
              @dblclick="!isTouchDevice && handleAddNodeToCanvas(node)"
              class="
                group relative flex items-center gap-2 p-2 rounded border outline-none
                transition-colors select-none cursor-grab active:cursor-grabbing
                bg-card border-border text-muted-foreground text-xs
                hover:border-blue-500 hover:text-foreground
              "
              title="Double-click or tap + to add, Drag to drop on canvas"
            >
              <div class="w-2 h-2 rounded-full shadow-sm border border-black/10 shrink-0" :style="{ backgroundColor: node.defaultData?.settings?.headerColor || '#ccc' }"></div>
              <span class="truncate flex-1 font-medium group-hover:text-blue-600 dark:group-hover:text-blue-400">{{ node.label }}</span>
              <button
                type="button"
                aria-label="Add node"
                data-testid="node-library-sidebar-recent-add-btn"
                class="w-6 h-6 rounded flex items-center justify-center shrink-0 text-muted-foreground hover:text-foreground hover:bg-muted cursor-pointer"
                @click.stop="handleAddNodeToCanvas(node)"
              >
                <Plus class="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
          <div v-else class="text-xs text-muted-foreground/60 italic px-2 py-1">
            No recent nodes
          </div>

          <!-- Align Bottom Recent: Add Custom Node Button -->
          <button
            type="button"
            @click="handleAddCustomNodeToCanvas"
            class="w-full mt-2.5 flex items-center justify-center gap-1.5 py-1.5 px-2 text-xs font-medium rounded border border-dashed border-primary text-primary-400 hover:text-primary-300 transition-colors cursor-pointer group"
            data-testid="node-library-add-custom-node-btn"
            title="Add Custom Node directly to Graph"
          >
            <span>Custom Script</span>
          </button>
        </div>

      </div>

      <div v-else class="mt-1 flex flex-col">
        <div class="flex items-center gap-2 text-[10px] font-bold text-muted-foreground uppercase tracking-wider mb-2">
          Search Results
        </div>
        
        <div data-testid="node-library-sidebar-search-results" class="space-y-1 max-h-[300px] overflow-y-auto custom-scroll pr-1">
          <div 
            v-for="node in sidebarSearchResults" 
            :key="'search-' + node.groupLabel + '-' + node.type"
            data-testid="node-library-sidebar-search-item"
            :data-node-type="node.type"
            :draggable="!isTouchDevice"
            @dragstart="onDragNode($event, node)"
            @click="isTouchDevice && handleAddNodeToCanvas(node)"
            @dblclick="!isTouchDevice && handleAddNodeToCanvas(node)"
            class="
              group relative flex items-center justify-between gap-2 p-2 rounded border outline-none
              transition-colors select-none cursor-grab active:cursor-grabbing
              bg-card border-border text-muted-foreground text-xs
              hover:border-blue-500 hover:text-foreground
            "
            title="Double-click or tap + to add, Drag to drop on canvas"
          >
            <div class="flex flex-col gap-0.5 min-w-0 flex-1">
              <div class="flex items-center gap-2">
                <div class="w-2 h-2 rounded-full shadow-sm border border-black/10 shrink-0" :style="{ backgroundColor: node.defaultData?.settings?.headerColor || '#ccc' }"></div>
                <span class="truncate flex-1 font-medium group-hover:text-blue-600 dark:group-hover:text-blue-400">{{ node.label }}</span>
              </div>
              <span class="text-[9px] ml-4 truncate opacity-70 group-hover:opacity-100">{{ node.groupLabel }}</span>
            </div>
            <button
              type="button"
              aria-label="Add node"
              data-testid="node-library-sidebar-search-add-btn"
              class="w-6 h-6 rounded flex items-center justify-center shrink-0 text-muted-foreground hover:text-foreground hover:bg-muted cursor-pointer"
              @click.stop="handleAddNodeToCanvas(node)"
            >
              <Plus class="w-3.5 h-3.5" />
            </button>
          </div>

          <div v-if="sidebarSearchResults.length === 0" data-testid="node-library-sidebar-no-results" class="text-xs text-muted-foreground/60 italic text-center py-6 border border-dashed border-border/50 rounded-lg">
            No results for "{{ sidebarSearchQuery }}"
          </div>
        </div>
      </div>

      <div class="h-16 shrink-0 pointer-events-none"></div>

    </div>
  </PropertySection>
</template>

<script setup>
import { ref, computed, unref } from 'vue';
import { Component, Clock, X, Search, Plus } from 'lucide-vue-next';

import { BaseButton, PropertySection } from '@components/components.js';
import { useNodeBlueprint, useNodePreferences, useGraphEditor, createCustomNodeInstance } from '@nodes/nodes.js';
import { useScriptHistory } from '@historys/historys.js';
import { usePopAlert, useMobileEditor } from '@composables/composables.js';
import { useWorkspaceStore } from '@workspaces/workspaces.js';
import { GenerateUUID } from '@utils/utils.js';

const workspaceStore = useWorkspaceStore();
const sidebarSearchQuery = ref('');

const openNodesPanel = () => {
  workspaceStore.setActiveBottomTab('nodes');
};

const { nodeGroups, onDragNode } = useNodeBlueprint();
const { recentNodes, addToRecent } = useNodePreferences();
const { getCenterPos, store } = useGraphEditor();
const scriptHistory = useScriptHistory();
const { showPop } = usePopAlert();
const { isPhoneDevice } = useMobileEditor();
const isTouchDevice = computed(() => Boolean(isPhoneDevice.value));

const sidebarSearchResults = computed(() => {
  if (!sidebarSearchQuery.value) return [];
  
  const query = sidebarSearchQuery.value.toLowerCase();
  const results = [];
  const groups = unref(nodeGroups) || [];

  groups.forEach(group => {
    const isGroupMatch = group.label?.toLowerCase().includes(query);

    group.items?.forEach(item => {
      const isItemMatch = item.label?.toLowerCase().includes(query);

      if (isGroupMatch || isItemMatch) {
        results.push({
          ...item,
          groupLabel: group.label
        });
      }
    });
  });

  return results;
});

const handleAddNodeToCanvas = (template) => {
  const centerPos = getCenterPos();
  const defaultData = template.defaultData || {};
  const newNodePayload = {
    id: GenerateUUID(),
    type: template.type,
    dynamicData: template.dynamicData ? (typeof structuredClone === 'function' ? structuredClone(template.dynamicData) : JSON.parse(JSON.stringify(template.dynamicData))) : null,
    name: template.label,
    position: { x: centerPos.x - 100, y: centerPos.y - 50 },
    ...defaultData,
    settings: {
      ...defaultData.settings,
      description: defaultData.settings?.description ?? template.description ?? ''
    }
  };

  store.addNodeToActive(newNodePayload);
  addToRecent(template.type);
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
.custom-scroll { scrollbar-width: thin; scrollbar-color: rgba(156, 163, 175, 0.3) transparent; }
.custom-scroll::-webkit-scrollbar { width: 4px; height: 4px; }
.custom-scroll::-webkit-scrollbar-track { background: transparent; margin-block: 2px; }
.custom-scroll::-webkit-scrollbar-thumb { background-color: rgba(156, 163, 175, 0.3); border-radius: 9999px; }
.custom-scroll::-webkit-scrollbar-thumb:hover { background-color: rgba(156, 163, 175, 0.6); }
</style>