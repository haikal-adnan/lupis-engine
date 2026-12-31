import { toRaw } from 'vue';
import { useHistory } from '@historys/historys.js';
import { useScriptStore } from '@scripts/scripts.js';

let activeTransaction = null;
let clearTransactionTimer = null;

const clonePlain = (data) => {
  if (data === null || data === undefined) return data ?? null;
  const raw = toRaw(data);
  if (typeof structuredClone === 'function') {
    try {
      return structuredClone(raw);
    } catch {
      // Fallback for nested reactive proxies
    }
  }
  return JSON.parse(JSON.stringify(raw));
};

const valuesEqual = (a, b) => {
  if (a === b) return true;
  if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object') return false;
  return JSON.stringify(a) === JSON.stringify(b);
};

export function useScriptHistory() {
  const { record, undo, redo, logHistory } = useHistory();
  const scriptStore = useScriptStore();

  const deepClone = clonePlain;

  const scheduleSave = () => {
    if (typeof scriptStore.scheduleSaveActiveScript === 'function') {
      scriptStore.scheduleSaveActiveScript(250);
    } else {
      scriptStore.saveActiveScript();
    }
  };

  const buildNodeMap = () => {
    const map = new Map();
    const list = scriptStore.activeScript?.nodes || [];
    for (let i = 0; i < list.length; i++) {
      const n = list[i];
      if (n?.id) map.set(n.id, n);
    }
    return map;
  };

  const findNode = (id) => {
    const list = scriptStore.activeScript?.nodes || [];
    for (let i = 0; i < list.length; i++) {
      if (list[i]?.id === id) return list[i];
    }
    return null;
  };

  const findEdge = (id) => {
    const list = scriptStore.activeScript?.edges || [];
    for (let i = 0; i < list.length; i++) {
      if (list[i]?.id === id) return list[i];
    }
    return null;
  };

  const restoreSelection = (nodeIds = [], edgeId = null) => {
    if (nodeIds.length > 0) {
      if (scriptStore.setSelectedNodes) {
        scriptStore.setSelectedNodes(nodeIds);
      }
      scriptStore.selectedNodeId = nodeIds[0];
    } else if (edgeId) {
      if (scriptStore.setSelectedEdge) {
        scriptStore.setSelectedEdge(edgeId);
      }
      scriptStore.selectedNodeId = null;
    } else {
      if (scriptStore.setSelectedNodes) {
        scriptStore.setSelectedNodes([]);
      }
      if (scriptStore.setSelectedEdge) {
        scriptStore.setSelectedEdge(null);
      }
      scriptStore.selectedNodeId = null;
    }
  };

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

  const recordMoveNodes = (movedNodes) => {
    if (!movedNodes || movedNodes.length === 0) return;
    const targetScriptId = scriptStore.activeScript?.id;
    if (!targetScriptId) return;

    const nodeIds = movedNodes.map(n => n.id);

    record({
      type: 'MOVE_NODES',
      description: `Move ${movedNodes.length} node(s)`,
      undo: () => {
        if (scriptStore.activeScript?.id !== targetScriptId) return;
        const map = buildNodeMap();
        movedNodes.forEach(({ id, oldPos }) => {
          const node = map.get(id);
          if (node) node.position = { x: oldPos.x, y: oldPos.y };
        });
        scheduleSave();
        restoreSelection(nodeIds);
      },
      redo: () => {
        if (scriptStore.activeScript?.id !== targetScriptId) return;
        const map = buildNodeMap();
        movedNodes.forEach(({ id, newPos }) => {
          const node = map.get(id);
          if (node) node.position = { x: newPos.x, y: newPos.y };
        });
        scheduleSave();
        restoreSelection(nodeIds);
      }
    });
  };

  const recordAddNode = (rawNodeData) => {
    const targetScriptId = scriptStore.activeScript?.id;
    if (!targetScriptId) return;
    const clonedNode = deepClone(rawNodeData);

    record({
      type: 'ADD_NODE',
      description: `Add node ${clonedNode.label || clonedNode.id}`,
      undo: () => {
        if (scriptStore.activeScript?.id !== targetScriptId) return;
        scriptStore.activeScript.nodes = scriptStore.activeScript.nodes.filter(n => n.id !== clonedNode.id);
        scheduleSave();
        restoreSelection([]);
      },
      redo: () => {
        if (scriptStore.activeScript?.id !== targetScriptId) return;
        scriptStore.activeScript.nodes.push(deepClone(clonedNode));
        scheduleSave();
        restoreSelection([clonedNode.id]);
      }
    });
  };

  const recordRemoveNodes = (deletedNodes, connectedEdges, affectedGroups = null) => {
    const targetScriptId = scriptStore.activeScript?.id;
    if (!targetScriptId) return;

    const clonedNodes = deepClone(deletedNodes);
    const clonedEdges = deepClone(connectedEdges);
    const nodeIds = clonedNodes.map(n => n.id);
    const nodeIdSet = new Set(nodeIds);
    const edgeIdSet = new Set(clonedEdges.map(e => e.id));

    const sourceGroups = Array.isArray(affectedGroups)
      ? affectedGroups
      : (Array.isArray(scriptStore.activeScript?.groups)
          ? scriptStore.activeScript.groups.filter(g => Array.isArray(g.nodeIds) && g.nodeIds.some(id => nodeIdSet.has(id)))
          : []);
    const clonedAffectedGroups = deepClone(sourceGroups);

    record({
      type: 'REMOVE_NODES',
      description: `Remove ${clonedNodes.length} node(s)`,
      undo: () => {
        if (scriptStore.activeScript?.id !== targetScriptId) return;
        scriptStore.activeScript.nodes.push(...deepClone(clonedNodes));
        scriptStore.activeScript.edges.push(...deepClone(clonedEdges));
        if (clonedAffectedGroups.length > 0) {
          if (!Array.isArray(scriptStore.activeScript.groups)) {
            scriptStore.activeScript.groups = [];
          }
          clonedAffectedGroups.forEach(saved => {
            const idx = scriptStore.activeScript.groups.findIndex(g => g.id === saved.id);
            if (idx !== -1) {
              scriptStore.activeScript.groups[idx] = deepClone(saved);
            } else {
              scriptStore.activeScript.groups.push(deepClone(saved));
            }
          });
        }
        scheduleSave();
        restoreSelection(nodeIds);
      },
      redo: () => {
        if (scriptStore.activeScript?.id !== targetScriptId) return;
        scriptStore.activeScript.nodes = scriptStore.activeScript.nodes.filter(n => !nodeIdSet.has(n.id));
        scriptStore.activeScript.edges = scriptStore.activeScript.edges.filter(e => !edgeIdSet.has(e.id));
        if (Array.isArray(scriptStore.activeScript.groups)) {
          scriptStore.activeScript.groups = scriptStore.activeScript.groups
            .map(g => ({ ...g, nodeIds: g.nodeIds.filter(id => !nodeIdSet.has(id)) }))
            .filter(g => g.nodeIds.length > 0);
        }
        scheduleSave();
        restoreSelection([]);
      }
    });
  };

  const recordAddGroup = (group, removedFromOtherGroups = []) => {
    const targetScriptId = scriptStore.activeScript?.id;
    if (!targetScriptId || !group) return;
    const clonedGroup = deepClone(group);
    const memberSet = new Set(clonedGroup.nodeIds || []);
    const clonedPrevGroups = deepClone(removedFromOtherGroups);

    record({
      type: 'ADD_GROUP',
      description: `Add group ${clonedGroup.title || clonedGroup.id}`,
      undo: () => {
        if (scriptStore.activeScript?.id !== targetScriptId) return;
        if (!Array.isArray(scriptStore.activeScript.groups)) {
          scriptStore.activeScript.groups = [];
        }
        scriptStore.activeScript.groups = scriptStore.activeScript.groups.filter(g => g.id !== clonedGroup.id);
        clonedPrevGroups.forEach(prev => {
          const idx = scriptStore.activeScript.groups.findIndex(g => g.id === prev.id);
          if (idx !== -1) {
            scriptStore.activeScript.groups[idx] = deepClone(prev);
          } else {
            scriptStore.activeScript.groups.push(deepClone(prev));
          }
        });
        scheduleSave();
      },
      redo: () => {
        if (scriptStore.activeScript?.id !== targetScriptId) return;
        if (!Array.isArray(scriptStore.activeScript.groups)) {
          scriptStore.activeScript.groups = [];
        }
        scriptStore.activeScript.groups = scriptStore.activeScript.groups
          .filter(g => g.id !== clonedGroup.id)
          .map(g => ({ ...g, nodeIds: g.nodeIds.filter(id => !memberSet.has(id)) }))
          .filter(g => g.nodeIds.length > 0);
        scriptStore.activeScript.groups.push(deepClone(clonedGroup));
        scheduleSave();
      }
    });
  };

  const recordUpdateGroup = (groupId, oldPatch, newPatch) => {
    if (valuesEqual(oldPatch, newPatch)) return;
    const targetScriptId = scriptStore.activeScript?.id;
    if (!targetScriptId || !groupId) return;
    const oldCloned = deepClone(oldPatch);
    const newCloned = deepClone(newPatch);

    record({
      type: 'UPDATE_GROUP',
      description: `Update group ${groupId}`,
      undo: () => {
        if (scriptStore.activeScript?.id !== targetScriptId) return;
        const g = scriptStore.activeScript.groups?.find(item => item.id === groupId);
        if (g) Object.assign(g, deepClone(oldCloned));
        scheduleSave();
      },
      redo: () => {
        if (scriptStore.activeScript?.id !== targetScriptId) return;
        const g = scriptStore.activeScript.groups?.find(item => item.id === groupId);
        if (g) Object.assign(g, deepClone(newCloned));
        scheduleSave();
      }
    });
  };

  const recordRemoveGroup = (group) => {
    const targetScriptId = scriptStore.activeScript?.id;
    if (!targetScriptId || !group) return;
    const clonedGroup = deepClone(group);

    record({
      type: 'REMOVE_GROUP',
      description: `Remove group ${clonedGroup.title || clonedGroup.id}`,
      undo: () => {
        if (scriptStore.activeScript?.id !== targetScriptId) return;
        if (!Array.isArray(scriptStore.activeScript.groups)) {
          scriptStore.activeScript.groups = [];
        }
        if (!scriptStore.activeScript.groups.some(g => g.id === clonedGroup.id)) {
          scriptStore.activeScript.groups.push(deepClone(clonedGroup));
        }
        scheduleSave();
      },
      redo: () => {
        if (scriptStore.activeScript?.id !== targetScriptId) return;
        if (Array.isArray(scriptStore.activeScript.groups)) {
          scriptStore.activeScript.groups = scriptStore.activeScript.groups.filter(g => g.id !== clonedGroup.id);
        }
        scheduleSave();
      }
    });
  };

  const recordNodeDataChange = (nodeId, propPath, oldValue, newValue) => {
    if (valuesEqual(oldValue, newValue)) return;
    const targetScriptId = scriptStore.activeScript?.id;
    if (!targetScriptId) return;

    let transactionKey = null;
    let originalOldValue = oldValue;

    if (activeTransaction && activeTransaction.isContinuous) {
      transactionKey = `trans_${targetScriptId}_node_${nodeId}_${propPath}`;
      if (!(transactionKey in activeTransaction.initialValues)) {
        activeTransaction.initialValues[transactionKey] = oldValue;
      }
      originalOldValue = activeTransaction.initialValues[transactionKey];
    }

    const setDeepValue = (obj, path, val) => {
      const keys = path.split('.');
      const lastKey = keys.pop();
      const target = keys.reduce((o, k) => (o[k] = o[k] || {}), obj);
      target[lastKey] = val;
    };

    record({
      type: 'CHANGE_NODE_DATA',
      transactionKey,
      description: `Change ${propPath} on node ${nodeId}`,
      undo: () => {
        if (scriptStore.activeScript?.id !== targetScriptId) return;
        const node = findNode(nodeId);
        if (node) setDeepValue(node, propPath, deepClone(originalOldValue));
        scheduleSave();
        restoreSelection([nodeId]);
      },
      redo: () => {
        if (scriptStore.activeScript?.id !== targetScriptId) return;
        const node = findNode(nodeId);
        if (node) setDeepValue(node, propPath, deepClone(newValue));
        scheduleSave();
        restoreSelection([nodeId]);
      }
    });
  };

  const recordAddEdge = (edgeData, replacedEdge = null) => {
    const targetScriptId = scriptStore.activeScript?.id;
    if (!targetScriptId) return;

    const clonedEdge = deepClone(edgeData);
    const clonedReplaced = deepClone(replacedEdge);

    record({
      type: 'ADD_EDGE',
      description: `Connect edge ${clonedEdge.id}`,
      undo: () => {
        if (scriptStore.activeScript?.id !== targetScriptId) return;
        scriptStore.activeScript.edges = scriptStore.activeScript.edges.filter(e => e.id !== clonedEdge.id);
        if (clonedReplaced) {
          scriptStore.activeScript.edges.push(deepClone(clonedReplaced));
        }
        scheduleSave();
        restoreSelection([], clonedReplaced ? clonedReplaced.id : null);
      },
      redo: () => {
        if (scriptStore.activeScript?.id !== targetScriptId) return;
        if (clonedReplaced) {
          scriptStore.activeScript.edges = scriptStore.activeScript.edges.filter(e => e.id !== clonedReplaced.id);
        }
        scriptStore.activeScript.edges.push(deepClone(clonedEdge));
        scheduleSave();
        restoreSelection([], clonedEdge.id);
      }
    });
  };

  const recordRemoveEdge = (edgeData) => {
    const targetScriptId = scriptStore.activeScript?.id;
    if (!targetScriptId) return;

    const clonedEdge = deepClone(edgeData);

    record({
      type: 'REMOVE_EDGE',
      description: `Remove edge ${clonedEdge.id}`,
      undo: () => {
        if (scriptStore.activeScript?.id !== targetScriptId) return;
        scriptStore.activeScript.edges.push(deepClone(clonedEdge));
        scheduleSave();
        restoreSelection([], clonedEdge.id);
      },
      redo: () => {
        if (scriptStore.activeScript?.id !== targetScriptId) return;
        scriptStore.activeScript.edges = scriptStore.activeScript.edges.filter(e => e.id !== clonedEdge.id);
        scheduleSave();
        restoreSelection([]);
      }
    });
  };

  const recordEdgeModifierChange = (edgeId, oldModifier, newModifier) => {
    const targetScriptId = scriptStore.activeScript?.id;
    if (!targetScriptId) return;

    record({
      type: 'CHANGE_EDGE_MODIFIER',
      description: `Change modifier on edge ${edgeId}`,
      undo: () => {
        if (scriptStore.activeScript?.id !== targetScriptId) return;
        const edge = findEdge(edgeId);
        if (edge) edge.modifier = deepClone(oldModifier);
        scheduleSave();
        restoreSelection([], edgeId);
      },
      redo: () => {
        if (scriptStore.activeScript?.id !== targetScriptId) return;
        const edge = findEdge(edgeId);
        if (edge) edge.modifier = deepClone(newModifier);
        scheduleSave();
        restoreSelection([], edgeId);
      }
    });
  };

  const recordPortChange = (nodeId, actionType, portData, portType = 'input', connectedEdges = []) => {
    const targetScriptId = scriptStore.activeScript?.id;
    if (!targetScriptId) return;

    const clonedPort = deepClone(portData);
    const clonedEdges = deepClone(connectedEdges);
    const key = portType === 'input' ? 'inputs' : 'outputs';

    record({
      type: `${actionType}_PORT`,
      description: `${actionType} port ${clonedPort.id} on node ${nodeId}`,
      undo: () => {
        if (scriptStore.activeScript?.id !== targetScriptId) return;
        const node = findNode(nodeId);
        if (!node) return;

        if (actionType === 'ADD') {
          node[key] = node[key].filter(p => p.id !== clonedPort.id);
        } else {
          node[key].push(deepClone(clonedPort));
          scriptStore.activeScript.edges.push(...deepClone(clonedEdges));
        }
        scheduleSave();
        restoreSelection([nodeId]);
      },
      redo: () => {
        if (scriptStore.activeScript?.id !== targetScriptId) return;
        const node = findNode(nodeId);
        if (!node) return;

        if (actionType === 'ADD') {
          node[key].push(deepClone(clonedPort));
        } else {
          node[key] = node[key].filter(p => p.id !== clonedPort.id);
          const edgeIdSet = new Set(clonedEdges.map(e => e.id));
          scriptStore.activeScript.edges = scriptStore.activeScript.edges.filter(e => !edgeIdSet.has(e.id));
        }
        scheduleSave();
        restoreSelection([nodeId]);
      }
    });
  };

  const recordBulkUpdateGroups = (previousGroups, nextGroups, description = 'Update groups') => {
    const targetScriptId = scriptStore.activeScript?.id;
    if (!targetScriptId) return;
    const prevCloned = deepClone(Array.isArray(previousGroups) ? previousGroups : []);
    const nextCloned = deepClone(Array.isArray(nextGroups) ? nextGroups : []);

    record({
      type: 'BULK_UPDATE_GROUPS',
      description,
      undo: () => {
        if (scriptStore.activeScript?.id !== targetScriptId) return;
        scriptStore.activeScript.groups = deepClone(prevCloned);
        scheduleSave();
      },
      redo: () => {
        if (scriptStore.activeScript?.id !== targetScriptId) return;
        scriptStore.activeScript.groups = deepClone(nextCloned);
        scheduleSave();
      }
    });
  };

  const recordLocalVariableChange = (oldVariables, newVariables, transactionKey = null) => {
    const targetScriptId = scriptStore.activeScript?.id;
    if (!targetScriptId) return;

    const oldCloned = deepClone(oldVariables);
    const newCloned = deepClone(newVariables);

    let finalTransactionKey = transactionKey;
    let originalOldCloned = oldCloned;

    if (activeTransaction && activeTransaction.isContinuous) {
      finalTransactionKey = transactionKey || `trans_${targetScriptId}_local_vars`;
      if (!(finalTransactionKey in activeTransaction.initialValues)) {
        activeTransaction.initialValues[finalTransactionKey] = oldCloned;
      }
      originalOldCloned = activeTransaction.initialValues[finalTransactionKey];
    }

    record({
      type: 'CHANGE_LOCAL_VARIABLES',
      transactionKey: finalTransactionKey,
      description: 'Change local variables list',
      undo: () => {
        if (scriptStore.activeScript?.id !== targetScriptId) return;
        scriptStore.activeScript.localVariables = deepClone(originalOldCloned);
        scheduleSave();
      },
      redo: () => {
        if (scriptStore.activeScript?.id !== targetScriptId) return;
        scriptStore.activeScript.localVariables = deepClone(newCloned);
        scheduleSave();
      }
    });
  };

  const recordOverrideNodes = (oldNodes, oldEdges, newNodes, newEdges, description = 'Override Nodes') => {
    const targetScriptId = scriptStore.activeScript?.id;
    if (!targetScriptId) return;

    const oldNodesCloned = deepClone(oldNodes);
    const oldEdgesCloned = deepClone(oldEdges);
    const newNodesCloned = deepClone(newNodes);
    const newEdgesCloned = deepClone(newEdges);

    record({
      type: 'OVERRIDE_NODES',
      description,
      undo: () => {
        if (scriptStore.activeScript?.id !== targetScriptId) return;
        scriptStore.activeScript.nodes = deepClone(oldNodesCloned);
        scriptStore.activeScript.edges = deepClone(oldEdgesCloned);
        scheduleSave();
      },
      redo: () => {
        if (scriptStore.activeScript?.id !== targetScriptId) return;
        scriptStore.activeScript.nodes = deepClone(newNodesCloned);
        scriptStore.activeScript.edges = deepClone(newEdgesCloned);
        scheduleSave();
      }
    });
  };

  const recordPasteGraph = (pastedNodes, pastedEdges = [], pastedGroups = []) => {
    const targetScriptId = scriptStore.activeScript?.id;
    if (!targetScriptId || !Array.isArray(pastedNodes) || pastedNodes.length === 0) return;

    const clonedNodes = deepClone(pastedNodes);
    const clonedEdges = deepClone(pastedEdges);
    const clonedGroups = deepClone(pastedGroups);
    const nodeIds = clonedNodes.map(n => n.id);
    const nodeIdSet = new Set(nodeIds);
    const edgeIdSet = new Set(clonedEdges.map(e => e.id));
    const groupIdSet = new Set(clonedGroups.map(g => g.id));

    record({
      type: 'PASTE_GRAPH',
      description: `Paste ${clonedNodes.length} node(s)`,
      undo: () => {
        if (scriptStore.activeScript?.id !== targetScriptId) return;
        scriptStore.activeScript.nodes = scriptStore.activeScript.nodes.filter(n => !nodeIdSet.has(n.id));
        if (edgeIdSet.size > 0) {
          scriptStore.activeScript.edges = scriptStore.activeScript.edges.filter(e => !edgeIdSet.has(e.id));
        }
        if (groupIdSet.size > 0 && Array.isArray(scriptStore.activeScript.groups)) {
          scriptStore.activeScript.groups = scriptStore.activeScript.groups.filter(g => !groupIdSet.has(g.id));
        }
        scheduleSave();
        restoreSelection([]);
      },
      redo: () => {
        if (scriptStore.activeScript?.id !== targetScriptId) return;
        scriptStore.activeScript.nodes.push(...deepClone(clonedNodes));
        if (clonedEdges.length > 0) {
          scriptStore.activeScript.edges.push(...deepClone(clonedEdges));
        }
        if (clonedGroups.length > 0) {
          if (!Array.isArray(scriptStore.activeScript.groups)) {
            scriptStore.activeScript.groups = [];
          }
          scriptStore.activeScript.groups.push(...deepClone(clonedGroups));
        }
        scheduleSave();
        restoreSelection(nodeIds);
        if (clonedGroups.length > 0 && scriptStore.setSelectedGroupIds) {
          scriptStore.setSelectedGroupIds(clonedGroups.map(g => g.id));
        }
      }
    });
  };

  return {
    startTransaction,
    endTransactionWithDelay,
    recordMoveNodes,
    recordAddNode,
    recordPasteGraph,
    recordRemoveNodes,
    recordAddGroup,
    recordUpdateGroup,
    recordRemoveGroup,
    recordBulkUpdateGroups,
    recordNodeDataChange,
    recordAddEdge,
    recordRemoveEdge,
    recordEdgeModifierChange,
    recordPortChange,
    recordLocalVariableChange,
    recordOverrideNodes,
    undo,
    redo,
    logHistory
  };
}