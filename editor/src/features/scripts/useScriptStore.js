// Visual blueprint graphs, node logic trees, port connections, and OPFS persistence.

import { defineStore } from 'pinia';
import { toRaw } from 'vue';
import { 
  scriptSchema, 
  createScriptNode, 
  createScriptEdge,
  createScriptPort,
  createScriptGroup 
} from '@scripts/scripts.js';
import { useNodeBlueprint } from '@nodes/nodes.js';
import { useWorkspaceStore } from '@workspaces/workspaces.js';
import { useProjectStore } from '@projects/projects.js';
import { markScriptDirty } from '@projects/dirtyTracker.js';
import { useOPFSActions } from '@opfs/opfs.js';

let saveDebounceTimer = null;

const nodeIndexCache = new WeakMap();
const edgeIndexCache = new WeakMap();
const connectedInputsCache = new WeakMap();

const buildNodeIndex = (nodes) => {
  const map = new Map();
  for (let i = 0; i < nodes.length; i++) {
    const n = nodes[i];
    if (n?.id) map.set(n.id, n);
  }
  const entry = { map, len: nodes.length };
  nodeIndexCache.set(nodes, entry);
  return entry;
};

const getNodeFast = (activeScript, nodeId) => {
  const nodes = activeScript?.nodes;
  if (!nodes || !nodeId) return null;
  let entry = nodeIndexCache.get(nodes);
  if (!entry || entry.len !== nodes.length) {
    entry = buildNodeIndex(nodes);
  }
  let node = entry.map.get(nodeId);
  if (!node) {
    entry = buildNodeIndex(nodes);
    node = entry.map.get(nodeId) || null;
  }
  return node;
};

const buildEdgeIndex = (edges) => {
  const map = new Map();
  for (let i = 0; i < edges.length; i++) {
    const e = edges[i];
    if (e?.id) map.set(e.id, e);
  }
  const entry = { map, len: edges.length };
  edgeIndexCache.set(edges, entry);
  return entry;
};

const getEdgeFast = (activeScript, edgeId) => {
  const edges = activeScript?.edges;
  if (!edges || !edgeId) return null;
  let entry = edgeIndexCache.get(edges);
  if (!entry || entry.len !== edges.length) {
    entry = buildEdgeIndex(edges);
  }
  let edge = entry.map.get(edgeId);
  if (!edge) {
    entry = buildEdgeIndex(edges);
    edge = entry.map.get(edgeId) || null;
  }
  return edge;
};

const getConnectedInputSet = (activeScript) => {
  const edges = activeScript?.edges;
  if (!edges) return new Set();
  let entry = connectedInputsCache.get(edges);
  if (!entry || entry.len !== edges.length) {
    const set = new Set();
    for (let i = 0; i < edges.length; i++) {
      const e = edges[i];
      if (e?.target && e?.targetHandle) {
        set.add(`${e.target}:${e.targetHandle}`);
      }
    }
    entry = { set, len: edges.length };
    connectedInputsCache.set(edges, entry);
  }
  return entry.set;
};

const computeMetaHash = (scripts, projectId) => {
  let out = `${projectId || ''}|`;
  for (let i = 0; i < scripts.length; i++) {
    const s = scripts[i];
    out += `${s.id}:${s.folderId || ''}:${s.scriptId || ''}:${s.type || ''};`;
  }
  return out;
};

let lastSavedMetaHash = null;

const clonePlain = (obj) => {
  const raw = toRaw(obj);
  if (typeof structuredClone === 'function') {
    try {
      return structuredClone(raw);
    } catch {
      // Fallback for non-cloneable reactive proxies nested inside
    }
  }
  return JSON.parse(JSON.stringify(raw));
};

export const useScriptStore = defineStore('script', {
  state: () => ({
    scripts: [],
    activeScript: null, 
    selectedNodeId: null, 
    selectedNodeIds: [],  
    selectedGroupIds: [],
    selectedEdgeId: null,
    isLoading: false,
    camera: { x: 0, y: 0, scale: 1 }, 
  }),

  getters: {
    getAllScripts: (state) => {
      return state.scripts.map(s => ({
        id: s.id,
        scriptId: s.scriptId,
        type: s.type || 'component',
        folderId: s.folderId || null,
        originalData: s
      }));
    },

    getScriptById: (state) => (id) => state.scripts.find(s => s.id === id),

    componentScripts: (state) => state.scripts.filter(s => s.type === 'component'),

    selectedNode: (state) => {
      if (!state.activeScript) return null;
      if (state.selectedNodeIds.length === 1) {
        return getNodeFast(state.activeScript, state.selectedNodeIds[0]);
      }
      if (state.selectedNodeIds.length === 0 && state.selectedNodeId) {
        return getNodeFast(state.activeScript, state.selectedNodeId);
      }
      return null;
    },

    selectedNodes: (state) => {
      if (!state.activeScript) return [];
      const ids = state.selectedNodeIds;
      if (!ids || ids.length === 0) return [];
      const out = [];
      for (let i = 0; i < ids.length; i++) {
        const n = getNodeFast(state.activeScript, ids[i]);
        if (n) out.push(n);
      }
      return out;
    },

    selectedEdge: (state) => {
      if (!state.activeScript || !state.selectedEdgeId) return null;
      return getEdgeFast(state.activeScript, state.selectedEdgeId);
    },

    connectedInputPortSet: (state) => getConnectedInputSet(state.activeScript),

    isInputConnected: (state) => (nodeId, handleId) => {
      if (!state.activeScript?.edges || !nodeId || !handleId) return false;
      return getConnectedInputSet(state.activeScript).has(`${nodeId}:${handleId}`);
    }
  },

  actions: {
    updateCamera(updates) {
      this.camera = { ...this.camera, ...updates };
    },
    
    resetCamera() {
      this.camera = { x: 0, y: 0, scale: 1 };
    },

    async _getScriptDirectories() {
      const workspaceStore = useWorkspaceStore();
      const opfs = useOPFSActions();
      
      const projectId = String(workspaceStore.activeProjectId);
      const projectsRootDir = await opfs.getProjectsRootDirectory();

      const scriptsDir = await opfs.resolveDirectoryPath(projectsRootDir, `${projectId}/scripts`);
      const workspacesDir = await opfs.resolveDirectoryPath(projectsRootDir, `${projectId}/workspaces`);

      return { scriptsDir, workspacesDir };
    },

    // Serializes script index metadata to scripts.json in OPFS
    async syncScriptsMetaToOPFS() {
      const workspaceStore = useWorkspaceStore();
      const opfs = useOPFSActions();
      const { workspacesDir } = await this._getScriptDirectories();

      const projectId = workspaceStore.activeProjectId;
      const scriptMetas = this.scripts.map(s => ({
        id: s.id,
        projectId,
        folderId: s.folderId,
        scriptId: s.scriptId,
        type: s.type
      }));

      const serialized = JSON.stringify(scriptMetas, null, 2);
      await opfs.writeFileToHandle(workspacesDir, 'scripts.json', serialized);
      lastSavedMetaHash = computeMetaHash(this.scripts, projectId);
    },

    // Persists individual script graph ({id}.json) to OPFS
    async saveScriptToOPFS(script) {
      const opfs = useOPFSActions();
      const workspaceStore = useWorkspaceStore();
      const { scriptsDir } = await this._getScriptDirectories();

      const raw = toRaw(script);
      const cleanScript = { ...raw };
      delete cleanScript.projectId;
      delete cleanScript.folderId;

      await opfs.writeFileToHandle(scriptsDir, `${script.id}.json`, JSON.stringify(cleanScript, null, 2));

      const nextHash = computeMetaHash(this.scripts, workspaceStore.activeProjectId);
      if (nextHash !== lastSavedMetaHash) {
        await this.syncScriptsMetaToOPFS();
      }
    },

    // Flushes active script buffer and persists all scripts to OPFS
    async syncAllScriptsToOPFS() {
      this.flushActiveScriptSave();
      if (this.activeScript) {
        this.saveActiveScript();
      }
      for (const script of this.scripts) {
        await this.saveScriptToOPFS(script);
      }
    },

    initScripts(scriptList) {
      lastSavedMetaHash = null;
      this.scripts = Array.isArray(scriptList)
        ? scriptList.map(s => scriptSchema(s))
        : [];
    },

    async addScript(script) {
      const clean = scriptSchema(toRaw(script));
      this.scripts.push(clean);
      await this.saveScriptToOPFS(clean);
    },

    async moveScript(scriptId, targetFolderId) {
      const script = this.scripts.find(s => s.id === scriptId);
      if (script) {
        script.folderId = targetFolderId || null;
        await this.syncScriptsMetaToOPFS();
        return true;
      }
      return false;
    },

    updateScriptInList(scriptId, updates) {
      const index = this.scripts.findIndex(s => s.id === scriptId);
      if (index !== -1) {
        this.scripts[index] = { ...this.scripts[index], ...updates };
      }

      if (this.activeScript?.id === scriptId) {
        const isSelfUpdate = updates.nodes === this.activeScript.nodes;
        if (!isSelfUpdate) {
          Object.assign(this.activeScript, updates);
        }
      }
    },

    // Deletes script file from OPFS and removes it from store
    async removeScript(scriptId) {
      const script = this.getScriptById(scriptId);
      if (!script) return;

      const opfs = useOPFSActions();
      const { scriptsDir } = await this._getScriptDirectories();

      await opfs.removeFileFromHandle(scriptsDir, `${scriptId}.json`);

      this.scripts = this.scripts.filter(s => s.id !== scriptId);
      if (this.activeScript?.id === scriptId) {
        this.activeScript = null;
        this.selectedNodeId = null;
        this.selectedNodeIds = [];
        this.selectedEdgeId = null;
      }
      await this.syncScriptsMetaToOPFS();
    },

    setActiveScript(scriptData) {
      this.flushActiveScriptSave();
      const cloned = clonePlain(scriptData);
      if (cloned) {
        cloned.groups = Array.isArray(cloned.groups)
          ? cloned.groups.map(createScriptGroup)
          : [];
      }
      this.activeScript = cloned;
      this.selectedNodeId = null; 
      this.selectedNodeIds = [];
      this.selectedGroupIds = [];
      this.selectedEdgeId = null;
      this.resetCamera(); 
    },

    setSelectedNodes(nodeIds = []) {
      const ids = Array.isArray(nodeIds) ? nodeIds : (nodeIds ? [nodeIds] : []);
      this.selectedNodeIds = ids;
      this.selectedNodeId = ids.length === 1 ? ids[0] : null;
      this.selectedGroupIds = [];
      if (ids.length > 0) {
        this.selectedEdgeId = null;
      }
    },

    setSelectedGroupIds(groupIds = []) {
      this.selectedGroupIds = Array.isArray(groupIds)
        ? [...new Set(groupIds.filter(Boolean))]
        : [];
    },

    toggleNodeSelection(nodeId) {
      const idx = this.selectedNodeIds.indexOf(nodeId);
      if (idx === -1) {
        this.selectedNodeIds.push(nodeId);
      } else {
        this.selectedNodeIds.splice(idx, 1);
      }
      this.selectedNodeId = this.selectedNodeIds.length === 1 ? this.selectedNodeIds[0] : null;
      this.selectedGroupIds = [];
      if (this.selectedNodeIds.length > 0) {
        this.selectedEdgeId = null;
      }
    },

    setSelectedNode(nodeId) {
      this.setSelectedNodes(nodeId ? [nodeId] : []);
    },

    setSelectedEdge(edgeId) {
      this.selectedEdgeId = edgeId;
      if (edgeId) {
        this.selectedNodeId = null; 
        this.selectedNodeIds = [];
        this.selectedGroupIds = [];
      }
    },

    updateEdgeModifier(edgeId, modifierData) {
      if (!this.activeScript) return;
      const edge = getEdgeFast(this.activeScript, edgeId);
      if (edge) {
        edge.modifier = modifierData ? { ...modifierData } : {};
        this.saveActiveScript();
      }
    },

    // Spawns a blueprint node from the catalog at the specified position
    spawnNodeByType(type, customLabel, position = { x: 300, y: 200 }, extraData = {}) {
      if (!this.activeScript) return null;

      const { getNodeBlueprint } = useNodeBlueprint();
      const blueprint = getNodeBlueprint(type);

      if (!blueprint) {
        throw new Error(`[ScriptStore] Blueprint type "${type}" not found in catalog!`);
      }

      const id = `node_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
      const defaultData = blueprint.defaultData || {};

      const newNode = createScriptNode({
        id,
        type: blueprint.type || type,
        role: defaultData.role || blueprint.role,
        dynamicMode: blueprint.dynamicMode || 'none',
        position,
        settings: {
          headerTitle: customLabel || blueprint.label || 'Node',
          headerColor: defaultData.settings?.headerColor || '#3b82f6',
          ...defaultData.settings,
          description: defaultData.settings?.description ?? blueprint.description ?? ''
        },
        inputs: defaultData.inputs,
        outputs: defaultData.outputs,
        data: {
          ...(defaultData.data ? clonePlain(defaultData.data) : {}),
          ...extraData
        }
      });

      this.addNodeToActive(newNode);
      return id;
    },

    addNodeToActive(rawNodeData) {
      if (!this.activeScript) return;
      const newNode = createScriptNode(rawNodeData);
      this.activeScript.nodes.push(newNode);
      this.setSelectedNode(newNode.id);
      this.saveActiveScript(); 
    },

    updateNodeInActive(nodeId, updates, options = {}) {
      if (!this.activeScript) return;
      const node = getNodeFast(this.activeScript, nodeId);
      if (!node) return;

      if (updates.data) {
        node.data = { ...node.data, ...updates.data };
        delete updates.data; 
      }
      if (updates.settings) {
        node.settings = { ...node.settings, ...updates.settings };
        delete updates.settings;
      }

      Object.assign(node, updates);
      if (options.deferSave) {
        this.scheduleSaveActiveScript();
      } else {
        this.saveActiveScript();
      }
    },

    // Deletes nodes and connected edges from the active script
    removeNodeFromActive(nodeId) {
      if (!this.activeScript) return;
      const idsToRemove = Array.isArray(nodeId) ? nodeId : [nodeId];
      const idSet = new Set(idsToRemove);

      this.activeScript.nodes = this.activeScript.nodes.filter(n => !idSet.has(n.id));
      this.activeScript.edges = this.activeScript.edges.filter(edge => 
        !idSet.has(edge.source) && !idSet.has(edge.target)
      );
      if (Array.isArray(this.activeScript.groups)) {
        this.activeScript.groups = this.activeScript.groups
          .map(g => ({ ...g, nodeIds: g.nodeIds.filter(id => !idSet.has(id)) }))
          .filter(g => g.nodeIds.length > 0);
      }
      this.selectedNodeIds = this.selectedNodeIds.filter(id => !idSet.has(id));
      if (idSet.has(this.selectedNodeId)) {
        this.selectedNodeId = null;
      }
      this.saveActiveScript();
    },

    // Creates a flat visual group frame; enforces single-group ownership per node
    createGroupInActive(nodeIds, title = 'Group', options = {}) {
      if (!this.activeScript) return null;
      const existingIds = new Set(this.activeScript.nodes.map(n => n.id));
      const uniqueIds = [...new Set((Array.isArray(nodeIds) ? nodeIds : []).filter(id => existingIds.has(id)))];
      if (uniqueIds.length < 2) return null;

      const idSet = new Set(uniqueIds);
      const currentGroups = Array.isArray(this.activeScript.groups) ? this.activeScript.groups : [];
      this.activeScript.groups = currentGroups
        .map(g => ({ ...g, nodeIds: g.nodeIds.filter(id => !idSet.has(id)) }))
        .filter(g => g.nodeIds.length > 0);

      const newGroup = createScriptGroup({
        title,
        color: options.color,
        nodeIds: uniqueIds,
        collapsed: options.collapsed
      });
      this.activeScript.groups.push(newGroup);
      this.saveActiveScript();
      return newGroup;
    },

    updateGroupInActive(groupId, patch = {}) {
      if (!this.activeScript || !Array.isArray(this.activeScript.groups)) return null;
      const group = this.activeScript.groups.find(g => g.id === groupId);
      if (!group) return null;

      if (patch.title !== undefined) {
        const cleanTitle = String(patch.title).trim();
        if (cleanTitle) group.title = cleanTitle;
      }
      if (patch.color !== undefined && typeof patch.color === 'string') {
        group.color = patch.color;
      }
      if (patch.collapsed !== undefined) {
        group.collapsed = Boolean(patch.collapsed);
      }

      this.saveActiveScript();
      return group;
    },

    deleteGroupInActive(groupId) {
      if (!this.activeScript || !Array.isArray(this.activeScript.groups)) return false;
      const prevLen = this.activeScript.groups.length;
      this.activeScript.groups = this.activeScript.groups.filter(g => g.id !== groupId);
      if (this.activeScript.groups.length === prevLen) return false;
      this.selectedGroupIds = this.selectedGroupIds.filter(id => id !== groupId);
      this.saveActiveScript();
      return true;
    },

    ungroupNodeIdsInActive(nodeIds) {
      if (!this.activeScript || !Array.isArray(this.activeScript.groups)) return false;
      const ids = Array.isArray(nodeIds) ? nodeIds : [nodeIds];
      const idSet = new Set(ids.filter(Boolean));
      if (idSet.size === 0) return false;

      let changed = false;
      this.activeScript.groups = this.activeScript.groups
        .map(g => {
          const filtered = g.nodeIds.filter(id => !idSet.has(id));
          if (filtered.length !== g.nodeIds.length) changed = true;
          return { ...g, nodeIds: filtered };
        })
        .filter(g => g.nodeIds.length > 0);

      if (!changed) return false;
      this.saveActiveScript();
      return true;
    },

    setAllGroupsCollapsedInActive(collapsed) {
      if (!this.activeScript || !Array.isArray(this.activeScript.groups) || this.activeScript.groups.length === 0) {
        return null;
      }
      const nextState = Boolean(collapsed);
      const hasChange = this.activeScript.groups.some(g => Boolean(g.collapsed) !== nextState);
      if (!hasChange) return null;

      const previousGroups = clonePlain(this.activeScript.groups);
      this.activeScript.groups = this.activeScript.groups.map(g => ({
        ...g,
        collapsed: nextState
      }));
      const nextGroups = clonePlain(this.activeScript.groups);
      this.saveActiveScript();
      return { previousGroups, nextGroups };
    },

    clearAllGroupsInActive() {
      if (!this.activeScript || !Array.isArray(this.activeScript.groups) || this.activeScript.groups.length === 0) {
        return null;
      }
      const previousGroups = clonePlain(this.activeScript.groups);
      this.activeScript.groups = [];
      this.saveActiveScript();
      return { previousGroups, nextGroups: [] };
    },

    // Adds a dynamic input or output pin to a node
    addNodePort(nodeId, type, portData) {
      if (!this.activeScript) return;
      const node = getNodeFast(this.activeScript, nodeId);
      if (!node) return;

      const { getNodeBlueprint } = useNodeBlueprint();
      const blueprintItem = getNodeBlueprint(node.type);
      const effectiveMode = (node.dynamicMode && node.dynamicMode !== 'none')
        ? node.dynamicMode
        : (blueprintItem?.dynamicMode || 'none');

      const isCustom = Boolean(node.isCustomScript) || node.type === 'customScript' || (typeof node.type === 'string' && node.type.startsWith('custom_'));
      const isDynamicInput = effectiveMode === 'sequential' || effectiveMode === 'inputProperty' || effectiveMode === 'switch' || effectiveMode === 'keyboard' || node.type === 'logicSwitch' || node.type === 'eventOnKey' || node.type === 'eventAdvancedKey' || isCustom;
      const isDynamicOutput = effectiveMode === 'outputProperty' || effectiveMode === 'switch' || effectiveMode === 'keyboard' || node.type === 'logicSwitch' || node.type === 'eventOnKey' || node.type === 'eventAdvancedKey' || isCustom;

      if (type === 'input' && !isDynamicInput) return;
      if (type === 'output' && !isDynamicOutput) return;

      if (!node.dynamicMode || node.dynamicMode === 'none') {
        node.dynamicMode = effectiveMode;
      }

      const newPort = createScriptPort(portData);

      if (type === 'input') {
        if (node.inputs.some(p => p.id === newPort.id)) return;
        node.inputs.push(newPort);

        if (effectiveMode === 'sequential' && !isCustom) {
          const { syncDynamicInputsAndCode } = useNodeBlueprint();
          if (typeof syncDynamicInputsAndCode === 'function') {
            syncDynamicInputsAndCode(node);
          }
        }
      } else {
        if (node.outputs.some(p => p.id === newPort.id)) return;
        const defaultIndex = node.outputs.findIndex(p => p.id === 'onDefault');
        if (defaultIndex !== -1) {
          node.outputs.splice(defaultIndex, 0, newPort);
        } else {
          node.outputs.push(newPort);
        }
      }
      
      this.saveActiveScript();
    },

    // Removes a dynamic port and detaches connected edges
    removeNodePort(nodeId, type, portId) {
      if (!this.activeScript) return;
      const node = getNodeFast(this.activeScript, nodeId);
      if (!node) return;

      const { getNodeBlueprint } = useNodeBlueprint();
      const blueprintItem = getNodeBlueprint(node.type);
      const effectiveMode = (node.dynamicMode && node.dynamicMode !== 'none')
        ? node.dynamicMode
        : (blueprintItem?.dynamicMode || 'none');

      const isCustom = Boolean(node.isCustomScript) || node.type === 'customScript' || (typeof node.type === 'string' && node.type.startsWith('custom_'));
      const isDynamicInput = effectiveMode === 'sequential' || effectiveMode === 'inputProperty' || effectiveMode === 'switch' || effectiveMode === 'keyboard' || node.type === 'logicSwitch' || node.type === 'eventOnKey' || node.type === 'eventAdvancedKey' || isCustom;
      const isDynamicOutput = effectiveMode === 'outputProperty' || effectiveMode === 'switch' || effectiveMode === 'keyboard' || node.type === 'logicSwitch' || node.type === 'eventOnKey' || node.type === 'eventAdvancedKey' || isCustom;

      if (type === 'input' && !isDynamicInput) return;
      if (type === 'output' && !isDynamicOutput) return;

      if (type === 'input') {
        node.inputs = node.inputs.filter(p => p.id !== portId);
        this.activeScript.edges = this.activeScript.edges.filter(e => 
          !(e.target === nodeId && e.targetHandle === portId)
        );

        if (effectiveMode === 'sequential' && !isCustom) {
          const { syncDynamicInputsAndCode } = useNodeBlueprint();
          if (typeof syncDynamicInputsAndCode === 'function') {
            syncDynamicInputsAndCode(node);
          }
        }
      } else {
        node.outputs = node.outputs.filter(p => p.id !== portId);
        this.activeScript.edges = this.activeScript.edges.filter(e => 
          !(e.source === nodeId && e.sourceHandle === portId)
        );
      }
      
      this.saveActiveScript();
    },

    addEdgeToActive(rawEdgeData) {
      if (!this.activeScript) return;
      if (rawEdgeData.source === rawEdgeData.target) return; 

      const isDuplicate = (e) =>
        e.source === rawEdgeData.source && 
        e.target === rawEdgeData.target &&
        e.sourceHandle === rawEdgeData.sourceHandle &&
        e.targetHandle === rawEdgeData.targetHandle;

      const exists = this.activeScript.edges.find(isDuplicate);

      const targetNode = getNodeFast(this.activeScript, rawEdgeData.target);
      const targetPort = targetNode?.inputs?.find(p => p.id === rawEdgeData.targetHandle);
      const sourceNode = getNodeFast(this.activeScript, rawEdgeData.source);
      const sourcePort = sourceNode?.outputs?.find(p => p.id === rawEdgeData.sourceHandle);
      const isExecutionEdge = targetPort
        ? String(targetPort.dataType || '').toLowerCase() === 'execution'
        : (sourcePort
            ? String(sourcePort.dataType || '').toLowerCase() === 'execution'
            : rawEdgeData.targetHandle === 'execIn');

      if (!isExecutionEdge) {
        const prevCount = this.activeScript.edges.length;
        this.activeScript.edges = this.activeScript.edges.filter(e =>
          !(e.target === rawEdgeData.target && e.targetHandle === rawEdgeData.targetHandle && !isDuplicate(e))
        );
        if (exists && this.activeScript.edges.length !== prevCount) {
          this.saveActiveScript();
        }
      }

      if (!exists) {
        const newEdge = createScriptEdge(rawEdgeData);
        this.activeScript.edges.push(newEdge);
        this.saveActiveScript();
      }
    },

    removeEdgeFromActive(edgeId) {
      if (!this.activeScript) return;
      this.activeScript.edges = this.activeScript.edges.filter(e => e.id !== edgeId);
      if (this.selectedEdgeId === edgeId) {
        this.selectedEdgeId = null;
      }
      this.saveActiveScript();
    },

    removeEdge(edgeId) {
      if (!this.activeScript) return;
      const initialLength = this.activeScript.edges.length;
      this.activeScript.edges = this.activeScript.edges.filter(edge => edge.id !== edgeId);
      if (this.activeScript.edges.length < initialLength) {
        if (this.selectedEdgeId === edgeId) {
          this.selectedEdgeId = null;
        }
        this.saveActiveScript();
      }
    },

    scheduleSaveActiveScript(delayMs = 300) {
      if (!this.activeScript) return;
      const projectStore = useProjectStore();
      markScriptDirty(this.activeScript.id);
      projectStore.markAsDirty();

      if (saveDebounceTimer) clearTimeout(saveDebounceTimer);
      saveDebounceTimer = setTimeout(() => {
        saveDebounceTimer = null;
        this.saveActiveScript();
      }, delayMs);
    },

    flushActiveScriptSave() {
      if (!saveDebounceTimer) return;
      clearTimeout(saveDebounceTimer);
      saveDebounceTimer = null;
      this.saveActiveScript();
    },

    // Flushes active script changes into the script list and marks project dirty
    saveActiveScript() {
      if (saveDebounceTimer) {
        clearTimeout(saveDebounceTimer);
        saveDebounceTimer = null;
      }
      if (!this.activeScript) return;
      const projectStore = useProjectStore();
      
      const cleanScript = clonePlain(this.activeScript);
      markScriptDirty(cleanScript.id);
      this.updateScriptInList(cleanScript.id, {
        nodes: cleanScript.nodes,
        edges: cleanScript.edges,
        localVariables: cleanScript.localVariables,
        groups: Array.isArray(cleanScript.groups) ? cleanScript.groups : []
      });

      projectStore.markAsDirty();
    }
  }
});
