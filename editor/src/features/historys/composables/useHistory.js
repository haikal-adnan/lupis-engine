import { shallowRef, computed, watch } from 'vue';
import { useWorkspaceStore } from '@workspaces/workspaces.js';
import { useSceneStore } from '@scenes/scenes.js';
import { useProjectStore } from '@projects/projects.js';
import { useResourcePrefs } from '@composables/useResourcePrefs.js';

const ENABLE_LOGS = false;

// Non-reactive undo/redo stacks keyed by active scene or tab ID
export const historyStore = {};
export const historyRevision = shallowRef(0);

const watchedWorkspaces = new WeakSet();

const getDefaultMaxHistory = () => {
  const { getEditorProfile } = useResourcePrefs();
  return getEditorProfile().maxUndoHistory;
};

// Provides undo/redo command execution, transaction management, and keyboard shortcut listeners
export function useHistory(options = {}) {
  const workspaceStore = useWorkspaceStore();
  const sceneStore = useSceneStore();

  const getHistoryKey = () => {
    const tab = workspaceStore.activeTab;
    if (!tab) return null;

    if (tab.type === 'scene' && sceneStore.activeSceneId) {
      return `scene_${sceneStore.activeSceneId}`;
    }
    return `tab_${tab.id}`;
  };

  const getActiveHistory = () => {
    const key = getHistoryKey();
    if (!key) return null;

    if (!historyStore[key]) {
      historyStore[key] = {
        undoStack: [],
        redoStack: []
      };
    }
    return historyStore[key];
  };

  const canUndo = computed(() => {
    historyRevision.value;
    const key = getHistoryKey();
    return Boolean(key && historyStore[key]?.undoStack?.length > 0);
  });

  const canRedo = computed(() => {
    historyRevision.value;
    const key = getHistoryKey();
    return Boolean(key && historyStore[key]?.redoStack?.length > 0);
  });

  const logHistory = (actionType = '') => {
    if (!ENABLE_LOGS) return;

    const key = getHistoryKey();
    const stack = historyStore[key];
    console.log(`[useHistory] ${actionType} | Key: "${key}" | undo=${stack?.undoStack?.length || 0} redo=${stack?.redoStack?.length || 0}`);
  };

  if (typeof window !== 'undefined') {
    window.__HISTORY_STORE__ = historyStore;
    window.logHistory = logHistory;
  }

  // Merges actions sharing a transactionKey, or appends a new action
  const record = (action) => {
    const history = getActiveHistory();
    if (!history) return;

    const lastAction = history.undoStack[history.undoStack.length - 1];

    if (
      lastAction &&
      lastAction.transactionKey &&
      action.transactionKey &&
      lastAction.transactionKey === action.transactionKey
    ) {
      lastAction.redo = action.redo;
      historyRevision.value++;
      return;
    }

    history.undoStack.push(action);
    const maxHistory = options.maxHistory || getDefaultMaxHistory();
    while (history.undoStack.length > maxHistory) {
      history.undoStack.shift();
    }
    history.redoStack = [];
    historyRevision.value++;

    logHistory('RECORD ACTION');
  };

  const undo = () => {
    const history = getActiveHistory();
    const key = getHistoryKey();

    if (!history || history.undoStack.length === 0) {
      if (ENABLE_LOGS) console.log('[useHistory] Undo stack empty for key:', key);
      return;
    }

    const action = history.undoStack.pop();
    if (action && typeof action.undo === 'function') {
      action.undo();
      history.redoStack.push(action);
      historyRevision.value++;
      logHistory('UNDO PERFORMED');
      const projectStore = useProjectStore();
      if (!workspaceStore.isLoading && !workspaceStore.isSaving && projectStore.isProjectLoaded) {
        projectStore.markAsDirty();
      }
    }
  };

  const redo = () => {
    const history = getActiveHistory();
    const key = getHistoryKey();

    if (!history || history.redoStack.length === 0) {
      if (ENABLE_LOGS) console.log('[useHistory] Redo stack empty for key:', key);
      return;
    }

    const action = history.redoStack.pop();
    if (action && typeof action.redo === 'function') {
      action.redo();
      history.undoStack.push(action);
      historyRevision.value++;
      logHistory('REDO PERFORMED');
      const projectStore = useProjectStore();
      if (!workspaceStore.isLoading && !workspaceStore.isSaving && projectStore.isProjectLoaded) {
        projectStore.markAsDirty();
      }
    }
  };

  if (!watchedWorkspaces.has(workspaceStore)) {
    watchedWorkspaces.add(workspaceStore);
    watch(
      [
        () => workspaceStore.tabs.map((t) => t.id),
        () => sceneStore.scenes.map((s) => s.id)
      ],
      ([currentTabIdsList, currentSceneIdsList]) => {
        const currentTabIds = new Set(currentTabIdsList);
        const currentSceneIds = new Set(currentSceneIdsList);
        let changed = false;
        Object.keys(historyStore).forEach((key) => {
          if (key.startsWith('scene_')) {
            const sceneId = key.replace('scene_', '');
            if (!currentSceneIds.has(sceneId)) {
              delete historyStore[key];
              changed = true;
            }
          } else if (key.startsWith('tab_')) {
            const tabId = key.replace('tab_', '');
            if (!currentTabIds.has(tabId)) {
              delete historyStore[key];
              changed = true;
            }
          }
        });
        if (changed) historyRevision.value++;
      }
    );
  }

  const handleKeyDown = (e) => {
    const target = e.target;
    if (['INPUT', 'TEXTAREA'].includes(target.tagName) || target.isContentEditable) {
      return;
    }

    const isCtrl = e.ctrlKey || e.metaKey;
    if (!isCtrl) return;

    if (e.key.toLowerCase() === 'z') {
      if (e.shiftKey) {
        e.preventDefault();
        redo();
      } else {
        e.preventDefault();
        undo();
      }
    } else if (e.key.toLowerCase() === 'y') {
      e.preventDefault();
      redo();
    }
  };

  const setupListeners = () => {
    window.addEventListener('keydown', handleKeyDown);
  };

  const cleanupListeners = () => {
    window.removeEventListener('keydown', handleKeyDown);
  };

  return {
    canUndo,
    canRedo,
    historyRevision,
    record,
    undo,
    redo,
    logHistory,
    setupListeners,
    cleanupListeners
  };
}
