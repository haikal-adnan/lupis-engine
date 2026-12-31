<template>
  <div class="h-10 w-full flex items-center justify-between bg-background border-t border-border select-none relative z-50">
    
    <div class="flex items-end h-full overflow-x-auto no-scrollbar">
      <button 
        v-for="tab in visibleTabs" 
        :key="tab.id"
        :data-testid="`bottom-tab-${tab.id}`"
        @click="handleTabClick(tab)"
        class="group relative flex items-center gap-2 px-4 h-full min-w-fit shrink-0 whitespace-nowrap text-xs font-medium border-x border-t transition-colors duration-75 outline-none focus:outline-none"
        :class="[
          active(tab.id) && workspaceStore.isBottomBarOpen
            ? 'bg-background border-border border-t-transparent text-primary z-20' 
            : 'bg-transparent border-transparent text-muted-foreground hover:text-foreground hover:bg-secondary/30'
        ]"
      >
        <div 
          v-if="active(tab.id) && workspaceStore.isBottomBarOpen" 
          class="absolute -top-px left-0 right-0 h-[1px] bg-background"
        ></div>

        <component 
          :is="tab.icon" 
          class="w-3.5 h-3.5 transition-colors"
          :class="active(tab.id) && workspaceStore.isBottomBarOpen ? 'text-primary' : 'text-muted-foreground group-hover:text-foreground'" 
        />
        {{ tab.label }}
      </button>
    </div>

  </div>
</template>

<script setup>
import { markRaw, watch, computed } from 'vue'
import { FolderOpen, Terminal, Library, ScrollText, Film, Component } from 'lucide-vue-next'
import { useWorkspaceStore } from '@workspaces/workspaces.js';
import { useFolderStore } from '@folders/folders.js';

import { AssetPanel } from '@assets/assets.js'
import { ConsolePanel } from '@consoles/consoles.js'
import { PrefabPanel } from '@prefabs/prefabs.js'
import { ScriptPanel } from '@scripts/scripts.js'
import { AnimatorTimeline } from '@animators/animators.js'
import { NodeBlueprintPanel } from '@nodes/nodes.js'

const emit = defineEmits(['update:component'])
const workspaceStore = useWorkspaceStore()
const folderStore = useFolderStore()

const allTabDefinitions = {
  assets: { id: 'assets', label: 'Assets', icon: FolderOpen, component: markRaw(AssetPanel) },
  scripts: { id: 'scripts', label: 'Scripts', icon: ScrollText, component: markRaw(ScriptPanel) },
  console: { id: 'console', label: 'Console', icon: Terminal, component: markRaw(ConsolePanel) },
  prefabs: { id: 'prefabs', label: 'Prefabs', icon: Library, component: markRaw(PrefabPanel) },
  timeline: { id: 'timeline', label: 'Timeline', icon: Film, component: markRaw(AnimatorTimeline) },
  nodes: { id: 'nodes', label: 'Nodes', icon: Component, component: markRaw(NodeBlueprintPanel) }
}

const visibleTabs = computed(() => {
  if (workspaceStore.activeTab?.type === 'animator') {
    return [
      allTabDefinitions.timeline,
      allTabDefinitions.assets
    ]
  }

  if (workspaceStore.activeTab?.type === 'diagram') {
    return [
      allTabDefinitions.nodes,
      allTabDefinitions.console
    ]
  }

  return [
    allTabDefinitions.assets,
    allTabDefinitions.scripts,
    allTabDefinitions.console,
    allTabDefinitions.prefabs
  ]
})

const active = (id) => workspaceStore.activeBottomTabId === id

const handleTabClick = (tab) => {
  if (active(tab.id) && workspaceStore.isBottomBarOpen) {
    workspaceStore.toggleBottomBar()
    return
  }
  workspaceStore.setActiveBottomTab(tab.id)
}

watch(
  () => workspaceStore.activeBottomTabId,
  (newId, oldId) => {
    const foundTab = allTabDefinitions[newId]
    if (foundTab) {
      emit('update:component', foundTab.component)
    }
    if (newId && oldId && newId !== oldId) {
      folderStore.switchSection(newId, oldId)
    } else if (newId && !oldId) {
      folderStore.switchSection(newId)
    }
  },
  { immediate: true }
)
</script>