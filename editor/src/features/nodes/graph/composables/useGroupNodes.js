import { GenerateUUID } from '@utils/utils.js';

const GRID_SIZE = 24;
const snap = (val) => Math.round(val / GRID_SIZE) * GRID_SIZE;

function shortenLabel(text, max = 20) {
  const clean = String(text || '').trim();
  if (clean.length <= max) return clean;
  return clean.slice(0, max - 1) + '…';
}

function findPort(node, portId, side) {
  const list = side === 'output' ? node?.outputs : node?.inputs;
  return Array.isArray(list) ? list.find(p => p.id === portId) : null;
}

function sortExecFirst(ports) {
  const exec = [];
  const data = [];
  for (const p of ports) {
    if (String(p.dataType || '').toLowerCase() === 'execution') {
      exec.push(p);
    } else {
      data.push(p);
    }
  }
  return [...exec, ...data];
}

// Collapses selected nodes into a single groupNode holding their subgraph and boundary maps
export function groupNodesInGraph(nodes, edges, selectedIds, title = 'Group') {
  const safeNodes = Array.isArray(nodes) ? nodes : [];
  const safeEdges = Array.isArray(edges) ? edges : [];
  const selectedSet = new Set(Array.isArray(selectedIds) ? selectedIds : []);

  const selectedNodes = safeNodes.filter(n => selectedSet.has(n.id));
  if (selectedNodes.length < 2) {
    return { ok: false, error: 'Select at least 2 nodes to group.' };
  }

  if (selectedNodes.some(n => (n.role || '') === 'event')) {
    return { ok: false, error: 'Event nodes cannot be grouped.' };
  }

  const nodeMap = new Map(safeNodes.map(n => [n.id, n]));
  const remainingNodes = safeNodes.filter(n => !selectedSet.has(n.id));

  const internalEdges = [];
  const incomingEdges = [];
  const outgoingEdges = [];
  const untouchedEdges = [];

  for (const edge of safeEdges) {
    const srcIn = selectedSet.has(edge.source);
    const dstIn = selectedSet.has(edge.target);
    if (srcIn && dstIn) internalEdges.push(edge);
    else if (!srcIn && dstIn) incomingEdges.push(edge);
    else if (srcIn && !dstIn) outgoingEdges.push(edge);
    else untouchedEdges.push(edge);
  }

  const groupId = `group_${GenerateUUID()}`;
  const inputPorts = [];
  const outputPorts = [];
  const inputMap = {};
  const outputMap = {};
  const newBoundaryEdges = [];

  // Deduplicate incoming edges by external source pin (+ modifier) to reduce fan-in cables
  const incomingByKey = new Map();
  for (const edge of incomingEdges) {
    const modKey = edge.modifier && Object.keys(edge.modifier).length > 0
      ? JSON.stringify(edge.modifier)
      : '';
    const key = `${edge.source}:${edge.sourceHandle}:${modKey}`;
    if (!incomingByKey.has(key)) {
      incomingByKey.set(key, []);
    }
    incomingByKey.get(key).push(edge);
  }

  let inIdx = 0;
  for (const group of incomingByKey.values()) {
    const first = group[0];
    const extNode = nodeMap.get(first.source);
    const intNode = nodeMap.get(first.target);
    const extPort = findPort(extNode, first.sourceHandle, 'output');
    const intPort = findPort(intNode, first.targetHandle, 'input');

    const portId = `in_${inIdx++}`;
    const dataType = extPort?.dataType || intPort?.dataType || 'any';
    const color = extPort?.color || intPort?.color || '#B0BEC5';
    const label = group.length === 1
      ? shortenLabel(intPort?.label || intPort?.id || portId)
      : shortenLabel(extPort?.label || extPort?.id || portId);

    inputPorts.push({ id: portId, label, dataType, color, enabled: true, defaultValue: null });
    inputMap[portId] = group.map(e => ({ nodeId: e.target, portId: e.targetHandle }));

    newBoundaryEdges.push({
      id: `e_${GenerateUUID()}`,
      source: first.source,
      sourceHandle: first.sourceHandle,
      target: groupId,
      targetHandle: portId,
      modifier: first.modifier ? { ...first.modifier } : {}
    });
  }

  // Deduplicate outgoing edges by internal source pin to reduce fan-out cables
  const outgoingByKey = new Map();
  for (const edge of outgoingEdges) {
    const key = `${edge.source}:${edge.sourceHandle}`;
    if (!outgoingByKey.has(key)) {
      outgoingByKey.set(key, []);
    }
    outgoingByKey.get(key).push(edge);
  }

  let outIdx = 0;
  for (const group of outgoingByKey.values()) {
    const first = group[0];
    const intNode = nodeMap.get(first.source);
    const intPort = findPort(intNode, first.sourceHandle, 'output');

    const portId = `out_${outIdx++}`;
    const dataType = intPort?.dataType || 'any';
    const color = intPort?.color || '#B0BEC5';
    const label = shortenLabel(intPort?.label || intPort?.id || portId);

    outputPorts.push({ id: portId, label, dataType, color, enabled: true, defaultValue: null });
    outputMap[portId] = { nodeId: first.source, portId: first.sourceHandle };

    for (const e of group) {
      newBoundaryEdges.push({
        id: e.id || `e_${GenerateUUID()}`,
        source: groupId,
        sourceHandle: portId,
        target: e.target,
        targetHandle: e.targetHandle,
        modifier: e.modifier ? { ...e.modifier } : {}
      });
    }
  }

  const orderedInputs = sortExecFirst(inputPorts);
  const orderedOutputs = sortExecFirst(outputPorts);

  const hasExecPort = [...orderedInputs, ...orderedOutputs].some(
    p => String(p.dataType || '').toLowerCase() === 'execution'
  );
  const hasActionChild = selectedNodes.some(n => n.role === 'action');
  const role = (hasExecPort || hasActionChild) ? 'action' : 'pure';

  const avgX = selectedNodes.reduce((sum, n) => sum + (n.position?.x || 0), 0) / selectedNodes.length;
  const avgY = selectedNodes.reduce((sum, n) => sum + (n.position?.y || 0), 0) / selectedNodes.length;

  const groupNode = {
    id: groupId,
    type: 'groupNode',
    role,
    dynamicMode: 'none',
    position: { x: snap(avgX), y: snap(avgY) },
    settings: {
      headerTitle: String(title || 'Group').trim() || 'Group',
      description: '',
      headerColor: '#52525b',
      category: 'Group',
      visibleDataFields: []
    },
    inputs: orderedInputs,
    outputs: orderedOutputs,
    data: {
      values: {},
      code: '',
      subgraph: {
        nodes: JSON.parse(JSON.stringify(selectedNodes)),
        edges: JSON.parse(JSON.stringify(internalEdges)),
        inputMap,
        outputMap
      }
    }
  };

  return {
    ok: true,
    groupNode,
    nodes: [...remainingNodes, groupNode],
    edges: [...untouchedEdges, ...newBoundaryEdges]
  };
}

// Expands a groupNode back into its constituent nodes and reconnects boundary wires
export function ungroupNodeInGraph(nodes, edges, groupNodeId) {
  const safeNodes = Array.isArray(nodes) ? nodes : [];
  const safeEdges = Array.isArray(edges) ? edges : [];

  const groupNode = safeNodes.find(n => n.id === groupNodeId);
  if (!groupNode || groupNode.type !== 'groupNode' || !groupNode.data?.subgraph) {
    return { ok: false, error: 'Selected node is not a group node.' };
  }

  const sub = groupNode.data.subgraph;
  const subNodes = Array.isArray(sub.nodes) ? JSON.parse(JSON.stringify(sub.nodes)) : [];
  const subEdges = Array.isArray(sub.edges) ? JSON.parse(JSON.stringify(sub.edges)) : [];
  const inputMap = sub.inputMap || {};
  const outputMap = sub.outputMap || {};

  // Shift restored nodes so their centroid matches the groupNode's current position
  if (subNodes.length > 0) {
    const oldAvgX = subNodes.reduce((sum, n) => sum + (n.position?.x || 0), 0) / subNodes.length;
    const oldAvgY = subNodes.reduce((sum, n) => sum + (n.position?.y || 0), 0) / subNodes.length;
    const dx = snap((groupNode.position?.x || 0) - oldAvgX);
    const dy = snap((groupNode.position?.y || 0) - oldAvgY);
    for (const n of subNodes) {
      n.position = {
        x: (n.position?.x || 0) + dx,
        y: (n.position?.y || 0) + dy
      };
    }
  }

  const remainingNodes = safeNodes.filter(n => n.id !== groupNodeId);
  const restoredEdges = [];

  for (const edge of safeEdges) {
    const isIncoming = edge.target === groupNodeId;
    const isOutgoing = edge.source === groupNodeId;

    if (!isIncoming && !isOutgoing) {
      restoredEdges.push(edge);
      continue;
    }

    if (isIncoming) {
      const targets = Array.isArray(inputMap[edge.targetHandle]) ? inputMap[edge.targetHandle] : [];
      targets.forEach((t, idx) => {
        restoredEdges.push({
          ...edge,
          id: idx === 0 ? edge.id : `e_${GenerateUUID()}`,
          target: t.nodeId,
          targetHandle: t.portId
        });
      });
    } else if (isOutgoing) {
      const src = outputMap[edge.sourceHandle];
      if (!src) continue;
      restoredEdges.push({
        ...edge,
        source: src.nodeId,
        sourceHandle: src.portId
      });
    }
  }

  return {
    ok: true,
    restoredNodeIds: subNodes.map(n => n.id),
    nodes: [...remainingNodes, ...subNodes],
    edges: [...restoredEdges, ...subEdges]
  };
}
