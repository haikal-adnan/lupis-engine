let trackedProjectId = null;
const dirtyScenes = new Set();
const dirtyScripts = new Set();
const dirtyPrefabs = new Set();
const writtenScenes = new Set();
const writtenScripts = new Set();
const writtenPrefabs = new Set();
let forceWriteAll = true;

export function resetDirtyDocuments(projectId = null, initial = {}) {
  trackedProjectId = projectId;
  dirtyScenes.clear();
  dirtyScripts.clear();
  dirtyPrefabs.clear();
  writtenScenes.clear();
  writtenScripts.clear();
  writtenPrefabs.clear();

  if (projectId) {
    forceWriteAll = false;
    if (Array.isArray(initial.sceneIds)) {
      initial.sceneIds.forEach(id => { if (id) writtenScenes.add(id); });
    }
    if (Array.isArray(initial.scriptIds)) {
      initial.scriptIds.forEach(id => { if (id) writtenScripts.add(id); });
    }
    if (Array.isArray(initial.prefabIds)) {
      initial.prefabIds.forEach(id => { if (id) writtenPrefabs.add(id); });
    }
  } else {
    forceWriteAll = true;
  }
}

export function markSceneDirty(sceneId) {
  if (sceneId) dirtyScenes.add(sceneId);
}

export function markScriptDirty(scriptId) {
  if (scriptId) dirtyScripts.add(scriptId);
}

export function markPrefabDirty(prefabId) {
  if (prefabId) dirtyPrefabs.add(prefabId);
}

export function markAllDocumentsDirty() {
  forceWriteAll = true;
}

export function getDirtyTrackerState(projectId) {
  return {
    isIncremental: Boolean(!forceWriteAll && trackedProjectId && trackedProjectId === projectId),
    dirtyScenes,
    dirtyScripts,
    dirtyPrefabs,
    writtenScenes,
    writtenScripts,
    writtenPrefabs
  };
}

export function markDocumentsSynced(projectId) {
  trackedProjectId = projectId;
  forceWriteAll = false;
  dirtyScenes.clear();
  dirtyPrefabs.clear();
  dirtyScripts.clear();
}
