import { markRaw } from 'vue';
import { useHistory } from '@historys/historys.js';
import { useSceneStore, useEntityActions } from '@scenes/scenes.js';
import { engineBridge } from '@engines/engines.js';
import { markSceneDirty } from '@projects/dirtyTracker.js';

let activeTransaction = null;
let clearTransactionTimer = null;

let activeStroke = null;

if (typeof window !== 'undefined' && !window.__TILEMAP_HISTORY_LISTENERS_SET__) {
  window.__TILEMAP_HISTORY_LISTENERS_SET__ = true;

  const startTransaction = () => {
    if (clearTransactionTimer) clearTimeout(clearTransactionTimer);
    if (!activeTransaction) {
      activeTransaction = { isContinuous: true, initialValues: {} };
    }
  };

  const endTransactionWithDelay = (delay = 100) => {
    if (clearTransactionTimer) clearTimeout(clearTransactionTimer);
    clearTransactionTimer = setTimeout(() => { activeTransaction = null; }, delay);
  };

  window.addEventListener('pointerdown', (e) => {
    const isScrub = e.target.closest?.('.cursor-ew-resize') || e.target.classList?.contains('cursor-ew-resize');
    const isRangeInput = e.target.type === 'range' || e.target.closest?.('input[type="range"]');
    if (isScrub || isRangeInput) {
      startTransaction();
    }
  }, true);

  window.addEventListener('pointerup', () => {
    if (activeTransaction) endTransactionWithDelay(50);
  }, true);

  window.addEventListener('pointercancel', () => {
    if (activeTransaction) endTransactionWithDelay(50);
  }, true);
}

function computeDeltas(oldData, newData) {
  const deltas = [];
  if (oldData === newData) return deltas;

  const oldIsArr = Array.isArray(oldData);
  const newIsArr = Array.isArray(newData);

  if (oldIsArr && newIsArr) {
    const maxLen = Math.max(oldData.length, newData.length);
    for (let i = 0; i < maxLen; i++) {
      const prev = oldData[i] ?? 0;
      const next = newData[i] ?? 0;
      if (prev !== next) {
        deltas.push([i, prev, next]);
      }
    }
    return deltas;
  }

  if (oldIsArr !== newIsArr) {
    return null;
  }

  const prevObj = oldData && typeof oldData === 'object' ? oldData : {};
  const nextObj = newData && typeof newData === 'object' ? newData : {};

  for (const key in prevObj) {
    const prev = prevObj[key] || 0;
    const next = nextObj[key] || 0;
    if (prev !== next) {
      deltas.push([key, prev, next]);
    }
  }
  for (const key in nextObj) {
    if (!(key in prevObj)) {
      const next = nextObj[key] || 0;
      if (next !== 0) {
        deltas.push([key, 0, next]);
      }
    }
  }

  return deltas;
}

export function useTilemapHistory() {
  const { record, undo, redo, logHistory } = useHistory();
  const sceneStore = useSceneStore();
  const { updateComponentProp } = useEntityActions();

  const deepClone = (data) => (data ? JSON.parse(JSON.stringify(data)) : null);

  const findEntityInScene = (targetSceneId, entityId) => {
    if (sceneStore.activeSceneId === targetSceneId && sceneStore.getEntityById) {
      return sceneStore.getEntityById(entityId);
    }
    const scene = sceneStore.getSceneById(targetSceneId);
    return scene?.entities?.find((e) => String(e.id) === String(entityId)) || null;
  };

  const applyDeltasToTilemap = (targetSceneId, entityId, deltas, isUndo) => {
    const entity = findEntityInScene(targetSceneId, entityId);
    const tm = entity?.components?.Tilemap;
    if (!tm) return;

    if (!tm.data || typeof tm.data !== 'object') {
      tm.data = markRaw({});
    }

    const isArr = Array.isArray(tm.data);
    for (let i = 0; i < deltas.length; i++) {
      const entry = deltas[i];
      const key = entry[0];
      const val = isUndo ? entry[1] : entry[2];
      if (isArr) {
        tm.data[key] = val;
      } else if (!val || val <= 0) {
        delete tm.data[key];
      } else {
        tm.data[key] = val;
      }
    }

    if (!isArr) {
      tm.data = markRaw(tm.data);
    }

    markSceneDirty(targetSceneId);
    if (sceneStore.activeSceneId === targetSceneId) {
      engineBridge.updateComponentProp({ entityId, componentName: 'Tilemap', path: 'data', value: tm.data });
    }
  };

  const startStrokeTransaction = (entityId, initialTileData) => {
    if (!entityId) return;
    activeStroke = {
      entityId,
      initialData: deepClone(initialTileData || [])
    };
  };

  const endStrokeTransaction = (description = 'Paint Tilemap') => {
    if (!activeStroke) return;

    const { entityId, initialData } = activeStroke;
    activeStroke = null;

    const targetSceneId = sceneStore.activeSceneId;
    if (!targetSceneId) return;

    const entity = findEntityInScene(targetSceneId, entityId);
    if (!entity?.components?.Tilemap) return;

    const finalData = entity.components.Tilemap.data || [];
    const deltas = computeDeltas(initialData, finalData);

    if (deltas && deltas.length === 0) return;

    if (deltas && deltas.length > 0) {
      recordTilemapDelta(entityId, deltas, description);
      return;
    }

    const clonedFinal = deepClone(finalData);
    record({
      type: 'CHANGE_TILEMAP_DATA',
      description: `${description} on ${entityId}`,
      undo: () => {
        const val = deepClone(initialData);
        updateComponentProp(entityId, 'Tilemap', 'data', val);
      },
      redo: () => {
        const val = deepClone(clonedFinal);
        updateComponentProp(entityId, 'Tilemap', 'data', val);
      }
    });
  };

  const recordTilemapDelta = (entityId, deltas, description = 'Update Tilemap') => {
    if (!entityId || !Array.isArray(deltas) || deltas.length === 0) return;

    const targetSceneId = sceneStore.activeSceneId;
    if (!targetSceneId) return;

    activeStroke = null;

    record({
      type: 'CHANGE_TILEMAP_DATA',
      description: `${description} on ${entityId}`,
      undo: () => applyDeltasToTilemap(targetSceneId, entityId, deltas, true),
      redo: () => applyDeltasToTilemap(targetSceneId, entityId, deltas, false)
    });
  };

  const recordTilemapDataChange = (entityId, oldData, newData, description = 'Update Tilemap') => {
    if (!entityId) return;

    const deltas = computeDeltas(oldData, newData);
    if (deltas !== null) {
      if (deltas.length === 0) return;
      recordTilemapDelta(entityId, deltas, description);
      return;
    }

    const targetSceneId = sceneStore.activeSceneId;
    if (!targetSceneId) return;

    const clonedOldData = deepClone(oldData || {});
    const clonedNewData = deepClone(newData || {});

    activeStroke = null;

    record({
      type: 'CHANGE_TILEMAP_DATA',
      description: `${description} on ${entityId}`,
      undo: () => {
        updateComponentProp(entityId, 'Tilemap', 'data', deepClone(clonedOldData));
      },
      redo: () => {
        updateComponentProp(entityId, 'Tilemap', 'data', deepClone(clonedNewData));
      }
    });
  };

  const recordTilemapPropChange = (entityId, propPath, oldValue, newValue) => {
    if (oldValue === newValue) return;
    if (typeof oldValue === 'object' && typeof newValue === 'object' && JSON.stringify(oldValue) === JSON.stringify(newValue)) return;

    const targetSceneId = sceneStore.activeSceneId;
    if (!targetSceneId || !entityId) return;

    let transactionKey = null;
    let originalOldValue = (oldValue && typeof oldValue === 'object') ? deepClone(oldValue) : oldValue;

    if (activeTransaction && activeTransaction.isContinuous) {
      transactionKey = `trans_tilemap_${targetSceneId}_${entityId}_${propPath}`;
      if (!(transactionKey in activeTransaction.initialValues)) {
        activeTransaction.initialValues[transactionKey] = originalOldValue;
      }
      originalOldValue = activeTransaction.initialValues[transactionKey];
    }

    const clonedNewValue = (newValue && typeof newValue === 'object') ? deepClone(newValue) : newValue;

    record({
      type: 'CHANGE_TILEMAP_PROP',
      transactionKey,
      description: `Change Tilemap.${propPath} on ${entityId}`,
      undo: () => {
        const scene = sceneStore.getSceneById(targetSceneId);
        if (!scene) return;
        const valToApply = (originalOldValue && typeof originalOldValue === 'object') ? deepClone(originalOldValue) : originalOldValue;
        updateComponentProp(entityId, 'Tilemap', propPath, valToApply);
      },
      redo: () => {
        const scene = sceneStore.getSceneById(targetSceneId);
        if (!scene) return;
        const valToApply = (clonedNewValue && typeof clonedNewValue === 'object') ? deepClone(clonedNewValue) : clonedNewValue;
        updateComponentProp(entityId, 'Tilemap', propPath, valToApply);
      }
    });
  };

  return {
    startStrokeTransaction,
    endStrokeTransaction,
    recordTilemapDelta,
    recordTilemapDataChange,
    recordTilemapPropChange,
    undo,
    redo,
    logHistory
  };
}
