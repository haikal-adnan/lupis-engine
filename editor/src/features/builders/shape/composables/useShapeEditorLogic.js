import { computed, ref, watch } from 'vue';
import { useSceneStore, useEntityActions } from '@scenes/scenes.js';
import { useWorkspaceStore } from '@workspaces/workspaces.js';
import { useSceneHistory } from '@historys/historys.js';

const valuesEqual = (a, b) => {
  if (a === b) return true;
  if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object') return false;
  return JSON.stringify(a) === JSON.stringify(b);
};

export function useShapeEditorLogic() {
  const sceneStore = useSceneStore();
  const { updateComponentProp } = useEntityActions();
  const workspaceStore = useWorkspaceStore();
  const { recordComponentChange } = useSceneHistory();
  const trigger = ref(0);

  const findEntity = (id) => {
    if (!id || !sceneStore.activeScene) return null;
    if (typeof sceneStore.getEntityById === 'function') {
      const ent = sceneStore.getEntityById(id);
      if (ent) return ent;
    }
    return sceneStore.activeScene.entities?.find(e => String(e.id) === String(id)) || null;
  };

  const selectedEntity = computed(() => {
    trigger.value;
    if (!sceneStore.activeScene) return null;

    const activeTab = workspaceStore.activeTab;
    if (activeTab && activeTab.type === 'shape_editor' && activeTab.id) {
      const entByTab = findEntity(activeTab.id);
      if (entByTab) return entByTab;
    }

    const id = sceneStore.selectedEntityIds?.[0];
    return findEntity(id);
  });

  // AUTO-CLOSE if current entity becomes a PREFAB
  watch(
    [
      () => workspaceStore.activeTab?.id,
      () => workspaceStore.activeTab?.type,
      () => selectedEntity.value?.id,
      () => selectedEntity.value?.prefabId
    ],
    ([tabId, tabType, entId, prefabId]) => {
      if (tabType !== 'shape_editor') return;
      if (!entId || prefabId) {
        workspaceStore.closeTab(tabId);
      }
    },
    { immediate: true }
  );

  const hasShapeRenderer = computed(() => {
    return selectedEntity.value?.components?.ShapeRenderer?.type === 'custom' || 
           Boolean(selectedEntity.value?.components?.ShapeRenderer);
  });

  const elements = computed(() => {
    return selectedEntity.value?.components?.ShapeRenderer?.elements || [];
  });

  function bindComponentProp(compName, propName, defaultValue = null) {
    return computed({
      get: () => {
        const entity = selectedEntity.value;
        if (!entity || !entity.components?.[compName]) return defaultValue;
        const val = entity.components[compName][propName];
        return val !== undefined ? val : defaultValue;
      },
      set: (val) => {
        const entity = selectedEntity.value;
        if (entity) {
          const targetId = entity.id;
          const oldValue = entity.components?.[compName]?.[propName] ?? defaultValue;

          if (valuesEqual(oldValue, val)) return;

          recordComponentChange(targetId, compName, propName, oldValue, val);

          updateComponentProp(
            targetId,
            compName,
            propName,
            val
          );

          trigger.value++;
        }
      }
    });
  }

  function removeElement(index) {
    const currentElems = [...elements.value];
    if (index >= 0 && index < currentElems.length) {
      const oldElems = [...elements.value];
      currentElems.splice(index, 1);

      const entity = selectedEntity.value;
      if (!entity) return;

      recordComponentChange(entity.id, 'ShapeRenderer', 'elements', oldElems, currentElems);

      updateComponentProp(entity.id, 'ShapeRenderer', 'elements', currentElems);
    }
  }

  function updateElement(index, updatedData) {
    const currentElems = [...elements.value];
    if (index >= 0 && index < currentElems.length) {
      currentElems[index] = { ...currentElems[index], ...updatedData };
      bindComponentProp('ShapeRenderer', 'elements').value = currentElems;
    }
  }

  return {
    selectedEntity,
    hasShapeRenderer,
    elements,
    bindComponentProp,
    removeElement,
    updateElement
  };
}