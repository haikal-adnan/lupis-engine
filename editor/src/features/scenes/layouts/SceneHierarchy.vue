<template>
  <div 
    class="flex flex-col h-full bg-background select-none" 
    @click="closeMenu"
    data-testid="hierarchy-container"
    :data-selected-count="sceneStore.selectedEntityIds.length"
  >
    <HierarchyToolbar 
      v-model="searchQuery" 
      :is-refreshing="isRefreshing"
      @add-layer="handlers.addLayer"
      @refresh="handlers.refresh"
    />

    <div
      class="flex-1 min-h-0 relative w-full"
      data-section="tree-viewport"
      data-testid="hierarchy-tree-viewport"
    >
      <ScrollArea orientation="both">
        <div class="px-1 pt-2 pb-32 min-w-max w-full"> 
          <!-- data-testid intentionally NOT attached here: would override SceneTree root testid -->
          <SceneTree 
            :data="filteredData" 
            :selected-ids="sceneStore.selectedEntityIds"
            :tilemap-only="isTilemapMode"
            @select="handleSelect"
            @contextmenu="handleContextMenu"
            @drop="handleDrop"
          />
        </div>
      </ScrollArea>
    </div>

    <BaseContextMenu 
      v-if="contextMenu.visible"
      :position="{ x: contextMenu.x, y: contextMenu.y }"
      :items="contextMenu.items"
      @close="closeMenu"
    />
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onBeforeUnmount } from 'vue'
import { usePrompt, useClipboard, useMobileEditor } from '@composables/composables.js'
import { useWorkspaceStore } from '@workspaces/workspaces.js'
import { bus } from '@core/Util/EventBus.js'

import { 
  BaseContextMenu,
  ScrollArea
} from "@components/components.js";

import { 
  useHierarchyLogic,
  useHierarchyFilter,
  useHierarchyMenu,
  HierarchyToolbar,
  SceneTree,
  useSceneStore,
  useEntityActions,
  useLayerActions
} from '@scenes/scenes.js'

import { engineBridge } from "@engines/engines.js";
import { usePrefabActions } from '@prefabs/prefabs.js';

const workspaceStore = useWorkspaceStore()
const sceneStore = useSceneStore()
const entityActions = useEntityActions()
const layerActions = useLayerActions()
const isTilemapMode = computed(() => workspaceStore.activeTab?.type === 'tilemap')
const { prompt } = usePrompt() 
const { treeData, moveEntity } = useHierarchyLogic()
const { searchQuery, filteredData } = useHierarchyFilter(treeData)
const { copy, cut, paste, duplicate, remove } = useClipboard()
const { showFloatingToolbar, autoContextMenu } = useMobileEditor()

const { createPrefab, linkPrefabToEntities } = usePrefabActions()

const isRefreshing = ref(false)

const handlers = {
  addLayer: async () => {
    const name = await prompt({ title: 'New Layer', message: 'Enter layer name:', defaultValue: 'New Layer', confirmText: 'Create' })
    if (name) layerActions.addLayer(name)
  },
  renameLayer: async (layerId) => {
    const layer = sceneStore.activeLayers.find(l => l.id === layerId)
    if (!layer) return
    const newName = await prompt({ title: 'Rename Layer', defaultValue: layer.scriptId, confirmText: 'Rename' })
    if (newName?.trim()) layerActions.updateLayerScriptId(layerId, newName)
  },
  changeZIndex: async (layerId) => {
    const layer = sceneStore.activeLayers.find(l => l.id === layerId)
    if (!layer) return
    const newZ = await prompt({ 
      title: 'Change Z-Index', 
      message: `Current Z-Index: ${layer.zIndex}`,
      defaultValue: layer.zIndex.toString(), 
      confirmText: 'Update',
    })
    if (newZ !== null && newZ !== undefined) {
       layerActions.updateLayerZIndex(layerId, newZ)
    }
  },
  createEntity: (...args) => {
    const newEntity = entityActions.createEntity(...args)
    if (isTilemapMode.value && newEntity?.components?.Tilemap && !newEntity.prefabId) {
      workspaceStore.replaceActiveTab({
        id: newEntity.id,
        name: newEntity.scriptId || 'Tilemap',
        type: 'tilemap',
        fixed: false
      })
    }
    return newEntity
  },
  renameEntity: async (entityId) => {
    const entity = sceneStore.getEntityById(entityId)
    if (!entity) return
    const title = 'Rename Entity'
    const newName = await prompt({ title, defaultValue: entity.scriptId, confirmText: 'Rename' })
    if (newName?.trim()) entityActions.updateEntityScriptId(entityId, newName)
  },
  
  useAsPrefab: async (entityId) => {
    const entity = sceneStore.getEntityById(entityId)
    if (!entity) return
    
    const prefabName = await prompt({ 
      title: 'Create Prefab', 
      message: 'Enter name for the new prefab:', 
      defaultValue: `${entity.scriptId}_Prefab`, 
      confirmText: 'Create' 
    })

    if (prefabName?.trim()) {
      const newPrefab = await createPrefab(
        prefabName.trim(), 
        null, 
        entity.type || 'world', 
        entity
      )
      
      if (newPrefab) {
        await linkPrefabToEntities(newPrefab.id, [entityId])
      }
    }
  },

  refresh: () => { isRefreshing.value = true; setTimeout(() => (isRefreshing.value = false), 300) }
}

const { contextMenu, openMenu, closeMenu } = useHierarchyMenu(handlers)

const handleSelect = (payload) => {
  const nodeId = typeof payload === 'object' && payload.id ? payload.id : payload;
  const event = typeof payload === 'object' ? payload.event : null;

  if (isTilemapMode.value) {
    const isLayer = sceneStore.activeLayers.some(l => l.id === nodeId);
    if (isLayer) {
      sceneStore.selectedEntityIds = [nodeId];
      engineBridge.clearSelection();
      engineBridge.selectEntity([nodeId]);
      if (showFloatingToolbar.value && autoContextMenu.value && event) {
        const layerNode = sceneStore.activeLayers.find(l => l.id === nodeId);
        if (layerNode) {
          setTimeout(() => openMenu(event, { ...layerNode, type: 'layer' }), 0);
        }
      }
      return;
    }

    const entity = sceneStore.getEntityById(nodeId);
    if (!entity || !entity.components?.Tilemap || entity.prefabId) return;

    workspaceStore.replaceActiveTab({
      id: entity.id,
      name: entity.scriptId || 'Tilemap',
      type: 'tilemap',
      fixed: false
    });
    sceneStore.selectedEntityIds = [entity.id];
    engineBridge.selectEntity([entity.id]);
    return;
  }
  
  const isLayer = sceneStore.activeLayers.some(l => l.id === nodeId);

  if (isLayer) {
    sceneStore.selectedEntityIds = [nodeId]; 
    
    engineBridge.clearSelection(); 
    engineBridge.selectEntity([nodeId]);
    if (showFloatingToolbar.value && autoContextMenu.value && event) {
      const layerNode = sceneStore.activeLayers.find(l => l.id === nodeId);
      if (layerNode) {
        setTimeout(() => openMenu(event, { ...layerNode, type: 'layer' }), 0);
      }
    }
    return;
  }

  const allEntities = sceneStore.activeEntities || []; 
  const descendantIds = getAllDescendantIds(nodeId, allEntities);
  const targetIds = [nodeId, ...descendantIds];
  
  let newSelection = [];
  if (event && (event.ctrlKey || event.metaKey)) {
    const currentSelection = [...sceneStore.selectedEntityIds];
    const isAlreadySelected = currentSelection.includes(nodeId);
    if (isAlreadySelected) {
      newSelection = currentSelection.filter(id => !targetIds.includes(id));
    } else {
      newSelection = [...new Set([...currentSelection, ...targetIds])];
    }
  } else {
    newSelection = targetIds;
  }

  sceneStore.selectedEntityIds = newSelection;
  engineBridge.selectEntity(newSelection);

  if (showFloatingToolbar.value && autoContextMenu.value && event && !event.ctrlKey && !event.metaKey) {
    const entityNode = sceneStore.getEntityById(nodeId);
    if (entityNode) {
      setTimeout(() => openMenu(event, entityNode), 0);
    }
  }
}

const onExternalSelect = (entities) => {
  if (!entities || entities.length === 0) {
    sceneStore.selectedEntityIds = []
    return
  }
  const ids = entities.map(e => e.id)
  const isSame = ids.length === sceneStore.selectedEntityIds.length &&
                 ids.every(id => sceneStore.selectedEntityIds.includes(id))
  if (!isSame) {
    sceneStore.selectedEntityIds = ids
  }
}

const onExternalDeselect = () => {
  if (isTilemapMode.value) return;
  if (sceneStore.selectedEntityIds.length === 0) return;
  const currentId = sceneStore.selectedEntityIds[0];
  const entity = sceneStore.getEntityById(currentId);
  if (entity) {
    const isInactive = (entity.active === false) || (entity.visible === false);
    if (isInactive) return; 
  }
  sceneStore.selectedEntityIds = [];
}

const getAllDescendantIds = (parentId, allEntities) => {
    let ids = [];
    const children = allEntities.filter(e => e.parentId === parentId);
    for (const child of children) {
        ids.push(child.id);
        ids = [...ids, ...getAllDescendantIds(child.id, allEntities)];
    }
    return ids;
};

const handleKeyDown = (e) => {
  if (isTilemapMode.value) return;
  if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
  if (e.ctrlKey || e.metaKey) {
    switch(e.key.toLowerCase()) {
      case 'c': copy(); break;
      case 'x': cut(); break;
      case 'v': paste(); break;
      case 'd': 
        e.preventDefault();
        duplicate();
        break;
    }
  } else if (e.key === 'Delete') {
      remove();
  }
}

onMounted(() => {
  bus.on('entity:selected', onExternalSelect)
  bus.on('entity:deselected', onExternalDeselect)
  bus.on('entity:created', handlers.refresh)
  window.addEventListener('keydown', handleKeyDown)
})

onBeforeUnmount(() => {
  bus.off('entity:selected', onExternalSelect)
  bus.off('entity:deselected', onExternalDeselect)
  bus.off('entity:created', handlers.refresh)
  window.removeEventListener('keydown', handleKeyDown)
})

const handleContextMenu = ({ event, node }) => {
  if (isTilemapMode.value) {
    if (!node) return;
    const isLayer = node.type === 'layer';
    const isTilemap = !isLayer && !node.prefabId && Boolean(node.hasTilemap);
    if (!isLayer && !isTilemap) return;

    if ((isTilemap && String(workspaceStore.activeTab?.id) !== String(node.id)) || !sceneStore.selectedEntityIds.includes(node.id)) {
      handleSelect(node.id);
    }
    openMenu(event, node);
    return;
  }
  if (node && !sceneStore.selectedEntityIds.includes(node.id)) {
    handleSelect(node.id)
  }
  openMenu(event, node)
}

const handleDrop = ({ draggedId, targetNode, position }) => {
  if (isTilemapMode.value) {
    const isLayer = sceneStore.activeLayers.some(l => l.id === draggedId);
    const entity = isLayer ? null : sceneStore.getEntityById(draggedId);
    const isTilemap = Boolean(entity && entity.components?.Tilemap && !entity.prefabId);
    if (!isLayer && !isTilemap) return;
  }
  moveEntity(draggedId, targetNode, position)
}
</script>
