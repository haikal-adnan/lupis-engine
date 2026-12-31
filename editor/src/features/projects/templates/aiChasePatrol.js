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

export function buildAiChasePatrolTemplate({ projectId, projectName, description = '' }) {
  const ts = Date.now();
  const sceneId = 'scene_main_' + ts;
  const playerScriptId = 'script_aiPlayer_' + ts;
  const enemyScriptId = 'script_aiEnemy_' + ts;

  const axis = createNodeFromBlueprint('calculateAxis2d', {
    position: { x: 48, y: 48 },
    rootData: { execInMode: 'onTick' },
    values: { upKey: 'w', downKey: 's', rightKey: 'd', leftKey: 'a' }
  });
  const norm = createNodeFromBlueprint('vectorNormalize', {
    position: { x: 336, y: 192 },
    values: { x: 0, y: 0 }
  });
  const movePlayer = createNodeFromBlueprint('moveAndSlide', {
    position: { x: 624, y: 48 },
    values: { targetEntity: 'self', velocityX: 0, velocityY: 0, oneWayTag: '' }
  });
  const playerScript = createScriptTemplate({
    id: playerScriptId,
    projectId,
    scriptId: 'aiPlayerScript',
    type: 'component',
    localVariables: [],
    nodes: [axis, norm, movePlayer],
    edges: [
      createEdge(axis.id, 'execOut', movePlayer.id, 'execIn'),
      createEdge(axis.id, 'axisX', norm.id, 'x'),
      createEdge(axis.id, 'axisY', norm.id, 'y'),
      createEdge(norm.id, 'x', movePlayer.id, 'velocityX', { type: 'multiply', value: 300 }),
      createEdge(norm.id, 'y', movePlayer.id, 'velocityY', { type: 'multiply', value: 300 })
    ],
    groups: [createVisualGroup({ title: '8-Way Movement', nodeIds: [axis.id, norm.id, movePlayer.id], collapsed: true })]
  });

  // AI State Sensor
  const selfPos = createNodeFromBlueprint('getTransform', { position: { x: 48, y: 48 }, addOutputs: ['x', 'y'], values: { targetEntity: 'self' } });
  const playerPos = createNodeFromBlueprint('getTransform', { position: { x: 48, y: 192 }, addOutputs: ['x', 'y'], values: { targetEntity: 'player' } });
  const saveCoords = createNodeFromBlueprint('variableSet', {
    position: { x: 336, y: 48 },
    rootData: {
      execInMode: 'onTick',
      scope: 'Local',
      variableId: 'ex',
      items: [
        { variableId: 'ex', value: 960, dataType: 'number' },
        { variableId: 'ey', value: 540, dataType: 'number' },
        { variableId: 'px', value: 460, dataType: 'number' },
        { variableId: 'py', value: 540, dataType: 'number' }
      ]
    }
  });
  const distPlayer = createNodeFromBlueprint('mathDistance2d', {
    position: { x: 336, y: 240 },
    rootData: {
      valueModes: { x1: 'variable', y1: 'variable', x2: 'variable', y2: 'variable' },
      variableBindings: { x1: 'ex', y1: 'ey', x2: 'px', y2: 'py' }
    },
    values: { x1: 0, y1: 0, x2: 0, y2: 0 }
  });
  const cmpAlert = createNodeFromBlueprint('logicCompare', {
    position: { x: 624, y: 240 },
    rootData: { valueModes: { b: 'variable' }, variableBindings: { b: 'alertRange' } },
    values: { a: 999, b: 300, compare: 'less_equal' }
  });
  const branchAlert = createNodeFromBlueprint('logicBranch', { position: { x: 912, y: 48 } });
  const setChase = createNodeFromBlueprint('variableSet', {
    position: { x: 1200, y: 48 },
    rootData: { scope: 'Global', variableId: 'aiState', items: [{ variableId: 'aiState', value: 'chase', dataType: 'string' }] },
    values: { value: 'chase' }
  });
  const tintChase = createNodeFromBlueprint('setShape', { position: { x: 1488, y: 48 }, addInputs: ['color'], values: { targetEntity: 'self', color: GREYBOX_COLORS.hazard } });
  const hudChase = createNodeFromBlueprint('setText', { position: { x: 1776, y: 48 }, addInputs: ['value'], values: { targetEntity: 'hudState', value: 'AI State: CHASE' } });

  const setPatrol = createNodeFromBlueprint('variableSet', {
    position: { x: 1200, y: 240 },
    rootData: { scope: 'Global', variableId: 'aiState', items: [{ variableId: 'aiState', value: 'patrol', dataType: 'string' }] },
    values: { value: 'patrol' }
  });
  const tintPatrol = createNodeFromBlueprint('setShape', { position: { x: 1488, y: 240 }, addInputs: ['color'], values: { targetEntity: 'self', color: GREYBOX_COLORS.collectible } });
  const hudPatrol = createNodeFromBlueprint('setText', { position: { x: 1776, y: 240 }, addInputs: ['value'], values: { targetEntity: 'hudState', value: 'AI State: PATROL' } });

  // Chase Movement
  const guardChase = createNodeFromBlueprint('stateMachineGuard', {
    position: { x: 48, y: 480 },
    rootData: { execInMode: 'onTick', valueModes: { state: 'variable' }, variableBindings: { state: 'aiState' } },
    values: { state: '', allowedStates: 'chase' }
  });
  const chaseDir = createNodeFromBlueprint('mathDirection2d', {
    position: { x: 48, y: 648 },
    rootData: {
      valueModes: { fromX: 'variable', fromY: 'variable', toX: 'variable', toY: 'variable' },
      variableBindings: { fromX: 'ex', fromY: 'ey', toX: 'px', toY: 'py' }
    },
    values: { fromX: 0, fromY: 0, toX: 0, toY: 0 }
  });
  const chaseMove = createNodeFromBlueprint('moveAndSlide', {
    position: { x: 336, y: 480 },
    values: { targetEntity: 'self', velocityX: 0, velocityY: 0, oneWayTag: '' }
  });

  // Patrol Movement (between X = 960 and X = 1360)
  const guardPatrol = createNodeFromBlueprint('stateMachineGuard', {
    position: { x: 48, y: 912 },
    rootData: { execInMode: 'onTick', valueModes: { state: 'variable' }, variableBindings: { state: 'aiState' } },
    values: { state: '', allowedStates: 'patrol' }
  });
  const patrolDir = createNodeFromBlueprint('mathDirection2d', {
    position: { x: 48, y: 1080 },
    rootData: {
      valueModes: { fromX: 'variable', fromY: 'variable', toX: 'variable' },
      variableBindings: { fromX: 'ex', fromY: 'ey', toX: 'patrolTargetX' }
    },
    values: { fromX: 0, fromY: 0, toX: 1360, toY: 540 }
  });
  const patrolMove = createNodeFromBlueprint('moveAndSlide', {
    position: { x: 336, y: 912 },
    values: { targetEntity: 'self', velocityX: 0, velocityY: 0, oneWayTag: '' }
  });
  const patrolDist = createNodeFromBlueprint('mathDistance2d', {
    position: { x: 336, y: 1176 },
    rootData: {
      valueModes: { x1: 'variable', y1: 'variable', x2: 'variable' },
      variableBindings: { x1: 'ex', y1: 'ey', x2: 'patrolTargetX' }
    },
    values: { x1: 0, y1: 0, x2: 1360, y2: 540 }
  });
  const cmpReached = createNodeFromBlueprint('logicCompare', {
    position: { x: 624, y: 1176 },
    values: { a: 999, b: 24, compare: 'less_equal' }
  });
  const branchReached = createNodeFromBlueprint('logicBranch', { position: { x: 912, y: 912 } });
  const branchAtRight = createNodeFromBlueprint('logicBranch', {
    position: { x: 1200, y: 912 },
    rootData: { valueModes: { condition: 'variable' }, variableBindings: { condition: 'patrolToRight' } }
  });
  const setGoLeft = createNodeFromBlueprint('variableSet', {
    position: { x: 1488, y: 912 },
    rootData: {
      scope: 'Global',
      variableId: 'patrolTargetX',
      items: [
        { variableId: 'patrolTargetX', value: 960, dataType: 'number' },
        { variableId: 'patrolToRight', value: false, dataType: 'boolean' }
      ]
    },
    values: { value: 960, value1: false }
  });
  const setGoRight = createNodeFromBlueprint('variableSet', {
    position: { x: 1488, y: 1080 },
    rootData: {
      scope: 'Global',
      variableId: 'patrolTargetX',
      items: [
        { variableId: 'patrolTargetX', value: 1360, dataType: 'number' },
        { variableId: 'patrolToRight', value: true, dataType: 'boolean' }
      ]
    },
    values: { value: 1360, value1: true }
  });

  const enemyScript = createScriptTemplate({
    id: enemyScriptId,
    projectId,
    scriptId: 'aiEnemyScript',
    type: 'component',
    localVariables: [
      { id: 'ex', name: 'ex', type: 'number', isExposed: true, defaultValue: 960 },
      { id: 'ey', name: 'ey', type: 'number', isExposed: true, defaultValue: 540 },
      { id: 'px', name: 'px', type: 'number', isExposed: true, defaultValue: 460 },
      { id: 'py', name: 'py', type: 'number', isExposed: true, defaultValue: 540 }
    ],
    nodes: [
      selfPos, playerPos, saveCoords, distPlayer, cmpAlert, branchAlert,
      setChase, tintChase, hudChase, setPatrol, tintPatrol, hudPatrol,
      guardChase, chaseDir, chaseMove,
      guardPatrol, patrolDir, patrolMove, patrolDist, cmpReached, branchReached, branchAtRight, setGoLeft, setGoRight
    ],
    edges: [
      createEdge(selfPos.id, 'x', saveCoords.id, 'value'),
      createEdge(selfPos.id, 'y', saveCoords.id, 'value1'),
      createEdge(playerPos.id, 'x', saveCoords.id, 'value2'),
      createEdge(playerPos.id, 'y', saveCoords.id, 'value3'),
      createEdge(distPlayer.id, 'result', cmpAlert.id, 'a'),
      createEdge(cmpAlert.id, 'result', branchAlert.id, 'condition'),
      createEdge(saveCoords.id, 'execOut', branchAlert.id, 'execIn'),
      createEdge(branchAlert.id, 'onTrue', setChase.id, 'execIn'),
      createEdge(setChase.id, 'execOut', tintChase.id, 'execIn'),
      createEdge(tintChase.id, 'execOut', hudChase.id, 'execIn'),
      createEdge(branchAlert.id, 'onFalse', setPatrol.id, 'execIn'),
      createEdge(setPatrol.id, 'execOut', tintPatrol.id, 'execIn'),
      createEdge(tintPatrol.id, 'execOut', hudPatrol.id, 'execIn'),

      createEdge(guardChase.id, 'onAllowed', chaseMove.id, 'execIn'),
      createEdge(chaseDir.id, 'directionX', chaseMove.id, 'velocityX', { type: 'multiply', value: 140 }),
      createEdge(chaseDir.id, 'directionY', chaseMove.id, 'velocityY', { type: 'multiply', value: 140 }),

      createEdge(guardPatrol.id, 'onAllowed', patrolMove.id, 'execIn'),
      createEdge(patrolDir.id, 'directionX', patrolMove.id, 'velocityX', { type: 'multiply', value: 110 }),
      createEdge(patrolDir.id, 'directionY', patrolMove.id, 'velocityY', { type: 'multiply', value: 110 }),
      createEdge(patrolMove.id, 'execOut', branchReached.id, 'execIn'),
      createEdge(patrolDist.id, 'result', cmpReached.id, 'a'),
      createEdge(cmpReached.id, 'result', branchReached.id, 'condition'),
      createEdge(branchReached.id, 'onTrue', branchAtRight.id, 'execIn'),
      createEdge(branchAtRight.id, 'onTrue', setGoLeft.id, 'execIn'),
      createEdge(branchAtRight.id, 'onFalse', setGoRight.id, 'execIn')
    ],
    groups: [
      createVisualGroup({ title: 'State Sensor (Alert Range)', nodeIds: [selfPos.id, playerPos.id, saveCoords.id, distPlayer.id, cmpAlert.id, branchAlert.id, setChase.id, tintChase.id, hudChase.id, setPatrol.id, tintPatrol.id, hudPatrol.id], collapsed: true }),
      createVisualGroup({ title: 'Chase State', nodeIds: [guardChase.id, chaseDir.id, chaseMove.id], collapsed: true }),
      createVisualGroup({ title: 'Patrol State', nodeIds: [guardPatrol.id, patrolDir.id, patrolMove.id, patrolDist.id, cmpReached.id, branchReached.id, branchAtRight.id, setGoLeft.id, setGoRight.id], collapsed: true })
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

  const entities = [
    createBackgroundEntity({ type: 'world', layerId: 'layer_world_bg' }),
    createShapeEntity({
      id: 'entWallsGroup',
      scriptId: 'wallsGroup',
      type: 'world',
      layerId: 'layer_world_level',
      x: 0,
      y: 0,
      width: 16,
      height: 16,
      opacity: 0,
      fillOpacity: 0
    }),
    makeSolid('entWallTop', 'wallTop', 'entWallsGroup', 960, 140, 1280, 32),
    makeSolid('entWallBottom', 'wallBottom', 'entWallsGroup', 960, 940, 1280, 32),
    makeSolid('entWallLeft', 'wallLeft', 'entWallsGroup', 320, 540, 32, 832),
    makeSolid('entWallRight', 'wallRight', 'entWallsGroup', 1600, 540, 32, 832),
    createShapeEntity({ id: 'entPointA', scriptId: 'pointA', type: 'world', layerId: 'layer_world_bg', shapeType: 'circle', x: 960, y: 540, width: 28, height: 28, zIndex: -5, color: '#cbd5e1' }),
    createShapeEntity({ id: 'entPointB', scriptId: 'pointB', type: 'world', layerId: 'layer_world_bg', shapeType: 'circle', x: 1360, y: 540, width: 28, height: 28, zIndex: -5, color: '#cbd5e1' }),
    createShapeEntity({
      id: 'entPlayer',
      scriptId: 'player',
      type: 'world',
      layerId: 'layer_world_actors',
      shapeType: 'circle',
      x: 480,
      y: 540,
      width: 44,
      height: 44,
      zIndex: 2,
      color: GREYBOX_COLORS.player,
      tags: ['Player'],
      components: {
        Physics: { enabled: true, motionMode: 'topdown', type: 'dynamic', gravityScale: 0, drag: 6 },
        Collider: { data: [{ type: 'solid', width: 44, height: 44, enabled: true }] },
        ScriptController: { data: [{ assetId: playerScriptId, active: true }] }
      }
    }),
    createShapeEntity({
      id: 'entEnemy',
      scriptId: 'guardEnemy',
      type: 'world',
      layerId: 'layer_world_actors',
      x: 960,
      y: 540,
      width: 48,
      height: 48,
      zIndex: 2,
      color: GREYBOX_COLORS.collectible,
      tags: ['Enemy'],
      components: {
        Physics: { enabled: true, motionMode: 'topdown', type: 'dynamic', gravityScale: 0, drag: 6 },
        Collider: { data: [{ type: 'solid', width: 48, height: 48, enabled: true }] },
        ScriptController: { data: [{ assetId: enemyScriptId, active: true }] }
      }
    }),
    createShapeEntity({ id: 'entHudGroup', scriptId: 'hudGroup', type: 'ui', layerId: 'layer_ui_hud', x: 0, y: 0, width: 16, height: 16, opacity: 0, fillOpacity: 0 }),
    createTextEntity({
      id: 'entHudTitle',
      scriptId: 'hudTitle',
      type: 'ui',
      layerId: 'layer_ui_hud',
      parentId: 'entHudGroup',
      x: 0,
      y: -484,
      width: 680,
      height: 32,
      value: 'WASD: Move | Enter range (300px) to trigger AI Chase',
      fontSize: 18,
      color: GREYBOX_COLORS.text,
      align: 'center'
    }),
    createTextEntity({
      id: 'entHudState',
      scriptId: 'hudState',
      type: 'ui',
      layerId: 'layer_ui_hud',
      parentId: 'entHudGroup',
      x: 0,
      y: -444,
      width: 320,
      height: 28,
      value: 'AI State: PATROL',
      fontSize: 18,
      color: GREYBOX_COLORS.solid,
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
        { id: 'layer_world_level', scriptId: 'levelLayer', zIndex: 0, visible: true, locked: false },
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
      { id: 'aiState', name: 'aiState', type: 'string', defaultValue: 'patrol' },
      { id: 'patrolTargetX', name: 'patrolTargetX', type: 'number', defaultValue: 1360 },
      { id: 'patrolToRight', name: 'patrolToRight', type: 'boolean', defaultValue: true },
      { id: 'alertRange', name: 'alertRange', type: 'number', defaultValue: 300 }
    ],
    tags: ['Untagged', 'Player', 'Enemy', 'Solid'],
    scenes: [mainScene],
    prefabs: [],
    scripts: [playerScript, enemyScript],
    folders: []
  });
}
