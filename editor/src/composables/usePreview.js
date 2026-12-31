import { ref, watch, onMounted, onUnmounted, getCurrentInstance } from "vue";
import { prepareEngineData } from "@engines/engines.js";
import { useProjectStore } from '@projects/projects.js';
import { useWorkspaceStore } from '@workspaces/workspaces.js';
import { useConsoleStore } from '@consoles/consoles.js';
import { useMobileEditor } from '@composables/useMobileEditor.js';
import { useResourcePrefs } from '@composables/useResourcePrefs.js';

const BROADCAST_CHANNEL_NAME = "lupis_engine_preview_channel";

const isInPagePreviewOpen = ref(false);
const inPagePreviewUrl = ref("");
export const liveGlobalVarsByProject = ref({});
export const persistedStorageVersion = ref(0);
export const alwaysResetVersion = ref(0);

if (typeof window !== "undefined" && !window.__lupisPersistStorageListener) {
  window.__lupisPersistStorageListener = true;
  window.addEventListener("storage", (e) => {
    if (!e || e.key === null || String(e.key).startsWith("lupis:")) {
      persistedStorageVersion.value++;
    }
    if (!e || e.key === null || String(e.key).startsWith("lupis_preview_always_reset_")) {
      alwaysResetVersion.value++;
    }
  });
}

export function isAlwaysResetEnabled(projectId) {
  if (!projectId) return false;
  const ls = getSafeLocalStorage();
  if (!ls) return false;
  try {
    return ls.getItem(`lupis_preview_always_reset_${String(projectId)}`) === "true";
  } catch {
    return false;
  }
}

export function setAlwaysResetEnabled(projectId, enabled) {
  if (!projectId) return;
  const ls = getSafeLocalStorage();
  if (ls) {
    try {
      const key = `lupis_preview_always_reset_${String(projectId)}`;
      if (enabled) {
        ls.setItem(key, "true");
      } else {
        ls.removeItem(key);
      }
    } catch {}
  }
  alwaysResetVersion.value++;
}

function getSafeLocalStorage() {
  try {
    if (typeof window !== "undefined" && window.localStorage) {
      return window.localStorage;
    }
    if (typeof globalThis !== "undefined" && globalThis.localStorage) {
      return globalThis.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export function getSavedGlobalValue(projectId, varId, type = "string") {
  if (!projectId || !varId) return { exists: false, value: null };
  const ls = getSafeLocalStorage();
  if (!ls) return { exists: false, value: null };

  const key = `lupis:${String(projectId)}:var:${String(varId)}`;
  let raw = null;
  try {
    raw = ls.getItem(key);
  } catch {
    return { exists: false, value: null };
  }
  if (raw === null || raw === undefined) return { exists: false, value: null };

  const normType = String(type || "string").toLowerCase();
  if (normType === "number" || normType === "int" || normType === "float") {
    if (raw === "") return { exists: false, value: null };
    const num = Number(raw);
    return Number.isFinite(num) ? { exists: true, value: num } : { exists: false, value: null };
  }
  if (normType === "boolean" || normType === "bool") {
    if (raw === "true") return { exists: true, value: true };
    if (raw === "false") return { exists: true, value: false };
    return { exists: false, value: null };
  }
  if (normType === "json" || normType === "list" || normType === "map" || normType === "array" || normType === "object") {
    try {
      return { exists: true, value: JSON.parse(raw) };
    } catch {
      return { exists: false, value: null };
    }
  }
  return { exists: true, value: String(raw) };
}

export function formatRuntimeVarValue(value) {
  if (value === null) return "null";
  if (value === undefined) return "undefined";
  if (typeof value === "boolean") return value ? "true" : "false";
  if (typeof value === "number" || typeof value === "string") return String(value);
  if (Array.isArray(value)) {
    try {
      return `[${value.length} items] ${JSON.stringify(value)}`;
    } catch {
      return `[${value.length} items]`;
    }
  }
  if (typeof value === "object") {
    const keys = Object.keys(value);
    try {
      return `{${keys.length} keys} ${JSON.stringify(value)}`;
    } catch {
      return `{${keys.length} keys}`;
    }
  }
  return String(value);
}

function clearLiveGlobalsForProject(projectId) {
  if (!projectId) return;
  const key = String(projectId);
  if (!(key in liveGlobalVarsByProject.value)) return;
  const next = { ...liveGlobalVarsByProject.value };
  delete next[key];
  liveGlobalVarsByProject.value = next;
}

let activePreviewChannel = null;

export function resetPersistedVariablesForProject(projectId, varIds = null, targetChannel = null) {
  if (!projectId) return;
  const ls = getSafeLocalStorage();
  const prefix = `lupis:${String(projectId)}:var:`;

  if (ls) {
    try {
      if (Array.isArray(varIds) && varIds.length > 0) {
        varIds.forEach((id) => {
          if (!id) return;
          ls.removeItem(`${prefix}${String(id)}`);
        });
      } else {
        const keysToRemove = [];
        for (let i = 0; i < ls.length; i++) {
          const k = ls.key(i);
          if (k && k.startsWith(prefix)) {
            keysToRemove.push(k);
          }
        }
        keysToRemove.forEach((k) => ls.removeItem(k));
      }
    } catch {}
  }

  persistedStorageVersion.value++;

  const msg = {
    type: "RESET_PERSISTED_VARS",
    projectId: String(projectId),
    varIds: Array.isArray(varIds) && varIds.length > 0 ? varIds.map(String) : null
  };
  const ch = targetChannel || activePreviewChannel;
  if (ch) {
    try {
      ch.postMessage(msg);
      return;
    } catch {}
  }
  if (typeof BroadcastChannel !== "undefined") {
    try {
      const tempCh = new BroadcastChannel(`${BROADCAST_CHANNEL_NAME}_${String(projectId)}`);
      tempCh.postMessage(msg);
      tempCh.close();
    } catch {}
  }
}

export function usePreview() {
  const isPreviewing = ref(false);
  const previewWindow = ref(null);
  let channel = null;
  let checkWindowInterval = null;

  const projectStore = useProjectStore();
  const workspaceStore = useWorkspaceStore();

  const getChannelName = (id) => {
    const projId = id ?? workspaceStore.activeProjectId ?? projectStore.project?.id;
    return projId ? `${BROADCAST_CHANNEL_NAME}_${projId}` : BROADCAST_CHANNEL_NAME;
  };

  const getWindowName = (id) => {
    const projId = id ?? workspaceStore.activeProjectId ?? projectStore.project?.id;
    const safeId = projId ? String(projId).replace(/[^a-zA-Z0-9_-]/g, "_") : "default";
    return `LupisPreview_${safeId}`;
  };

  const getPreviewUrl = (id) => {
    const projId = id ?? workspaceStore.activeProjectId ?? projectStore.project?.id;
    return projId ? `/preview/index.html?projectId=${encodeURIComponent(projId)}` : "/preview/index.html";
  };

  const initChannel = () => {
    const desiredChannelName = getChannelName();
    if (channel && channel.name === desiredChannelName) return;

    if (channel) {
      channel.close();
      channel = null;
    }

    channel = new BroadcastChannel(desiredChannelName);
    activePreviewChannel = channel;

    channel.onmessage = async (event) => {
      const { type, projectId } = event.data || {};
      const currentId = workspaceStore.activeProjectId ?? projectStore.project?.id;

      if (projectId && currentId && String(projectId) !== String(currentId)) {
        return;
      }

      if (type === "REQUEST_LATEST_DATA") {
        isPreviewing.value = true;
        await sendDataToPreview();
      } else if (type === "PREVIEW_READY" || type === "PREVIEW_PONG") {
        isPreviewing.value = true;
      } else if (type === "GLOBAL_VARS_SNAPSHOT") {
        const targetId = projectId || currentId;
        if (targetId && event.data?.values && typeof event.data.values === "object") {
          liveGlobalVarsByProject.value = {
            ...liveGlobalVarsByProject.value,
            [String(targetId)]: { ...event.data.values }
          };
          persistedStorageVersion.value++;
        }
      } else if (type === "GLOBAL_VAR_UPDATE") {
        const targetId = projectId || currentId;
        const varId = event.data?.id;
        if (targetId && varId) {
          const key = String(targetId);
          liveGlobalVarsByProject.value = {
            ...liveGlobalVarsByProject.value,
            [key]: {
              ...(liveGlobalVarsByProject.value[key] || {}),
              [varId]: event.data.value
            }
          };
          if (event.data.persist) {
            persistedStorageVersion.value++;
          }
        }
      } else if (type === "PREVIEW_CLOSED") {
        if (isPreviewing.value) {
          try {
            const consoleStore = useConsoleStore();
            consoleStore.addLog({
              type: 'warn',
              source: 'Engine Lifecycle',
              message: 'Preview window closed. Engine stopped.',
              time: Date.now()
            });
          } catch {}
        }
        clearLiveGlobalsForProject(projectId || currentId);
        isPreviewing.value = false;
        previewWindow.value = null;
        if (checkWindowInterval) {
          clearInterval(checkWindowInterval);
          checkWindowInterval = null;
        }
      }
    };

    try {
      const consoleStore = useConsoleStore();
      consoleStore.initListeners(workspaceStore.activeProjectId ?? projectStore.project?.id);
    } catch {}

    channel.postMessage({
      type: "PREVIEW_PING",
      projectId: workspaceStore.activeProjectId ?? projectStore.project?.id,
    });
  };

  const sendDataToPreview = async () => {
    try {
      const rawData = await prepareEngineData({ context: 'preview' });
      
      const currentProjectId = workspaceStore.activeProjectId ?? projectStore.project?.id;

      if (!currentProjectId) {
        throw new Error("[Preview] Invalid Project ID.");
      }

      const opfsContext = {
        projectId: String(currentProjectId)
      };

      if (!channel) {
        initChannel();
      }

      if (isAlwaysResetEnabled(currentProjectId)) {
        resetPersistedVariablesForProject(currentProjectId, null, channel);
      }

      channel.postMessage({
        type: "SCENE_UPDATE",
        payload: rawData,
        opfsContext: opfsContext,
        projectId: String(currentProjectId),
      });
    } catch (error) {
      console.error("[usePreview] Failed to send preview data:", error);
    }
  };

  const setEditorLoopPaused = (paused) => {
    try {
      const loop = workspaceStore.engine?.game?.loop;
      if (loop && typeof loop.setExternalPause === "function") {
        loop.setExternalPause(paused);
      }
    } catch {}
  };

  const resetPersistedVariables = (varIds = null) => {
    const currentProjectId = workspaceStore.activeProjectId ?? projectStore.project?.id;
    resetPersistedVariablesForProject(currentProjectId, varIds, channel);
  };

  const clearTempSceneStorage = (id) => {
    try {
      if (typeof sessionStorage === "undefined") return;
      const storageKey = id ? `lupis_temp_scene_data_${id}` : "lupis_temp_scene_data";
      sessionStorage.removeItem(storageKey);
    } catch {}
  };

  const closeInPagePreview = () => {
    const currentProjectId = workspaceStore.activeProjectId ?? projectStore.project?.id;
    const wasOpen = isInPagePreviewOpen.value;
    clearLiveGlobalsForProject(currentProjectId);
    if (wasOpen) {
      clearTempSceneStorage(currentProjectId);
    }
    isInPagePreviewOpen.value = false;
    inPagePreviewUrl.value = "";
    isPreviewing.value = false;
    setEditorLoopPaused(false);
  };

  const openOrUpdatePreview = async () => {
    initChannel();
    const { mobilePrefs } = useMobileEditor();
    const { getPreviewProfile } = useResourcePrefs();
    const shouldPauseEditorLoop = () => Boolean(getPreviewProfile()?.pauseEditorLoop);
    const currentProjectId = workspaceStore.activeProjectId ?? projectStore.project?.id;
    const previewUrl = getPreviewUrl(currentProjectId);

    if (isAlwaysResetEnabled(currentProjectId)) {
      resetPersistedVariablesForProject(currentProjectId, null, channel);
    }

    if (mobilePrefs.inPagePreview) {
      if (isInPagePreviewOpen.value) {
        await sendDataToPreview();
      } else {
        inPagePreviewUrl.value = previewUrl;
        isInPagePreviewOpen.value = true;
        isPreviewing.value = true;
        if (shouldPauseEditorLoop()) {
          setEditorLoopPaused(true);
        }
      }
      return;
    }

    if (previewWindow.value && !previewWindow.value.closed) {
      await sendDataToPreview();
      previewWindow.value.focus();
    } else {
      const uiSettings = projectStore.project?.settings?.ui || {};
      const width = uiSettings.width || 1280;   
      const height = uiSettings.height || 720; 

      const windowName = getWindowName(currentProjectId);

      const opened = window.open(
        previewUrl, 
        windowName,
        `width=${width},height=${height},resizable=yes`
      );

      if (!opened) {
        // Fallback to in-page preview if mobile browser blocks popup
        inPagePreviewUrl.value = previewUrl;
        isInPagePreviewOpen.value = true;
        isPreviewing.value = true;
        if (shouldPauseEditorLoop()) {
          setEditorLoopPaused(true);
        }
        return;
      }

      previewWindow.value = opened;
      isPreviewing.value = true;
      startWindowMonitoring();
    }
  };

  const startWindowMonitoring = () => {
    if (checkWindowInterval) clearInterval(checkWindowInterval);
    
    checkWindowInterval = setInterval(() => {
      if (previewWindow.value && previewWindow.value.closed) {
        if (isPreviewing.value) {
          try {
            const consoleStore = useConsoleStore();
            consoleStore.addLog({
              type: 'warn',
              source: 'Engine Lifecycle',
              message: 'Preview window closed. Engine stopped.',
              time: Date.now()
            });
          } catch {}
        }
        isPreviewing.value = false;
        clearInterval(checkWindowInterval);
        checkWindowInterval = null;
        previewWindow.value = null;
        clearLiveGlobalsForProject(workspaceStore.activeProjectId ?? projectStore.project?.id);
      }
    }, 1000);
  };

  watch(
    isInPagePreviewOpen,
    (isOpen, wasOpen) => {
      if (wasOpen && !isOpen) {
        isPreviewing.value = false;
      }
    },
    { flush: "sync" }
  );

  watch(
    () => workspaceStore.activeProjectId,
    (newId, oldId) => {
      if (newId !== oldId) {
        if (checkWindowInterval) {
          clearInterval(checkWindowInterval);
          checkWindowInterval = null;
        }
        clearLiveGlobalsForProject(oldId);
        closeInPagePreview();
        previewWindow.value = null;
        initChannel();
      }
    }
  );

  if (getCurrentInstance()) {
    onMounted(() => {
      initChannel();
    });

    onUnmounted(() => {
      if (channel) {
        if (activePreviewChannel === channel) activePreviewChannel = null;
        channel.close();
        channel = null;
      }
      if (checkWindowInterval) {
        clearInterval(checkWindowInterval);
        checkWindowInterval = null;
      }
    });
  }

  return {
    isPreviewing,
    isInPagePreviewOpen,
    inPagePreviewUrl,
    liveGlobalVarsByProject,
    persistedStorageVersion,
    alwaysResetVersion,
    isAlwaysResetEnabled,
    setAlwaysResetEnabled,
    getSavedGlobalValue,
    formatRuntimeVarValue,
    resetPersistedVariables,
    closeInPagePreview,
    openOrUpdatePreview,
    sendDataToPreview,
    initChannel,
    getChannelName,
    getWindowName,
    getPreviewUrl,
  };
}