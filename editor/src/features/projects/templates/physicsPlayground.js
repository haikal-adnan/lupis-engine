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
  const sceneId = 'scene_main_' + Date.now();
  const scriptId = 'script_physicsPlayground_' + Date.now();

  const axis = createNodeFromBlueprint('calculateAxis2d', {
    position: { x: 48, y: 48 },
    rootData: { execInMode: 'onTick' },
    values: { upKey: 'w', downKey: 's', rightKey: 'd', leftKey: 'a' }
  });
  const mulMove = createNodeFromBlueprint('mathMultiply', { position: { x: 336, y: 48 }, values: { v0: 0, v1: 280 } });
  const moveNode = createNodeFromBlueprint('moveAndSlide', {
    position: { x: 624, y: 48 },
    values: { targetEntity: 'self', velocityX: 0, velocityY: 0, oneWayTag: '' }
  });
  const keyJump = createNodeFromBlueprint('getKeyState', { position: { x: 48, y: 144 }, values: { key: 'space', mode: 'justPressed' } });
  const branchImpulse = createNodeFromBlueprint('logicBranch', { position: { x: 336, y: 144 }, rootData: { execInMode: 'onTick' } });
  const impulse = createNodeFromBlueprint('applyImpulse', {
    position: { x: 624, y: 144 },
    values: { targetEntity: 'self', impulseX: 0, impulseY: -520, useMass: false }
  });

  const probeTransform = createNodeFromBlueprint('getTransform', {
    position: { x: 48, y: 312 },
    addOutputs: ['x', 'y'],
    values: { targetEntity: 'self' }
  });
  const radiusQuery = createNodeFromBlueprint('findEntitiesInRadius', {
    position: { x: 336, y: 312 },
    values: { originX: 0, originY: 0, radius: 220, tag: 'Target' }
  });
  const overlapQuery = createNodeFromBlueprint('overlapArea', {
    position: { x: 336, y: 432 },
    values: { originX: 0, originY: 0, shape: 'circle', width: 64, height: 64, radius: 160, tag: 'Target', excludeEntity: 'self' }
  });
  const raycast = createNodeFromBlueprint('raycast2D', {
    position: { x: 624, y: 312 },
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
  const sensorFmt = createNodeFromBlueprint('stringFormat', {
    position: { x: 912, y: 408 },
    values: { format: 'Ray: {v0} | Nearby: {v1}' }
  });
  const hudSensorSet = createNodeFromBlueprint('setText', {
    position: { x: 1200, y: 312 },
    addInputs: ['value'],
    values: { targetEntity: 'hudSensor' }
  });
  const branchOverlap = createNodeFromBlueprint('logicBranch', { position: { x: 624, y: 480 }, rootData: { execInMode: 'onTick' } });
  const probeColorHit = createNodeFromBlueprint('setShape', {
    position: { x: 912, y: 480 },
    addInputs: ['color'],
    values: { targetEntity: 'probe', color: GREYBOX_COLORS.goal }
  });
  const probeColorIdle = createNodeFromBlueprint('setShape', {
    position: { x: 912, y: 576 },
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

  const keyGate = createNodeFromBlueprint('getKeyState', { position: { x: 48, y: 960 }, values: { key: 'g', mode: 'justPressed' } });
  const branchGate = createNodeFromBlueprint('logicBranch', { position: { x: 336, y: 960 }, rootData: { execInMode: 'onTick' } });
  const toggleGate = createNodeFromBlueprint('manageCollider', {
    position: { x: 624, y: 960 },
    values: {
      targetEntity: 'toggleGate',
      operation: 'toggle',
      shapeId: 'default',
      shapeType: 'box',
      offsetX: 0,
      offsetY: 0,
      width: 40,
      height: 180,
      isTrigger: false,
      enabled: false
    }
  });

  const script = createScriptTemplate({
    id: scriptId,
    projectId,
    scriptId: 'physicsPlaygroundScript',
    type: 'component',
    localVariables: [],
    nodes: [
      axis, mulMove, moveNode, keyJump, branchImpulse, impulse,
      probeTransform, radiusQuery, overlapQuery, raycast, sensorFmt, hudSensorSet,
      branchOverlap, probeColorHit, probeColorIdle,
      zoneTrigger, zoneEnterShape, zoneExitShape, solidHit, hitShake,
      keyGate, branchGate, toggleGate
    ],
    edges: [
      createEdge(axis.id, 'execOut', moveNode.id, 'execIn'),
      createEdge(axis.id, 'axisX', mulMove.id, 'v0'),
      createEdge(mulMove.id, 'result', moveNode.id, 'velocityX'),
      createEdge(keyJump.id, 'isDown', branchImpulse.id, 'condition'),
      createEdge(branchImpulse.id, 'onTrue', impulse.id, 'execIn'),

      createEdge(probeTransform.id, 'x', radiusQuery.id, 'originX'),
      createEdge(probeTransform.id, 'y', radiusQuery.id, 'originY'),
      createEdge(probeTransform.id, 'x', overlapQuery.id, 'originX'),
      createEdge(probeTransform.id, 'y', overlapQuery.id, 'originY'),
      createEdge(raycast.id, 'hasHit', sensorFmt.id, 'v0'),
      createEdge(radiusQuery.id, 'count', sensorFmt.id, 'v1'),
      createEdge(raycast.id, 'execOut', hudSensorSet.id, 'execIn'),
      createEdge(sensorFmt.id, 'result', hudSensorSet.id, 'value'),
      createEdge(overlapQuery.id, 'hasHit', branchOverlap.id, 'condition'),
      createEdge(branchOverlap.id, 'onTrue', probeColorHit.id, 'execIn'),
      createEdge(branchOverlap.id, 'onFalse', probeColorIdle.id, 'execIn'),

      createEdge(zoneTrigger.id, 'onEnter', zoneEnterShape.id, 'execIn'),
      createEdge(zoneTrigger.id, 'onExit', zoneExitShape.id, 'execIn'),
      createEdge(solidHit.id, 'onHit', hitShake.id, 'execIn'),

      createEdge(keyGate.id, 'isDown', branchGate.id, 'condition'),
      createEdge(branchGate.id, 'onTrue', toggleGate.id, 'execIn')
    ],
    groups: [
      createVisualGroup({ title: 'Movement & Impulse', nodeIds: [axis.id, mulMove.id, moveNode.id, keyJump.id, branchImpulse.id, impulse.id], collapsed: false }),
      createVisualGroup({
        title: 'Raycast & Spatial Sensors',
        nodeIds: [
          probeTransform.id, radiusQuery.id, overlapQuery.id,
          raycast.id, sensorFmt.id, hudSensorSet.id,
          branchOverlap.id, probeColorHit.id, probeColorIdle.id
        ],
        collapsed: false
      }),
      createVisualGroup({ title: 'Solid & Trigger Zones', nodeIds: [zoneTrigger.id, zoneEnterShape.id, zoneExitShape.id, solidHit.id, hitShake.id], collapsed: false }),
      createVisualGroup({ title: 'Runtime Collider Toggle', nodeIds: [keyGate.id, branchGate.id, toggleGate.id], collapsed: false })
    ]
  });

  const makeSolid = (id, sId, x, y, width, height) =>
    createShapeEntity({
      id,
      scriptId: sId,
      type: 'world',
      x,
      y,
      width,
      height,
      color: GREYBOX_COLORS.solid,
      tags: ['Solid'],
      components: { Collider: { data: [{ type: 'solid', width, height, enabled: true }] } }
    });

  const makeTarget = (id, sId, x, y) =>
    createShapeEntity({
      id,
      scriptId: sId,
      type: 'world',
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
    createBackgroundEntity({ type: 'world' }),
    createShapeEntity({
      id: 'entProbe',
      scriptId: 'probe',
      type: 'world',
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
        ScriptController: { data: [{ assetId: scriptId, active: true }] }
      }
    }),
    makeSolid('entFloor', 'floor', 960, 900, 1400, 40),
    makeSolid('entWallLeft', 'wallLeft', 260, 540, 32, 760),
    makeSolid('entWallRight', 'wallRight', 1660, 540, 32, 760),
    makeSolid('entPlatformMid', 'platformMid', 960, 720, 280, 28),
    createShapeEntity({
      id: 'entSensorZone',
      scriptId: 'sensorZone',
      type: 'world',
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
    makeTarget('entTarget1', 'target1', 960, 640),
    makeTarget('entTarget2', 'target2', 1220, 820),
    createShapeEntity({
      id: 'entToggleGate',
      scriptId: 'toggleGate',
      type: 'world',
      x: 1360,
      y: 790,
      width: 40,
      height: 180,
      zIndex: 1,
      color: GREYBOX_COLORS.hazard,
      tags: ['Gate'],
      components: { Collider: { data: [{ id: 'default', scriptId: 'default', type: 'solid', width: 40, height: 180, enabled: true }] } }
    }),
    createTextEntity({
      id: 'entHudTitle',
      scriptId: 'hudTitle',
      type: 'ui',
      x: 0,
      y: -492,
      width: 820,
      height: 32,
      value: 'Physics & Sensor Playground | A/D: Move | Space: Impulse | G: Toggle Gate',
      fontSize: 18,
      color: GREYBOX_COLORS.text,
      align: 'center'
    }),
    createTextEntity({
      id: 'entHudSensor',
      scriptId: 'hudSensor',
      type: 'ui',
      x: -740,
      y: -444,
      width: 340,
      height: 32,
      value: 'Ray: false | Nearby: 0',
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
    tags: ['Untagged', 'Player', 'Solid', 'SensorZone', 'Target', 'Gate'],
    scenes: [mainScene],
    prefabs: [],
    scripts: [script],
    folders: []
  });
}
