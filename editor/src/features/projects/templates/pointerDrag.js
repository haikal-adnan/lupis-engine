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
  const sceneId = 'scene_main_' + Date.now();
  const scriptId = 'script_draggableItem_' + Date.now();

  const interact = createNodeFromBlueprint('mouseEntityInteract', {
    position: { x: 48, y: 48 },
    rootData: { execInMode: 'onTick' },
    values: { targetEntity: 'self', useRaycast: true, useColliderBounds: true }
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
  const setDragFalse = createNodeFromBlueprint('variableSet', {
    position: { x: 336, y: 144 },
    rootData: {
      scope: 'Local',
      variableId: 'isDragging',
      items: [{ variableId: 'isDragging', value: false, dataType: 'boolean' }]
    },
    values: { value: false }
  });
  const tintIdle = createNodeFromBlueprint('setShape', {
    position: { x: 624, y: 144 },
    addInputs: ['color'],
    values: { targetEntity: 'self', color: GREYBOX_COLORS.player }
  });

  const getDragging = createNodeFromBlueprint('variableGet', {
    position: { x: 48, y: 312 },
    rootData: {
      scope: 'Local',
      variableId: 'isDragging',
      items: [{ variableId: 'isDragging', value: false, dataType: 'boolean' }]
    }
  });
  const branchFollow = createNodeFromBlueprint('logicBranch', {
    position: { x: 336, y: 312 },
    rootData: { execInMode: 'onTick' }
  });
  const pointerPos = createNodeFromBlueprint('getPointerPosition', { position: { x: 336, y: 408 } });
  const setPos = createNodeFromBlueprint('setTransform', {
    position: { x: 624, y: 312 },
    addInputs: ['x', 'y'],
    values: { targetEntity: 'self' }
  });

  const releasePointer = createNodeFromBlueprint('getPointerPosition', { position: { x: 48, y: 576 } });
  const snapX = createNodeFromBlueprint('snapValue', { position: { x: 336, y: 576 }, values: { value: 0, step: 64 } });
  const snapY = createNodeFromBlueprint('snapValue', { position: { x: 336, y: 672 }, values: { value: 0, step: 64 } });
  const tweenSnap = createNodeFromBlueprint('tweenMoveTo', {
    position: { x: 624, y: 576 },
    values: { targetEntity: 'self', x: 0, y: 0, duration: 0.12 }
  });
  const fmtSnap = createNodeFromBlueprint('stringFormat', {
    position: { x: 624, y: 672 },
    values: { format: 'Snapped: ({v0}, {v1})' }
  });
  const updateSnapHud = createNodeFromBlueprint('setText', {
    position: { x: 912, y: 576 },
    addInputs: ['value'],
    values: { targetEntity: 'statusText' }
  });

  const dropTrigger = createNodeFromBlueprint('triggerZone', {
    position: { x: 48, y: 840 },
    rootData: { execInMode: 'onTick' },
    values: { targetEntity: 'self', tag: 'dropZone' }
  });
  const zoneOn = createNodeFromBlueprint('setShape', {
    position: { x: 336, y: 840 },
    addInputs: ['opacity'],
    values: { targetEntity: 'dropZone', opacity: 1 }
  });
  const hudPlaced = createNodeFromBlueprint('setText', {
    position: { x: 624, y: 840 },
    addInputs: ['value'],
    values: { targetEntity: 'statusText', value: 'Placed in Drop Zone' }
  });
  const zoneOff = createNodeFromBlueprint('setShape', {
    position: { x: 336, y: 936 },
    addInputs: ['opacity'],
    values: { targetEntity: 'dropZone', opacity: 0.5 }
  });

  const script = createScriptTemplate({
    id: scriptId,
    projectId,
    scriptId: 'draggableItemScript',
    type: 'component',
    localVariables: [
      { id: 'isDragging', name: 'isDragging', type: 'boolean', isExposed: false, defaultValue: false }
    ],
    nodes: [
      interact, setDragTrue, tintActive, setDragFalse, tintIdle,
      getDragging, branchFollow, pointerPos, setPos,
      releasePointer, snapX, snapY, tweenSnap, fmtSnap, updateSnapHud,
      dropTrigger, zoneOn, hudPlaced, zoneOff
    ],
    edges: [
      createEdge(interact.id, 'onDown', setDragTrue.id, 'execIn'),
      createEdge(setDragTrue.id, 'execOut', tintActive.id, 'execIn'),
      createEdge(interact.id, 'onUp', setDragFalse.id, 'execIn'),
      createEdge(setDragFalse.id, 'execOut', tintIdle.id, 'execIn'),

      createEdge(getDragging.id, 'value', branchFollow.id, 'condition'),
      createEdge(branchFollow.id, 'onTrue', setPos.id, 'execIn'),
      createEdge(pointerPos.id, 'worldX', setPos.id, 'x'),
      createEdge(pointerPos.id, 'worldY', setPos.id, 'y'),

      createEdge(tintIdle.id, 'execOut', tweenSnap.id, 'execIn'),
      createEdge(releasePointer.id, 'worldX', snapX.id, 'value'),
      createEdge(releasePointer.id, 'worldY', snapY.id, 'value'),
      createEdge(snapX.id, 'result', tweenSnap.id, 'x'),
      createEdge(snapY.id, 'result', tweenSnap.id, 'y'),
      createEdge(snapX.id, 'result', fmtSnap.id, 'v0'),
      createEdge(snapY.id, 'result', fmtSnap.id, 'v1'),
      createEdge(tweenSnap.id, 'execOut', updateSnapHud.id, 'execIn'),
      createEdge(fmtSnap.id, 'result', updateSnapHud.id, 'value'),

      createEdge(dropTrigger.id, 'onEnter', zoneOn.id, 'execIn'),
      createEdge(zoneOn.id, 'execOut', hudPlaced.id, 'execIn'),
      createEdge(dropTrigger.id, 'onExit', zoneOff.id, 'execIn')
    ],
    groups: [
      createVisualGroup({ title: 'Pointer Interact', nodeIds: [interact.id, setDragTrue.id, tintActive.id, setDragFalse.id, tintIdle.id], collapsed: false }),
      createVisualGroup({ title: 'Follow Pointer', nodeIds: [getDragging.id, branchFollow.id, pointerPos.id, setPos.id], collapsed: false }),
      createVisualGroup({ title: 'Snap on Release', nodeIds: [releasePointer.id, snapX.id, snapY.id, tweenSnap.id, fmtSnap.id, updateSnapHud.id], collapsed: false }),
      createVisualGroup({ title: 'Drop Zone Detection', nodeIds: [dropTrigger.id, zoneOn.id, hudPlaced.id, zoneOff.id], collapsed: false })
    ]
  });

  const makeDraggableBox = (id, sId, x, y) =>
    createShapeEntity({
      id,
      scriptId: sId,
      type: 'world',
      x,
      y,
      width: 64,
      height: 64,
      zIndex: 2,
      color: GREYBOX_COLORS.player,
      tags: ['Draggable'],
      components: {
        Collider: { data: [{ type: 'trigger', width: 64, height: 64, enabled: true }] },
        ScriptController: { data: [{ assetId: scriptId, active: true }] }
      }
    });

  const entities = [
    createBackgroundEntity({ type: 'world' }),
    makeDraggableBox('entDragBox1', 'dragBox1', 640, 448),
    makeDraggableBox('entDragBox2', 'dragBox2', 640, 640),
    createShapeEntity({
      id: 'entDropZone',
      scriptId: 'dropZone',
      type: 'world',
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
        Collider: { data: [{ type: 'trigger', width: 192, height: 192, enabled: true }] }
      }
    }),
    createTextEntity({
      id: 'entDropLabel',
      scriptId: 'dropLabel',
      type: 'world',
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
    createTextEntity({
      id: 'entStatusText',
      scriptId: 'statusText',
      type: 'ui',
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
      layersWorld: [{ id: 'layer_world_default', scriptId: 'worldLayer', visible: true, locked: false }],
      layersUI: [{ id: 'layer_ui_default', scriptId: 'uiLayer', visible: true, locked: false }],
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
    scripts: [script],
    folders: []
  });
}
