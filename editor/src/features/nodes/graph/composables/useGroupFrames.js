export const GROUP_NODE_WIDTH = 200;
export const GROUP_HEADER_HEIGHT = 32;
export const GROUP_PADDING_X = 20;
export const GROUP_PADDING_TOP = 16;
export const GROUP_PADDING_BOTTOM = 20;

export function estimateNodeHeight(node) {
  const inputCount = node?.inputs?.length || 0;
  const outputCount = node?.outputs?.length || 0;
  const maxPorts = Math.max(inputCount, outputCount);
  const portArea = 12 + (maxPorts * 24);
  const visibleFields = node?.settings?.visibleDataFields || [];
  const variableArea = visibleFields.length > 0 ? (visibleFields.length * 30) + 10 : 12;
  return 32 + portArea + variableArea;
}

function getNode(nodeSource, nodeId) {
  if (!nodeSource) return null;
  if (nodeSource instanceof Map) return nodeSource.get(nodeId) || null;
  if (Array.isArray(nodeSource)) return nodeSource.find(n => n?.id === nodeId) || null;
  return nodeSource[nodeId] || null;
}

// Computes visual frame bounds around existing member nodes (accounting for active drag delta)
export function computeGroupBounds(group, nodeSource, options = {}) {
  const memberIds = Array.isArray(group?.nodeIds) ? group.nodeIds : [];
  if (memberIds.length === 0) return null;

  const padX = options.paddingX ?? GROUP_PADDING_X;
  const padTop = options.paddingTop ?? GROUP_PADDING_TOP;
  const padBottom = options.paddingBottom ?? GROUP_PADDING_BOTTOM;
  const headerHeight = options.headerHeight ?? GROUP_HEADER_HEIGHT;
  const nodeWidth = options.nodeWidth ?? GROUP_NODE_WIDTH;
  const getHeight = typeof options.getNodeHeight === 'function' ? options.getNodeHeight : estimateNodeHeight;
  const dragDelta = options.dragDelta || null;
  const selectedSet = options.selectedNodeIdSet || null;

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let memberCount = 0;

  for (let i = 0; i < memberIds.length; i++) {
    const id = memberIds[i];
    const node = getNode(nodeSource, id);
    if (!node) continue;

    const isDraggingMember = dragDelta && selectedSet && selectedSet.has(id);
    const nx = (Number(node.position?.x) || 0) + (isDraggingMember ? (dragDelta.x || 0) : 0);
    const ny = (Number(node.position?.y) || 0) + (isDraggingMember ? (dragDelta.y || 0) : 0);
    const nh = getHeight(node);

    if (nx < minX) minX = nx;
    if (ny < minY) minY = ny;
    if (nx + nodeWidth > maxX) maxX = nx + nodeWidth;
    if (ny + nh > maxY) maxY = ny + nh;
    memberCount++;
  }

  if (memberCount === 0) return null;

  return {
    x: minX - padX,
    y: minY - padTop - headerHeight,
    w: (maxX - minX) + padX * 2,
    h: (maxY - minY) + padTop + padBottom + headerHeight,
    headerHeight,
    memberCount
  };
}

export function findGroupForNode(groups, nodeId) {
  if (!Array.isArray(groups) || !nodeId) return null;
  return groups.find(g => Array.isArray(g?.nodeIds) && g.nodeIds.includes(nodeId)) || null;
}

export const COLLAPSED_CARD_WIDTH = 220;
export const COLLAPSED_TRIGGER_LINE_HEIGHT = 16;

// Derives concise unique trigger labels from member nodes (events and execInMode auto-triggers)
export function summarizeGroupTriggers(group, nodeSource) {
  const memberIds = Array.isArray(group?.nodeIds) ? group.nodeIds : [];
  const seen = new Set();
  const triggers = [];

  const pushUnique = (label) => {
    const clean = String(label || '').trim();
    if (!clean || seen.has(clean)) return;
    seen.add(clean);
    triggers.push(clean);
  };

  for (let i = 0; i < memberIds.length; i++) {
    const node = getNode(nodeSource, memberIds[i]);
    if (!node) continue;

    if (node.role === 'event') {
      pushUnique(node.settings?.headerTitle || node.type || 'event');
      continue;
    }

    const mode = node.data?.execInMode;
    if (!mode || mode === 'wire' || mode === 'none' || mode === 'default') continue;

    if (mode === 'onSignal') {
      const isVar = node.data?.valueModes?.execInSignal === 'variable';
      const sig = isVar
        ? (node.data?.variableBindings?.execInSignal || 'var')
        : (node.data?.execInSignal || '');
      pushUnique(sig ? `onSignal: ${sig}` : 'onSignal');
    } else {
      pushUnique(mode);
    }
  }

  return triggers;
}

// Computes compact card bounds anchored at the group's top-left when collapsed
export function computeCollapsedCardBounds(group, nodeSource, options = {}) {
  const memberIds = Array.isArray(group?.nodeIds) ? group.nodeIds : [];
  if (memberIds.length === 0) return null;

  const padX = options.paddingX ?? GROUP_PADDING_X;
  const padTop = options.paddingTop ?? GROUP_PADDING_TOP;
  const headerHeight = options.headerHeight ?? GROUP_HEADER_HEIGHT;
  const cardWidth = options.cardWidth ?? COLLAPSED_CARD_WIDTH;
  const dragDelta = options.dragDelta || null;
  const selectedSet = options.selectedNodeIdSet || null;

  let minX = Infinity;
  let minY = Infinity;
  let memberCount = 0;

  for (let i = 0; i < memberIds.length; i++) {
    const id = memberIds[i];
    const node = getNode(nodeSource, id);
    if (!node) continue;
    const isDraggingMember = dragDelta && selectedSet && selectedSet.has(id);
    const nx = (Number(node.position?.x) || 0) + (isDraggingMember ? (dragDelta.x || 0) : 0);
    const ny = (Number(node.position?.y) || 0) + (isDraggingMember ? (dragDelta.y || 0) : 0);
    if (nx < minX) minX = nx;
    if (ny < minY) minY = ny;
    memberCount++;
  }

  if (memberCount === 0) return null;

  const triggers = summarizeGroupTriggers(group, nodeSource);
  const shownTriggerCount = Math.min(triggers.length, 4);
  const extraLine = triggers.length > 4 ? COLLAPSED_TRIGGER_LINE_HEIGHT : 0;
  const bodyHeight = 28 + (shownTriggerCount * COLLAPSED_TRIGGER_LINE_HEIGHT) + extraLine;

  return {
    x: minX - padX,
    y: minY - padTop - headerHeight,
    w: cardWidth,
    h: headerHeight + bodyHeight,
    headerHeight,
    memberCount,
    triggers
  };
}
