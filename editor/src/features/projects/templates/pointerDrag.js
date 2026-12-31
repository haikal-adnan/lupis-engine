import {
  GREYBOX_COLORS,
  createShapeEntity,
  createTextEntity,
  createBackgroundEntity,
  createSceneTemplate,
  createNodeFromBlueprint,
  createEdge,
  createVisualGroup,
  createScriptTemplate,
  createProjectPayload
} from './templateHelpers.js';

export function buildPointerDragTemplate({ projectId, projectName, description = '' }) {
  const ts = Date.now();
  const sceneId = 'scene_main_' + ts;
  const dragScriptId = 'script_draggableItem_' + ts;
  const zoneScriptId = 'script_dropZone_' + ts;

  const interact = createNodeFromBlueprint('mouseEntityInteract', {
    position: { x: 48, y: 48 },
    rootData: { execInMode: 'onTick' },
    values: { targetEntity: 'self', useRaycast: true, useColliderBounds: false }
  });
  const setDragTrue = createNodeFromBlueprint('variableSet', {
    position: { x: 336, y: 48 },
    rootData: {
      scope: 'Local',
      variableId: 'isDragging',
      items: [{ variableId: 'isDragging', value: true, dataType: 'boolean' }]
    },
    values: { value: true }
  });
  const tintActive = createNodeFromBlueprint('setShape', {
    position: { x: 624, y: 48 },
    addInputs: ['color'],
    values: { targetEntity: 'self', color: '#1d4ed8' }
  });
  const guardRelease = createNodeFromBlueprint('logicBranch', {
    position: { x: 336, y: 144 },
    rootData: {
      valueModes: { condition: 'variable' },
      variableBindings: { condition: 'isDragging' }
    }
  });
  const setDragFalse = createNodeFromBlueprint('variableSet', {
    position: { x: 624, y: 144 },
    rootData: {
      scope: 'Local',
      variableId: 'isDragging',
      items: [{ variableId: 'isDragging', value: false, dataType: 'boolean' }]
    },
    values: { value: false }
  });
  const tintIdle = createNodeFromBlueprint('setShape', {
    position: { x: 912, y: 144 },
    addInputs: ['color'],
    values: { targetEntity: 'self', color: GREYBOX_COLORS.player }
  });

  const branchFollow = createNodeFromBlueprint('logicBranch', {
    position: { x: 336, y: 312 },
    rootData: {
      execInMode: 'onTick',
      valueModes: { condition: 'variable' },
      variableBindings: { condition: 'isDragging' }
    }
  });
  const pointerPos = createNodeFromBlueprint('getPointerPosition', { position: { x: 336, y: 408 } });
  const setPos = createNodeFromBlueprint('setTransform', {
    position: { x: 624, y: 312 },
    addInputs: ['x', 'y'],
    values: { targetEntity: 'self' }
  });

  const releasePointer = createNodeFromBlueprint('getPointerPosition', { position: { x: 48, y: 576 } });
  const snapX = createNodeFromBlueprint('snapValue', { position: { x: 336, y: 576 }, values: { value: 0, step: 64 } });
  const snapY = createNodeFromBlueprint('snapValue', { position: { x: 336, y: 768 }, values: { value: 0, step: 64 } });
  const setSnapVars = createNodeFromBlueprint('variableSet', {
    position: { x: 624, y: 576 },
    rootData: {
      scope: 'Local',
      variableId: 'snapX',
      items: [
        { variableId: 'snapX', value: 0, dataType: 'number' },
        { variableId: 'snapY', value: 0, dataType: 'number' }
      ]
    }
  });
  const tweenSnap = createNodeFromBlueprint('tweenMoveTo', {
    position: { x: 912, y: 576 },
    rootData: {
      valueModes: { x: 'variable', y: 'variable' },
      variableBindings: { x: 'snapX', y: 'snapY' }
    },
    values: { targetEntity: 'self', x: 0, y: 0, duration: 0.12 }
  });
  const updateSnapHud = createNodeFromBlueprint('setText', {
    position: { x: 1200, y: 576 },
    addInputs: ['value'],
    values: { targetEntity: 'statusText', value: 'Snapped: ({local(snapX)}, {local(snapY)})' }
  });

  const dropTrigger = createNodeFromBlueprint('triggerZone', {
    position: { x: 48, y: 840 },
    rootData: { execInMode: 'onTick' },
    values: { targetEntity: 'self', tag: 'Draggable' }
  });
  const zoneOn = createNodeFromBlueprint('setShape', {
    position: { x: 336, y: 840 },
    addInputs: ['opacity'],
    values: { targetEntity: 'self', opacity: 1 }
  });
  const hudPlaced = createNodeFromBlueprint('setText', {
    position: { x: 624, y: 840 },
    addInputs: ['value'],
    values: { targetEntity: 'statusText', value: 'Placed in Drop Zone' }
  });
  const zoneOff = createNodeFromBlueprint('setShape', {
    position: { x: 336, y: 936 },
    addInputs: ['opacity'],
    values: { targetEntity: 'self', opacity: 0.5 }
  });

  const dragScript = createScriptTemplate({
    id: dragScriptId,
    projectId,
    scriptId: 'draggableItemScript',
    type: 'component',
    localVariables: [
      { id: 'isDragging', name: 'isDragging', type: 'boolean', isExposed: true, defaultValue: false },
      { id: 'snapX', name: 'snapX', type: 'number', isExposed: true, defaultValue: 0 },
      { id: 'snapY', name: 'snapY', type: 'number', isExposed: true, defaultValue: 0 }
    ],
    nodes: [
      interact, setDragTrue, tintActive, guardRelease, setDragFalse, tintIdle,
      branchFollow, pointerPos, setPos,
      releasePointer, snapX, snapY, tweenSnap, setSnapVars, updateSnapHud
    ],
    edges: [
      createEdge(interact.id, 'onDown', setDragTrue.id, 'execIn'),
      createEdge(setDragTrue.id, 'execOut', tintActive.id, 'execIn'),
      createEdge(interact.id, 'onUp', guardRelease.id, 'execIn'),
      createEdge(guardRelease.id, 'onTrue', setDragFalse.id, 'execIn'),
      createEdge(setDragFalse.id, 'execOut', tintIdle.id, 'execIn'),

      createEdge(branchFollow.id, 'onTrue', setPos.id, 'execIn'),
      createEdge(pointerPos.id, 'worldX', setPos.id, 'x'),
      createEdge(pointerPos.id, 'worldY', setPos.id, 'y'),

      createEdge(tintIdle.id, 'execOut', setSnapVars.id, 'execIn'),
      createEdge(releasePointer.id, 'worldX', snapX.id, 'value'),
      createEdge(releasePointer.id, 'worldY', snapY.id, 'value'),
      createEdge(snapX.id, 'result', setSnapVars.id, 'value'),
      createEdge(snapY.id, 'result', setSnapVars.id, 'value1'),
      createEdge(setSnapVars.id, 'execOut', tweenSnap.id, 'execIn'),
      createEdge(tweenSnap.id, 'execOut', updateSnapHud.id, 'execIn')
    ],
    groups: [
      createVisualGroup({ title: 'Pointer Interact', nodeIds: [interact.id, setDragTrue.id, tintActive.id, guardRelease.id, setDragFalse.id, tintIdle.id], collapsed: true }),
      createVisualGroup({ title: 'Follow Pointer', nodeIds: [branchFollow.id, pointerPos.id, setPos.id], collapsed: true }),
      createVisualGroup({ title: 'Snap on Release', nodeIds: [releasePointer.id, snapX.id, snapY.id, tweenSnap.id, setSnapVars.id, updateSnapHud.id], collapsed: true })
    ]
  });

  const zoneScript = createScriptTemplate({
    id: zoneScriptId,
    projectId,
    scriptId: 'dropZoneScript',
    type: 'component',
    localVariables: [],
    nodes: [dropTrigger, zoneOn, hudPlaced, zoneOff],
    edges: [
      createEdge(dropTrigger.id, 'onEnter', zoneOn.id, 'execIn'),
      createEdge(zoneOn.id, 'execOut', hudPlaced.id, 'execIn'),
      createEdge(dropTrigger.id, 'onExit', zoneOff.id, 'execIn')
    ],
    groups: [
      createVisualGroup({ title: 'Drop Zone Detection', nodeIds: [dropTrigger.id, zoneOn.id, hudPlaced.id, zoneOff.id], collapsed: true })
    ]
  });

  const makeDraggableBox = (id, sId, parentId, x, y) =>
    createShapeEntity({
      id,
      scriptId: sId,
      type: 'world',
      layerId: 'layer_world_items',
      parentId,
      x,
      y,
      width: 64,
      height: 64,
      zIndex: 2,
      color: GREYBOX_COLORS.player,
      tags: ['Draggable'],
      components: {
        Collider: { data: [{ type: 'trigger', width: 64, height: 64, enabled: true }] },
        ScriptController: { data: [{ assetId: dragScriptId, active: true }] }
      }
    });

  const entities = [
    createBackgroundEntity({ type: 'world', layerId: 'layer_world_bg' }),
    createShapeEntity({
      id: 'entDraggableGroup',
      scriptId: 'draggableGroup',
      type: 'world',
      layerId: 'layer_world_items',
      x: 0,
      y: 0,
      width: 16,
      height: 16,
      opacity: 0,
      fillOpacity: 0
    }),
    makeDraggableBox('entDragBox1', 'dragBox1', 'entDraggableGroup', 640, 448),
    makeDraggableBox('entDragBox2', 'dragBox2', 'entDraggableGroup', 640, 640),
    createShapeEntity({
      id: 'entDropZone',
      scriptId: 'dropZone',
      type: 'world',
      layerId: 'layer_world_zones',
      x: 1280,
      y: 540,
      width: 192,
      height: 192,
      zIndex: 1,
      color: GREYBOX_COLORS.goal,
      opacity: 0.5,
      fillOpacity: 0.2,
      outlineWidth: 2,
      outlineColor: GREYBOX_COLORS.goal,
      tags: ['dropZone'],
      components: {
        Collider: { data: [{ type: 'trigger', width: 192, height: 192, enabled: true }] },
        ScriptController: { data: [{ assetId: zoneScriptId, active: true }] }
      }
    }),
    createTextEntity({
      id: 'entDropLabel',
      scriptId: 'dropLabel',
      type: 'world',
      layerId: 'layer_world_zones',
      parentId: 'entDropZone',
      x: 0,
      y: -124,
      width: 220,
      height: 32,
      value: 'Drop Zone',
      fontSize: 18,
      color: GREYBOX_COLORS.goal,
      align: 'center'
    }),
    createShapeEntity({
      id: 'entHudGroup',
      scriptId: 'hudGroup',
      type: 'ui',
      layerId: 'layer_ui_hud',
      x: 0,
      y: 0,
      width: 16,
      height: 16,
      opacity: 0,
      fillOpacity: 0
    }),
    createTextEntity({
      id: 'entStatusText',
      scriptId: 'statusText',
      type: 'ui',
      layerId: 'layer_ui_hud',
      parentId: 'entHudGroup',
      x: 0,
      y: -460,
      width: 480,
      height: 36,
      value: 'Drag box to Drop Zone',
      fontSize: 22,
      color: GREYBOX_COLORS.text,
      align: 'center'
    })
  ];

  const mainScene = createSceneTemplate(
    {
      id: sceneId,
      scriptId: 'mainScene',
      settings: { backgroundColor: GREYBOX_COLORS.background },
      layersWorld: [
        { id: 'layer_world_bg', scriptId: 'bgLayer', zIndex: -10, visible: true, locked: false },
        { id: 'layer_world_zones', scriptId: 'zonesLayer', zIndex: 0, visible: true, locked: false },
        { id: 'layer_world_items', scriptId: 'itemsLayer', zIndex: 1, visible: true, locked: false }
      ],
      layersUI: [
        { id: 'layer_ui_hud', scriptId: 'hudLayer', zIndex: 0, visible: true, locked: false }
      ],
      entities
    },
    projectId
  );

  return createProjectPayload({
    projectId,
    projectName,
    description,
    settings: { initialSceneId: sceneId },
    tags: ['Untagged', 'Draggable', 'dropZone'],
    scenes: [mainScene],
    prefabs: [],
    scripts: [dragScript, zoneScript],
    folders: []
  });
}
