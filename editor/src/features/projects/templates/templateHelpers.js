import { entitySchema, sceneSchema } from '@scenes/scenes.js';
import { prefabSchema } from '@prefabs/prefabSchema.js';
import {
  scriptSchema,
  createScriptNode,
  createScriptEdge,
  createScriptGroup
} from '@scripts/scriptSchema.js';
import { findBlueprintByType } from '@nodes/library/blueprints/index.js';
import { DEFAULT_RUNTIME_RESOURCES } from '@core/Schema/resourceSettings.js';
import { GenerateUUID } from '@utils/utils.js';
import {
  estimateNodeHeight,
  GROUP_NODE_WIDTH,
  computeCollapsedCardBounds
} from '@nodes/graph/composables/useGroupFrames.js';

export const GREYBOX_COLORS = Object.freeze({
  background: '#f8fafc',
  player: '#2563eb',
  solid: '#64748b',
  oneWay: '#94a3b8',
  hazard: '#dc2626',
  enemy: '#dc2626',
  goal: '#16a34a',
  collectible: '#d97706',
  uiPanel: '#ffffff',
  uiTrack: '#e2e8f0',
  uiOutline: '#cbd5e1',
  text: '#0f172a',
  textOnAccent: '#ffffff'
});

const clone = (value) => JSON.parse(JSON.stringify(value));

export const snapGrid = (value, min = 48) => {
  const snapped = Math.round(Number(value || 0) / 24) * 24;
  return Math.max(min, snapped);
};

export const createShapeEntity = ({
  id,
  scriptId,
  type = 'world',
  layerId,
  x = 0,
  y = 0,
  width = 100,
  height = 100,
  rotation = 0,
  scaleX = 1,
  scaleY = 1,
  anchorX = 0.5,
  anchorY = 0.5,
  pivotX = 0.5,
  pivotY = 0.5,
  zIndex = 0,
  orderIndex = 0,
  parentId = null,
  tags = [],
  tag,
  shapeType = 'rectangle',
  color = GREYBOX_COLORS.solid,
  opacity = 1,
  isFilled = true,
  fillOpacity = 1,
  outlineWidth = 0,
  outlineColor = GREYBOX_COLORS.uiOutline,
  outlineOpacity = 1,
  elements,
  components = {},
  active = true,
  visible = true
} = {}) => {
  const isUI = type === 'ui';
  const transformKey = isUI ? 'UITransform' : 'Transform';
  const transformData = {
    x,
    y,
    width,
    height,
    rotation,
    scaleX,
    scaleY,
    pivotX,
    pivotY,
    ...(isUI ? { anchorX, anchorY } : {}),
    ...(components[transformKey] || {})
  };

  const shapeElements = Array.isArray(elements)
    ? clone(elements)
    : (shapeType === 'circle' || shapeType === 'ellipse'
      ? (() => {
          const prefix = id || scriptId || 'circle';
          const pCenter = `${prefix}Center`;
          const pEdge = `${prefix}Edge`;
          return [
            { id: pCenter, type: 'point', x: 0, y: 0, size: 6, enabled: true },
            { id: pEdge, type: 'point', x: 50, y: 0, size: 6, enabled: true },
            { id: `${prefix}Circle`, type: 'circle', pCenter, pEdge, segments: 32, enabled: true }
          ];
        })()
      : undefined);

  const shapeData = {
    type: shapeType,
    opacity,
    isFilled,
    color,
    fillOpacity,
    outlineWidth,
    outlineColor,
    outlineOpacity,
    ...(shapeElements ? { elements: shapeElements } : {}),
    ...(components.ShapeRenderer || {})
  };

  return entitySchema({
    id,
    scriptId,
    type,
    layerId: layerId || (isUI ? 'layer_ui_default' : 'layer_world_default'),
    x,
    y,
    zIndex,
    orderIndex,
    parentId,
    tags,
    tag,
    active,
    visible,
    components: {
      ...components,
      [transformKey]: transformData,
      ShapeRenderer: shapeData
    }
  });
};

export const createTextEntity = ({
  id,
  scriptId,
  type = 'ui',
  layerId,
  x = 0,
  y = 0,
  width = 240,
  height = 40,
  rotation = 0,
  anchorX = 0.5,
  anchorY = 0.5,
  pivotX = 0.5,
  pivotY = 0.5,
  zIndex = 1,
  orderIndex = 0,
  parentId = null,
  tags = [],
  tag,
  value = 'Text',
  fontSize = 24,
  color = GREYBOX_COLORS.text,
  opacity = 1,
  align = 'left',
  alignLine = 'top',
  autoLine = true,
  maxLine = 1,
  overflow = 'wrap',
  components = {},
  active = true,
  visible = true
} = {}) => {
  const isUI = type === 'ui';
  const transformKey = isUI ? 'UITransform' : 'Transform';
  const transformData = {
    x,
    y,
    width,
    height,
    rotation,
    pivotX,
    pivotY,
    ...(isUI ? { anchorX, anchorY } : {}),
    ...(components[transformKey] || {})
  };

  const textData = {
    value,
    mode: 'static',
    assetId: null,
    fontSize,
    color,
    opacity,
    align,
    alignLine,
    autoLine,
    maxLine,
    overflow,
    ...(components.TextRenderer || {})
  };

  return entitySchema({
    id,
    scriptId,
    type,
    layerId: layerId || (isUI ? 'layer_ui_default' : 'layer_world_default'),
    x,
    y,
    zIndex,
    orderIndex,
    parentId,
    tags,
    tag,
    active,
    visible,
    components: {
      ...components,
      [transformKey]: transformData,
      TextRenderer: textData
    }
  });
};

export const createPrefabTemplate = (config = {}) => prefabSchema(config);

export const createSceneTemplate = (config = {}, projectId = null) => sceneSchema(config, projectId);

export const createBackgroundEntity = ({
  id = 'entBg',
  scriptId = 'bgCanvas',
  type = 'world',
  layerId,
  color = GREYBOX_COLORS.background,
  zIndex = -10
} = {}) => {
  const isUI = type === 'ui';
  return createShapeEntity({
    id,
    scriptId,
    type,
    layerId,
    x: isUI ? 0 : 960,
    y: isUI ? 0 : 540,
    width: 1920,
    height: 1080,
    pivotX: 0.5,
    pivotY: 0.5,
    ...(isUI ? { anchorX: 0.5, anchorY: 0.5 } : {}),
    zIndex,
    color
  });
};

const resolvePropertyPort = (propertyOptions, portId) => {
  const opt = Array.isArray(propertyOptions)
    ? propertyOptions.find((item) => item.value === portId || item.id === portId)
    : null;

  if (!opt) {
    throw new Error(`Unknown dynamic property port '${portId}'`);
  }

  return {
    id: opt.value || opt.id,
    dataType: opt.type || opt.dataType || 'any',
    color: opt.color || '#B0BEC5',
    defaultValue: opt.defaultValue ?? null
  };
};

export const createNodeFromBlueprint = (type, options = {}) => {
  if (type === 'customScript') {
    throw new Error('Custom script nodes are forbidden in built-in templates');
  }

  const blueprint = findBlueprintByType(type);
  if (!blueprint) {
    throw new Error(`Unknown blueprint node type: '${type}'`);
  }

  const defaultData = blueprint.defaultData || blueprint;
  const rawData = defaultData.data ? clone(defaultData.data) : {};
  const propertyOptions = Array.isArray(rawData.propertyOptions) ? rawData.propertyOptions : [];

  const inputs = Array.isArray(defaultData.inputs) ? clone(defaultData.inputs) : [];
  const outputs = Array.isArray(defaultData.outputs) ? clone(defaultData.outputs) : [];

  if (Array.isArray(options.addInputs)) {
    for (const portId of options.addInputs) {
      if (!inputs.some((p) => p.id === portId)) {
        inputs.push(resolvePropertyPort(propertyOptions, portId));
      }
    }
  }

  if (Array.isArray(options.addOutputs)) {
    for (const portId of options.addOutputs) {
      if (!outputs.some((p) => p.id === portId)) {
        outputs.push(resolvePropertyPort(propertyOptions, portId));
      }
    }
  }

  const baseValues = rawData.values && typeof rawData.values === 'object' ? rawData.values : {};
  const mergedData = {
    ...rawData,
    ...(options.rootData ? clone(options.rootData) : {}),
    values: {
      ...baseValues,
      ...(options.values ? clone(options.values) : {})
    }
  };

  const baseSettings = defaultData.settings ? clone(defaultData.settings) : {};
  const position = {
    x: snapGrid(options.position?.x ?? 48),
    y: snapGrid(options.position?.y ?? 48)
  };

  if (
    (type === 'variableGet' || type === 'variableSet') &&
    !options.rootData?.code &&
    Array.isArray(mergedData.items) &&
    mergedData.items.some((it) => it?.variableId)
  ) {
    const typeColors = {
      number: '#64B5F6',
      string: '#F48FB1',
      boolean: '#E57373',
      list: '#4DD0E1',
      map: '#FF8A65',
      any: '#B0BEC5'
    };
    const isGet = type === 'variableGet';
    const scope = String(mergedData.scope || 'Local').toLowerCase() === 'global' ? 'Global' : 'Local';
    const fnName = isGet
      ? (scope === 'Global' ? 'getGlobal' : 'getLocal')
      : (scope === 'Global' ? 'setGlobal' : 'setLocal');
    const nextInputs = isGet ? [] : [{ id: 'execIn', dataType: 'execution', color: '#FFFFFF' }];
    const nextOutputs = isGet ? [] : [{ id: 'execOut', dataType: 'execution', color: '#FFFFFF' }];
    const lines = [];

    mergedData.items.forEach((it, idx) => {
      const dataType = String(it?.dataType || 'any').toLowerCase();
      const color = typeColors[dataType] || '#B0BEC5';
      const varKey = it?.variableId;
      if (isGet) {
        const outId = idx === 0 ? 'value' : `value${idx}`;
        nextOutputs.push({ id: outId, label: varKey || `Var ${idx + 1}`, dataType, color });
        lines.push(varKey ? `outputs.${outId} = context.${fnName}('${varKey}');` : `outputs.${outId} = null;`);
      } else {
        const inId = idx === 0 ? 'value' : `value${idx}`;
        const outId = idx === 0 ? 'valueOut' : `valueOut${idx}`;
        nextInputs.push({ id: inId, label: varKey || `Var ${idx + 1}`, dataType, color });
        nextOutputs.push({ id: outId, label: varKey || `Var ${idx + 1}`, dataType, color });
        if (mergedData.values[inId] === undefined && it?.value !== undefined && it?.value !== null) {
          mergedData.values[inId] = it.value;
        }
        lines.push(`const val${idx} = inputs.${inId};`);
        if (varKey) lines.push(`context.${fnName}('${varKey}', val${idx});`);
        lines.push(`outputs.${outId} = val${idx};`);
      }
    });

    if (!isGet) lines.push('outputs.execOut = true;');
    lines.push('return;');
    inputs.splice(0, inputs.length, ...nextInputs);
    outputs.splice(0, outputs.length, ...nextOutputs);
    mergedData.code = lines.join('\n');
  }

  return createScriptNode({
    id: options.id || GenerateUUID(),
    type: blueprint.type || type,
    role: options.role || defaultData.role,
    dynamicMode: options.dynamicMode || blueprint.dynamicMode || defaultData.dynamicMode || 'none',
    position,
    settings: {
      headerTitle: options.headerTitle || baseSettings.headerTitle || blueprint.label || type,
      description: options.description || baseSettings.description || blueprint.description || '',
      headerColor: baseSettings.headerColor || '#424242',
      category: baseSettings.category || 'General',
      visibleDataFields: Array.isArray(baseSettings.visibleDataFields) ? baseSettings.visibleDataFields : []
    },
    inputs,
    outputs,
    data: mergedData
  });
};

export const createEdge = (source, sourceHandle, target, targetHandle, modifier = {}) =>
  createScriptEdge({
    source,
    sourceHandle,
    target,
    targetHandle,
    modifier
  });

export const createVisualGroup = ({
  id,
  title,
  nodeIds = [],
  color = '#52525b',
  collapsed = true
} = {}) =>
  createScriptGroup({
    id,
    title,
    nodeIds,
    color,
    collapsed
  });

const normalizeTemplateScriptLayout = (nodes = [], groups = []) => {
  if (!Array.isArray(nodes) || nodes.length === 0) {
    return;
  }

  const nodeById = new Map(nodes.map((n) => [n.id, n]));
  const groupedIds = new Set();
  const gapX = 48;
  const gapY = 36;
  const colPitchX = 264; // 220px collapsed card + 44px gap (matches experiment games)
  const rowGapY = 24;
  const maxCols = 3;

  const items = [];
  for (const group of (groups || [])) {
    const members = (group.nodeIds || []).map((id) => nodeById.get(id)).filter(Boolean);
    if (members.length === 0) continue;
    members.forEach((n) => groupedIds.add(n.id));
    items.push({ kind: 'group', group, members });
  }
  for (const node of nodes) {
    if (!groupedIds.has(node.id)) {
      items.push({ kind: 'node', members: [node] });
    }
  }

  let col = 0;
  let rowY = 48; // card.y = rowY - 48 => 0
  let rowMaxH = 0;

  const resolveIntraGroupOverlaps = (members, baseX, baseY) => {
    let minX = Infinity;
    let minY = Infinity;
    for (const node of members) {
      if (node.position.x < minX) minX = node.position.x;
      if (node.position.y < minY) minY = node.position.y;
    }

    for (const node of members) {
      node.position.x = snapGrid(baseX + (node.position.x - minX));
      node.position.y = snapGrid(baseY + (node.position.y - minY));
    }

    if (members.length <= 1) return;

    members.sort((a, b) => (a.position.y - b.position.y) || (a.position.x - b.position.x));
    const placed = [];
    for (const node of members) {
      const h = estimateNodeHeight(node);
      let y = node.position.y;
      let moved = true;
      while (moved) {
        moved = false;
        for (const p of placed) {
          const overlapX = node.position.x < p.x + GROUP_NODE_WIDTH + gapX && node.position.x + GROUP_NODE_WIDTH + gapX > p.x;
          const overlapY = y < p.y + p.h + gapY && y + h + gapY > p.y;
          if (overlapX && overlapY) {
            y = snapGrid(p.y + p.h + gapY);
            moved = true;
          }
        }
      }
      node.position.y = y;
      placed.push({ x: node.position.x, y, h });
    }
  };

  for (const item of items) {
    const slotX = snapGrid(48 + col * colPitchX);
    const slotY = snapGrid(rowY);

    resolveIntraGroupOverlaps(item.members, slotX, slotY);

    const itemH = item.kind === 'group'
      ? (computeCollapsedCardBounds(item.group, item.members)?.h || 96)
      : estimateNodeHeight(item.members[0]) + 48;

    if (itemH > rowMaxH) rowMaxH = itemH;

    col++;
    if (col >= maxCols) {
      col = 0;
      rowY = snapGrid(rowY + rowMaxH + rowGapY);
      rowMaxH = 0;
    }
  }
};

export const createScriptTemplate = (config = {}) => {
  const script = scriptSchema({
    ...config,
    localVariables: (config.localVariables || []).map((v) => ({ ...v, isExposed: true }))
  });
  script.groups = (script.groups || []).filter((g) => Array.isArray(g.nodeIds) && g.nodeIds.length > 1);
  normalizeTemplateScriptLayout(script.nodes, script.groups);
  return script;
};

export const createProjectPayload = ({
  projectId,
  projectName,
  description = '',
  settings = {},
  tags = ['Untagged'],
  globalVariables = [],
  scenes = [],
  prefabs = [],
  scripts = [],
  folders = []
} = {}) => {
  const now = new Date().toISOString();
  const initialSceneId = settings.initialSceneId || scenes[0]?.id || null;

  const project = {
    id: projectId,
    projectId,
    name: projectName,
    gameTitle: '',
    description,
    version: '1.0.0',
    appIcon: null,
    createdAt: now,
    updatedAt: now,
    settings: {
      initialSceneId,
      tickRate: 60,
      autoSave: { enabled: false, interval: 10 },
      grid: { visible: false, snap: true, width: 32, height: 32, color: '#cbd5e1', opacity: 0.5 },
      debug: { active: true, position: 'top-right', width: 360, height: 220, maxLogs: 50 },
      world: { active: true, visible: true },
      colliders: { solid: true, trigger: true, hitbox: true, hurtbox: true },
      codeEditor: { zoom: 100 },
      defaultFilterMode: 'pixelated',
      ...settings,
      ui: {
        width: 1920,
        height: 1080,
        showUIBorder: true,
        active: true,
        visible: true,
        smartGuides: true,
        ...(settings.ui || {})
      },
      camera: {
        x: 960,
        y: 540,
        zoom: 1,
        lerp: 0.1,
        ...(settings.camera || {})
      },
      audio: {
        master: { volume: 100, isMute: false, ...(settings.audio?.master || {}) },
        background: { volume: 100, isMute: false, ...(settings.audio?.background || {}) },
        sfx: { volume: 100, isMute: false, ...(settings.audio?.sfx || {}) },
        voice: { volume: 100, isMute: false, ...(settings.audio?.voice || {}) }
      },
      resources: {
        ...DEFAULT_RUNTIME_RESOURCES,
        ...(settings.resources || {})
      }
    },
    globalVariables: globalVariables.map((v) => ({ ...v, isExposed: true })),
    tags,
    scenes: scenes.map((s) => s.id)
  };

  return {
    project,
    scenes,
    prefabs,
    scripts,
    assets: [],
    folders
  };
};
