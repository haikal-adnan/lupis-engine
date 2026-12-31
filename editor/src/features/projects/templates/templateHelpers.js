import { entitySchema, sceneSchema } from '@scenes/scenes.js';
import { prefabSchema } from '@prefabs/prefabSchema.js';
import {
  scriptSchema,
  createScriptNode,
  createScriptEdge,
  createScriptGroup
} from '@scripts/scriptSchema.js';
import { findBlueprintByType } from '@nodes/library/blueprints/index.js';
import { GenerateUUID } from '@utils/utils.js';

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
  collapsed = false
} = {}) =>
  createScriptGroup({
    id,
    title,
    nodeIds,
    color,
    collapsed
  });

export const createScriptTemplate = (config = {}) => scriptSchema(config);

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
    description,
    createdAt: now,
    updatedAt: now,
    settings: {
      initialSceneId,
      tickRate: 60,
      grid: { visible: false, snap: true, width: 32, height: 32, color: '#cbd5e1', opacity: 0.5 },
      debug: { active: true, position: 'top-right', width: 360, height: 220, maxLogs: 50 },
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
      }
    },
    globalVariables,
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
