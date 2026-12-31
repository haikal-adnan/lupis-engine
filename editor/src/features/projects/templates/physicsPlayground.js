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

export function buildPhysicsPlaygroundTemplate({ projectId, projectName, description = '' }) {
  const ts = Date.now();
  const sceneId = 'scene_main_' + ts;
  const moveScriptId = 'script_probeMovement_' + ts;
  const sensorScriptId = 'script_sensorMonitor_' + ts;

  const axis = createNodeFromBlueprint('calculateAxis2d', {
    position: { x: 48, y: 48 },
    rootData: { execInMode: 'onTick' },
    values: { upKey: 'w', downKey: 's', rightKey: 'd', leftKey: 'a' }
  });
  const moveNode = createNodeFromBlueprint('moveAndSlide', {
    position: { x: 336, y: 48 },
    values: { targetEntity: 'self', velocityX: 0, velocityY: 0, oneWayTag: '' }
  });
  const keyJump = createNodeFromBlueprint('getKeyState', { position: { x: 48, y: 144 }, values: { key: 'space', mode: 'justPressed' } });
  const branchImpulse = createNodeFromBlueprint('logicBranch', { position: { x: 336, y: 144 }, rootData: { execInMode: 'onTick' } });
  const impulse = createNodeFromBlueprint('applyImpulse', {
    position: { x: 624, y: 144 },
    values: { targetEntity: 'self', impulseX: 0, impulseY: -520, useMass: false }
  });

  const probeTransform = createNodeFromBlueprint('getTransform', {
    position: { x: 48, y: 648 },
    addOutputs: ['x', 'y'],
    values: { targetEntity: 'self' }
  });
  const overlapTransform = createNodeFromBlueprint('getTransform', {
    position: { x: 48, y: 840 },
    addOutputs: ['x', 'y'],
    values: { targetEntity: 'self' }
  });
  const radiusQuery = createNodeFromBlueprint('findEntitiesInRadius', {
    position: { x: 336, y: 648 },
    values: { originX: 0, originY: 0, radius: 220, tag: 'Target' }
  });
  const overlapQuery = createNodeFromBlueprint('overlapArea', {
    position: { x: 336, y: 840 },
    values: { originX: 0, originY: 0, shape: 'circle', width: 64, height: 64, radius: 160, tag: 'Target', excludeEntity: 'self' }
  });
  const raycast = createNodeFromBlueprint('raycast2D', {
    position: { x: 336, y: 312 },
    rootData: { execInMode: 'onTick' },
    values: {
      sourceEntity: 'self',
      useEntityOrigin: true,
      originX: 0,
      originY: 0,
      dirX: 1,
      dirY: 0,
      distance: 360,
      stepSize: 12,
      targetTag: 'Target'
    }
  });
  const setSensorVars = createNodeFromBlueprint('variableSet', {
    position: { x: 624, y: 312 },
    rootData: {
      scope: 'Local',
      variableId: 'rayHit',
      items: [
        { variableId: 'rayHit', value: false, dataType: 'boolean' },
        { variableId: 'nearbyCount', value: 0, dataType: 'number' }
      ]
    }
  });
  const hudSensorSet = createNodeFromBlueprint('setText', {
    position: { x: 912, y: 312 },
    addInputs: ['value'],
    values: { targetEntity: 'hudSensor', value: 'Ray: {local(rayHit)} | Nearby: {local(nearbyCount)} | Delivered: {global(deliveredCount)}/2' }
  });
  const branchOverlap = createNodeFromBlueprint('logicBranch', { position: { x: 624, y: 840 }, rootData: { execInMode: 'onTick' } });
  const probeColorHit = createNodeFromBlueprint('setShape', {
    position: { x: 912, y: 744 },
    addInputs: ['color'],
    values: { targetEntity: 'probe', color: GREYBOX_COLORS.goal }
  });
  const probeColorIdle = createNodeFromBlueprint('setShape', {
    position: { x: 912, y: 912 },
    addInputs: ['color'],
    values: { targetEntity: 'probe', color: GREYBOX_COLORS.player }
  });

  const zoneTrigger = createNodeFromBlueprint('triggerZone', {
    position: { x: 48, y: 720 },
    rootData: { execInMode: 'onTick' },
    values: { targetEntity: 'self', tag: 'SensorZone' }
  });
  const zoneEnterShape = createNodeFromBlueprint('setShape', {
    position: { x: 336, y: 720 },
    addInputs: ['opacity'],
    values: { targetEntity: 'sensorZone', opacity: 1 }
  });
  const zoneExitShape = createNodeFromBlueprint('setShape', {
    position: { x: 336, y: 816 },
    addInputs: ['opacity'],
    values: { targetEntity: 'sensorZone', opacity: 0.4 }
  });
  const solidHit = createNodeFromBlueprint('solidCollision', {
    position: { x: 624, y: 720 },
    rootData: { execInMode: 'onTick' },
    values: { targetEntity: 'self', tag: 'Solid' }
  });
  const hitShake = createNodeFromBlueprint('actionShakeTransform', {
    position: { x: 912, y: 720 },
    values: { targetEntity: 'probe', intensity: 4, duration: 0.1 }
  });

  // Carry Target on touch, Follow player, Drop with E
  const targetPickupTrigger = createNodeFromBlueprint('triggerZone', {
    position: { x: 48, y: 960 },
    rootData: { execInMode: 'onTick' },
    values: { targetEntity: 'self', tag: 'Target' }
  });
  const setCandidate = createNodeFromBlueprint('variableSet', {
    position: { x: 336, y: 960 },
    rootData: {
      scope: 'Local',
      variableId: 'touchedTarget',
      items: [{ variableId: 'touchedTarget', value: '', dataType: 'string' }]
    }
  });
  const cmpHandsEmpty = createNodeFromBlueprint('logicCompare', {
    position: { x: 336, y: 1104 },
    rootData: {
      valueModes: { a: 'variable' },
      variableBindings: { a: 'carriedTarget' }
    },
    values: { a: '', b: '', compare: 'equal' }
  });
  const branchPickup = createNodeFromBlueprint('logicBranch', { position: { x: 624, y: 960 } });
  const setCarried = createNodeFromBlueprint('variableSet', {
    position: { x: 912, y: 960 },
    rootData: {
      scope: 'Global',
      variableId: 'carriedTarget',
      items: [{ variableId: 'carriedTarget', value: '', dataType: 'string' }],
      valueModes: { value: 'variable' },
      variableBindings: { value: 'touchedTarget' }
    }
  });

  const cmpCarrying = createNodeFromBlueprint('logicCompare', {
    position: { x: 48, y: 1272 },
    rootData: {
      valueModes: { a: 'variable' },
      variableBindings: { a: 'carriedTarget' }
    },
    values: { a: '', b: '', compare: 'not_equal' }
  });
  const branchFollow = createNodeFromBlueprint('logicBranch', {
    position: { x: 336, y: 1272 },
    rootData: { execInMode: 'onTick' }
  });
  const carrySelfPos = createNodeFromBlueprint('getTransform', {
    position: { x: 336, y: 1416 },
    addOutputs: ['x', 'y'],
    values: { targetEntity: 'self' }
  });
  const setCarriedPos = createNodeFromBlueprint('setTransform', {
    position: { x: 624, y: 1272 },
    rootData: {
      valueModes: { targetEntity: 'variable' },
      variableBindings: { targetEntity: 'carriedTarget' }
    },
    addInputs: ['x', 'y'],
    values: { targetEntity: '' }
  });

  const keyDrop = createNodeFromBlueprint('getKeyState', { position: { x: 48, y: 1560 }, values: { key: 'e', mode: 'justPressed' } });
  const branchDrop = createNodeFromBlueprint('logicBranch', { position: { x: 336, y: 1560 }, rootData: { execInMode: 'onTick' } });
  const clearCarried = createNodeFromBlueprint('variableSet', {
    position: { x: 624, y: 1560 },
    rootData: {
      scope: 'Global',
      variableId: 'carriedTarget',
      items: [{ variableId: 'carriedTarget', value: '', dataType: 'string' }]
    },
    values: { value: '' }
  });

  const moveScript = createScriptTemplate({
    id: moveScriptId,
    projectId,
    scriptId: 'probeMovementScript',
    type: 'component',
    localVariables: [
      { id: 'touchedTarget', name: 'touchedTarget', type: 'string', isExposed: true, defaultValue: '' }
    ],
    nodes: [
      axis, moveNode, keyJump, branchImpulse, impulse,
      targetPickupTrigger, setCandidate, cmpHandsEmpty, branchPickup, setCarried,
      cmpCarrying, branchFollow, carrySelfPos, setCarriedPos,
      keyDrop, branchDrop, clearCarried
    ],
    edges: [
      createEdge(axis.id, 'execOut', moveNode.id, 'execIn'),
      createEdge(axis.id, 'axisX', moveNode.id, 'velocityX', { type: 'multiply', value: 280 }),
      createEdge(keyJump.id, 'isDown', branchImpulse.id, 'condition'),
      createEdge(branchImpulse.id, 'onTrue', impulse.id, 'execIn'),

      createEdge(targetPickupTrigger.id, 'onEnter', setCandidate.id, 'execIn'),
      createEdge(targetPickupTrigger.id, 'otherEntity', setCandidate.id, 'value'),
      createEdge(setCandidate.id, 'execOut', branchPickup.id, 'execIn'),
      createEdge(cmpHandsEmpty.id, 'result', branchPickup.id, 'condition'),
      createEdge(branchPickup.id, 'onTrue', setCarried.id, 'execIn'),

      createEdge(cmpCarrying.id, 'result', branchFollow.id, 'condition'),
      createEdge(branchFollow.id, 'onTrue', setCarriedPos.id, 'execIn'),
      createEdge(carrySelfPos.id, 'x', setCarriedPos.id, 'x'),
      createEdge(carrySelfPos.id, 'y', setCarriedPos.id, 'y', { type: 'subtract', value: 44 }),

      createEdge(keyDrop.id, 'isDown', branchDrop.id, 'condition'),
      createEdge(branchDrop.id, 'onTrue', clearCarried.id, 'execIn')
    ],
    groups: [
      createVisualGroup({ title: 'Movement & Impulse', nodeIds: [axis.id, moveNode.id, keyJump.id, branchImpulse.id, impulse.id], collapsed: true }),
      createVisualGroup({
        title: 'Carry & Drop Target',
        nodeIds: [
          targetPickupTrigger.id, setCandidate.id, cmpHandsEmpty.id, branchPickup.id, setCarried.id,
          cmpCarrying.id, branchFollow.id, carrySelfPos.id, setCarriedPos.id,
          keyDrop.id, branchDrop.id, clearCarried.id
        ],
        collapsed: true
      })
    ]
  });

  // Sensor zone counts delivered targets; when all 2 are inside (and dropped), open gate
  const sensorBoxQuery = createNodeFromBlueprint('overlapArea', {
    position: { x: 48, y: 960 },
    values: { originX: 500, originY: 800, shape: 'box', width: 200, height: 160, radius: 100, tag: 'Target', excludeEntity: 'self' }
  });
  const setDelivered = createNodeFromBlueprint('variableSet', {
    position: { x: 336, y: 960 },
    rootData: {
      execInMode: 'onTick',
      scope: 'Global',
      variableId: 'deliveredCount',
      items: [{ variableId: 'deliveredCount', value: 0, dataType: 'number' }]
    }
  });
  const cmpAllDelivered = createNodeFromBlueprint('logicCompare', {
    position: { x: 336, y: 1104 },
    rootData: {
      valueModes: { a: 'variable' },
      variableBindings: { a: 'deliveredCount' }
    },
    values: { a: 0, b: 2, compare: 'greater_equal' }
  });
  const notGateOpen = createNodeFromBlueprint('logicNot', {
    position: { x: 336, y: 1272 },
    rootData: {
      valueModes: { value: 'variable' },
      variableBindings: { value: 'gateOpen' }
    }
  });
  const cmpDropDone = createNodeFromBlueprint('logicCompare', {
    position: { x: 336, y: 1392 },
    rootData: {
      valueModes: { a: 'variable' },
      variableBindings: { a: 'carriedTarget' }
    },
    values: { a: '', b: '', compare: 'equal' }
  });
  const canOpenAnd1 = createNodeFromBlueprint('logicAnd', { position: { x: 624, y: 1152 } });
  const canOpenAnd2 = createNodeFromBlueprint('logicAnd', { position: { x: 912, y: 1248 } });
  const branchOpenGate = createNodeFromBlueprint('logicBranch', { position: { x: 1200, y: 960 } });
  const openGateCollider = createNodeFromBlueprint('manageCollider', {
    position: { x: 1488, y: 960 },
    values: {
      targetEntity: 'toggleGate',
      operation: 'modify',
      shapeId: 'default',
      shapeType: 'solid',
      offsetX: 0,
      offsetY: 0,
      width: 40,
      height: 180,
      isTrigger: false,
      enabled: false
    }
  });
  const setGateOpen = createNodeFromBlueprint('variableSet', {
    position: { x: 1776, y: 960 },
    rootData: {
      scope: 'Global',
      variableId: 'gateOpen',
      items: [{ variableId: 'gateOpen', value: true, dataType: 'boolean' }]
    },
    values: { value: true }
  });
  const gateVisualOpen = createNodeFromBlueprint('setShape', {
    position: { x: 2064, y: 960 },
    addInputs: ['opacity'],
    values: { targetEntity: 'toggleGate', opacity: 0.25 }
  });
  const notifyGateOpen = createNodeFromBlueprint('uiNotification', {
    position: { x: 2352, y: 960 },
    values: { source: 'Physics Playground', message: 'All targets delivered! Gate opened' }
  });

  const sensorScript = createScriptTemplate({
    id: sensorScriptId,
    projectId,
    scriptId: 'sensorMonitorScript',
    type: 'component',
    localVariables: [
      { id: 'rayHit', name: 'rayHit', type: 'boolean', isExposed: true, defaultValue: false },
      { id: 'nearbyCount', name: 'nearbyCount', type: 'number', isExposed: true, defaultValue: 0 }
    ],
    nodes: [
      probeTransform, overlapTransform, radiusQuery, overlapQuery, raycast, setSensorVars, hudSensorSet,
      branchOverlap, probeColorHit, probeColorIdle,
      zoneTrigger, zoneEnterShape, zoneExitShape, solidHit, hitShake,
      sensorBoxQuery, setDelivered, cmpAllDelivered, notGateOpen, cmpDropDone, canOpenAnd1, canOpenAnd2, branchOpenGate,
      openGateCollider, setGateOpen, gateVisualOpen, notifyGateOpen
    ],
    edges: [
      createEdge(probeTransform.id, 'x', radiusQuery.id, 'originX'),
      createEdge(probeTransform.id, 'y', radiusQuery.id, 'originY'),
      createEdge(overlapTransform.id, 'x', overlapQuery.id, 'originX'),
      createEdge(overlapTransform.id, 'y', overlapQuery.id, 'originY'),
      createEdge(raycast.id, 'hasHit', setSensorVars.id, 'value'),
      createEdge(radiusQuery.id, 'count', setSensorVars.id, 'value1'),
      createEdge(raycast.id, 'execOut', setSensorVars.id, 'execIn'),
      createEdge(setSensorVars.id, 'execOut', hudSensorSet.id, 'execIn'),
      createEdge(overlapQuery.id, 'hasHit', branchOverlap.id, 'condition'),
      createEdge(branchOverlap.id, 'onTrue', probeColorHit.id, 'execIn'),
      createEdge(branchOverlap.id, 'onFalse', probeColorIdle.id, 'execIn'),

      createEdge(zoneTrigger.id, 'onEnter', zoneEnterShape.id, 'execIn'),
      createEdge(zoneTrigger.id, 'onExit', zoneExitShape.id, 'execIn'),
      createEdge(solidHit.id, 'onHit', hitShake.id, 'execIn'),

      createEdge(sensorBoxQuery.id, 'count', setDelivered.id, 'value'),
      createEdge(setDelivered.id, 'execOut', branchOpenGate.id, 'execIn'),
      createEdge(cmpAllDelivered.id, 'result', canOpenAnd1.id, 'v0'),
      createEdge(notGateOpen.id, 'result', canOpenAnd1.id, 'v1'),
      createEdge(canOpenAnd1.id, 'result', canOpenAnd2.id, 'v0'),
      createEdge(cmpDropDone.id, 'result', canOpenAnd2.id, 'v1'),
      createEdge(canOpenAnd2.id, 'result', branchOpenGate.id, 'condition'),
      createEdge(branchOpenGate.id, 'onTrue', openGateCollider.id, 'execIn'),
      createEdge(openGateCollider.id, 'execOut', setGateOpen.id, 'execIn'),
      createEdge(setGateOpen.id, 'execOut', gateVisualOpen.id, 'execIn'),
      createEdge(gateVisualOpen.id, 'execOut', notifyGateOpen.id, 'execIn')
    ],
    groups: [
      createVisualGroup({
        title: 'Raycast & Spatial Sensors',
        nodeIds: [
          probeTransform.id, overlapTransform.id, radiusQuery.id, overlapQuery.id,
          raycast.id, setSensorVars.id, hudSensorSet.id,
          branchOverlap.id, probeColorHit.id, probeColorIdle.id
        ],
        collapsed: true
      }),
      createVisualGroup({ title: 'Solid & Trigger Zones', nodeIds: [zoneTrigger.id, zoneEnterShape.id, zoneExitShape.id, solidHit.id, hitShake.id], collapsed: true }),
      createVisualGroup({
        title: 'Delivery Sensor & Auto Gate',
        nodeIds: [
          sensorBoxQuery.id, setDelivered.id, cmpAllDelivered.id, notGateOpen.id, cmpDropDone.id,
          canOpenAnd1.id, canOpenAnd2.id, branchOpenGate.id,
          openGateCollider.id, setGateOpen.id, gateVisualOpen.id, notifyGateOpen.id
        ],
        collapsed: true
      })
    ]
  });

  const makeSolid = (id, sId, parentId, x, y, width, height) =>
    createShapeEntity({
      id,
      scriptId: sId,
      type: 'world',
      layerId: 'layer_world_level',
      parentId,
      x,
      y,
      width,
      height,
      color: GREYBOX_COLORS.solid,
      tags: ['Solid'],
      components: { Collider: { data: [{ type: 'solid', width, height, enabled: true }] } }
    });

  const makeTarget = (id, sId, parentId, x, y) =>
    createShapeEntity({
      id,
      scriptId: sId,
      type: 'world',
      layerId: 'layer_world_sensors',
      parentId,
      shapeType: 'circle',
      x,
      y,
      width: 40,
      height: 40,
      zIndex: 1,
      color: GREYBOX_COLORS.collectible,
      tags: ['Target'],
      components: { Collider: { data: [{ type: 'trigger', width: 40, height: 40, enabled: true }] } }
    });

  const entities = [
    createBackgroundEntity({ type: 'world', layerId: 'layer_world_bg' }),
    createShapeEntity({
      id: 'entProbe',
      scriptId: 'probe',
      type: 'world',
      layerId: 'layer_world_actors',
      shapeType: 'circle',
      x: 640,
      y: 540,
      width: 48,
      height: 48,
      zIndex: 2,
      color: GREYBOX_COLORS.player,
      tags: ['Player'],
      components: {
        Physics: { enabled: true, motionMode: 'platformer', type: 'dynamic', gravityScale: 1, drag: 2, maxFallSpeed: 900 },
        Collider: { data: [{ type: 'solid', width: 48, height: 48, enabled: true }] },
        ScriptController: {
          data: [
            { assetId: moveScriptId, active: true },
            { assetId: sensorScriptId, active: true }
          ]
        }
      }
    }),
    createShapeEntity({
      id: 'entLevelGeometry',
      scriptId: 'levelGeometry',
      type: 'world',
      layerId: 'layer_world_level',
      x: 0,
      y: 0,
      width: 16,
      height: 16,
      opacity: 0,
      fillOpacity: 0
    }),
    makeSolid('entFloor', 'floor', 'entLevelGeometry', 960, 900, 1400, 40),
    makeSolid('entWallLeft', 'wallLeft', 'entLevelGeometry', 260, 540, 32, 760),
    makeSolid('entWallRight', 'wallRight', 'entLevelGeometry', 1660, 540, 32, 760),
    makeSolid('entPlatformMid', 'platformMid', 'entLevelGeometry', 960, 720, 280, 28),
    createShapeEntity({
      id: 'entToggleGate',
      scriptId: 'toggleGate',
      type: 'world',
      layerId: 'layer_world_level',
      parentId: 'entLevelGeometry',
      x: 1360,
      y: 790,
      width: 40,
      height: 180,
      zIndex: 1,
      color: GREYBOX_COLORS.hazard,
      tags: ['Gate'],
      components: { Collider: { data: [{ id: 'default', scriptId: 'default', type: 'solid', width: 40, height: 180, enabled: true }] } }
    }),
    createShapeEntity({
      id: 'entSensorZone',
      scriptId: 'sensorZone',
      type: 'world',
      layerId: 'layer_world_sensors',
      x: 500,
      y: 800,
      width: 180,
      height: 140,
      zIndex: 0,
      color: GREYBOX_COLORS.goal,
      opacity: 0.4,
      fillOpacity: 0.2,
      outlineWidth: 2,
      outlineColor: GREYBOX_COLORS.goal,
      tags: ['SensorZone'],
      components: { Collider: { data: [{ type: 'trigger', width: 180, height: 140, enabled: true }] } }
    }),
    createShapeEntity({
      id: 'entTargetsGroup',
      scriptId: 'targetsGroup',
      type: 'world',
      layerId: 'layer_world_sensors',
      x: 0,
      y: 0,
      width: 16,
      height: 16,
      opacity: 0,
      fillOpacity: 0
    }),
    makeTarget('entTarget1', 'target1', 'entTargetsGroup', 960, 680),
    makeTarget('entTarget2', 'target2', 'entTargetsGroup', 1220, 840),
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
      id: 'entHudTitle',
      scriptId: 'hudTitle',
      type: 'ui',
      layerId: 'layer_ui_hud',
      parentId: 'entHudGroup',
      x: 0,
      y: -492,
      width: 960,
      height: 32,
      value: 'A/D: Move | Space: Jump | E: Drop Target | Deliver 2 targets to green zone',
      fontSize: 18,
      color: GREYBOX_COLORS.text,
      align: 'center'
    }),
    createTextEntity({
      id: 'entHudSensor',
      scriptId: 'hudSensor',
      type: 'ui',
      layerId: 'layer_ui_hud',
      parentId: 'entHudGroup',
      x: -650,
      y: -444,
      width: 520,
      height: 32,
      value: 'Ray: false | Nearby: 0 | Delivered: 0/2',
      fontSize: 18,
      color: GREYBOX_COLORS.text,
      align: 'left'
    })
  ];

  const mainScene = createSceneTemplate(
    {
      id: sceneId,
      scriptId: 'mainScene',
      settings: { backgroundColor: GREYBOX_COLORS.background },
      layersWorld: [
        { id: 'layer_world_bg', scriptId: 'bgLayer', zIndex: -10, visible: true, locked: false },
        { id: 'layer_world_level', scriptId: 'levelLayer', zIndex: 0, visible: true, locked: false },
        { id: 'layer_world_sensors', scriptId: 'sensorsLayer', zIndex: 1, visible: true, locked: false },
        { id: 'layer_world_actors', scriptId: 'actorLayer', zIndex: 2, visible: true, locked: false }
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
    globalVariables: [
      { id: 'carriedTarget', name: 'carriedTarget', type: 'string', defaultValue: '' },
      { id: 'deliveredCount', name: 'deliveredCount', type: 'number', defaultValue: 0 },
      { id: 'gateOpen', name: 'gateOpen', type: 'boolean', defaultValue: false }
    ],
    tags: ['Untagged', 'Player', 'Solid', 'SensorZone', 'Target', 'Gate'],
    scenes: [mainScene],
    prefabs: [],
    scripts: [moveScript, sensorScript],
    folders: []
  });
}
