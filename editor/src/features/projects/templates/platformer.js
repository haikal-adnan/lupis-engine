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

export function buildPlatformerTemplate({ projectId, projectName, description = '' }) {
  const ts = Date.now();
  const sceneId = 'scene_main_' + ts;
  const playerScriptId = 'script_platformerPlayer_' + ts;
  const coinScriptId = 'script_collectible_' + ts;
  const cameraScriptId = 'script_cameraFollow_' + ts;

  const camFollow = createNodeFromBlueprint('actionCameraFollow', {
    position: { x: 48, y: 48 },
    rootData: { execInMode: 'onSceneStart' },
    values: { targetEntity: 'player', smoothSpeed: 0.12, offsetX: 0, offsetY: 0 }
  });

  const guardMove = createNodeFromBlueprint('stateMachineGuard', {
    position: { x: 48, y: 48 },
    rootData: {
      execInMode: 'onTick',
      valueModes: { state: 'variable' },
      variableBindings: { state: 'gameState' }
    },
    values: { state: 'playing', allowedStates: 'playing' }
  });
  const axis = createNodeFromBlueprint('calculateAxis2d', {
    position: { x: 336, y: 48 },
    values: { upKey: 'w', downKey: 's', rightKey: 'd', leftKey: 'a' }
  });
  const moveNode = createNodeFromBlueprint('moveAndSlide', {
    position: { x: 624, y: 48 },
    values: { targetEntity: 'self', velocityX: 0, velocityY: 0, oneWayTag: 'OneWay' }
  });

  const keyJump = createNodeFromBlueprint('getKeyState', { position: { x: 48, y: 312 }, values: { key: 'space', mode: 'justPressed' } });
  const physInfo = createNodeFromBlueprint('getPhysics', { position: { x: 48, y: 456 }, addOutputs: ['isGrounded'], values: { targetEntity: 'self' } });
  const canJump = createNodeFromBlueprint('logicAnd', { position: { x: 336, y: 360 } });
  const branchJump = createNodeFromBlueprint('logicBranch', { position: { x: 624, y: 312 }, rootData: { execInMode: 'onTick' } });
  const setJumpVel = createNodeFromBlueprint('setPhysics', {
    position: { x: 912, y: 312 },
    addInputs: ['velocityY'],
    values: { targetEntity: 'self', velocityY: -620 }
  });

  const keyDrop = createNodeFromBlueprint('getKeyState', { position: { x: 48, y: 600 }, values: { key: 's', mode: 'justPressed' } });
  const physOneWay = createNodeFromBlueprint('getPhysics', { position: { x: 48, y: 744 }, addOutputs: ['isGroundedOnOneWay'], values: { targetEntity: 'self' } });
  const canDrop = createNodeFromBlueprint('logicAnd', { position: { x: 336, y: 648 } });
  const branchDrop = createNodeFromBlueprint('logicBranch', { position: { x: 624, y: 600 }, rootData: { execInMode: 'onTick' } });
  const setDrop = createNodeFromBlueprint('setPhysics', {
    position: { x: 912, y: 600 },
    addInputs: ['dropThrough'],
    values: { targetEntity: 'self', dropThrough: true }
  });

  const hazardTrigger = createNodeFromBlueprint('triggerZone', {
    position: { x: 48, y: 888 },
    rootData: { execInMode: 'onTick' },
    values: { targetEntity: 'self', tag: 'Hazard' }
  });
  const restartOnHazard = createNodeFromBlueprint('restartScene', { position: { x: 336, y: 888 } });
  const goalTrigger = createNodeFromBlueprint('triggerZone', {
    position: { x: 48, y: 1128 },
    rootData: { execInMode: 'onTick' },
    values: { targetEntity: 'self', tag: 'Goal' }
  });
  const hudWin = createNodeFromBlueprint('setText', {
    position: { x: 336, y: 1128 },
    addInputs: ['value'],
    values: { targetEntity: 'hudStatus', value: 'Goal Reached! Press R to Restart' }
  });
  const keyRestart = createNodeFromBlueprint('getKeyState', { position: { x: 624, y: 1128 }, values: { key: 'r', mode: 'justPressed' } });
  const branchRestart = createNodeFromBlueprint('logicBranch', { position: { x: 912, y: 1128 }, rootData: { execInMode: 'onTick' } });
  const restartOnKey = createNodeFromBlueprint('restartScene', { position: { x: 1200, y: 1128 } });

  const cameraScript = createScriptTemplate({
    id: cameraScriptId,
    projectId,
    scriptId: 'cameraFollowScript',
    type: 'component',
    localVariables: [],
    nodes: [camFollow],
    edges: [],
    groups: []
  });

  const playerScript = createScriptTemplate({
    id: playerScriptId,
    projectId,
    scriptId: 'platformerPlayerScript',
    type: 'component',
    localVariables: [],
    nodes: [
      guardMove, axis, moveNode,
      keyJump, physInfo, canJump, branchJump, setJumpVel,
      keyDrop, physOneWay, canDrop, branchDrop, setDrop,
      hazardTrigger, restartOnHazard,
      goalTrigger, hudWin, keyRestart, branchRestart, restartOnKey
    ],
    edges: [
      createEdge(guardMove.id, 'onAllowed', axis.id, 'execIn'),
      createEdge(axis.id, 'execOut', moveNode.id, 'execIn'),
      createEdge(axis.id, 'axisX', moveNode.id, 'velocityX', { type: 'multiply', value: 300 }),

      createEdge(keyJump.id, 'isDown', canJump.id, 'v0'),
      createEdge(physInfo.id, 'isGrounded', canJump.id, 'v1'),
      createEdge(canJump.id, 'result', branchJump.id, 'condition'),
      createEdge(branchJump.id, 'onTrue', setJumpVel.id, 'execIn'),

      createEdge(keyDrop.id, 'isDown', canDrop.id, 'v0'),
      createEdge(physOneWay.id, 'isGroundedOnOneWay', canDrop.id, 'v1'),
      createEdge(canDrop.id, 'result', branchDrop.id, 'condition'),
      createEdge(branchDrop.id, 'onTrue', setDrop.id, 'execIn'),

      createEdge(hazardTrigger.id, 'onEnter', restartOnHazard.id, 'execIn'),
      createEdge(goalTrigger.id, 'onEnter', hudWin.id, 'execIn'),
      createEdge(keyRestart.id, 'isDown', branchRestart.id, 'condition'),
      createEdge(branchRestart.id, 'onTrue', restartOnKey.id, 'execIn')
    ],
    groups: [
      createVisualGroup({ title: 'Horizontal Movement', nodeIds: [guardMove.id, axis.id, moveNode.id], collapsed: true }),
      createVisualGroup({
        title: 'Jump & One-Way Drop',
        nodeIds: [
          keyJump.id, physInfo.id, canJump.id, branchJump.id, setJumpVel.id,
          keyDrop.id, physOneWay.id, canDrop.id, branchDrop.id, setDrop.id
        ],
        collapsed: true
      }),
      createVisualGroup({
        title: 'Hazard & Goal',
        nodeIds: [hazardTrigger.id, restartOnHazard.id, goalTrigger.id, hudWin.id, keyRestart.id, branchRestart.id, restartOnKey.id],
        collapsed: true
      })
    ]
  });

  const coinTrigger = createNodeFromBlueprint('triggerZone', {
    position: { x: 48, y: 48 },
    rootData: { execInMode: 'onTick' },
    values: { targetEntity: 'self', tag: 'Player' }
  });
  const setScore = createNodeFromBlueprint('variableSet', {
    position: { x: 336, y: 48 },
    rootData: {
      scope: 'Global',
      variableId: 'score',
      items: [{ variableId: 'score', value: 0, dataType: 'number' }],
      valueModes: { value: 'variable' },
      variableBindings: { value: 'score' },
      variableModifiers: { value: { type: 'add', value: 1 } }
    }
  });
  const updateScoreHud = createNodeFromBlueprint('setText', {
    position: { x: 624, y: 48 },
    addInputs: ['value'],
    values: { targetEntity: 'hudScore', value: 'Score: {global(score)}' }
  });
  const destroyCoin = createNodeFromBlueprint('entityDestroy', {
    position: { x: 912, y: 48 },
    values: { targetEntity: 'self', destroyParent: false }
  });

  const coinScript = createScriptTemplate({
    id: coinScriptId,
    projectId,
    scriptId: 'collectibleScript',
    type: 'component',
    localVariables: [],
    nodes: [coinTrigger, setScore, updateScoreHud, destroyCoin],
    edges: [
      createEdge(coinTrigger.id, 'onEnter', setScore.id, 'execIn'),
      createEdge(setScore.id, 'execOut', updateScoreHud.id, 'execIn'),
      createEdge(updateScoreHud.id, 'execOut', destroyCoin.id, 'execIn')
    ],
    groups: [
      createVisualGroup({
        title: 'Pickup & Score',
        nodeIds: [coinTrigger.id, setScore.id, updateScoreHud.id, destroyCoin.id],
        collapsed: true
      })
    ]
  });

  const makeSolid = (id, sId, parentId, x, y, width, height, color = GREYBOX_COLORS.solid, tags = ['Solid']) =>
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
      color,
      tags,
      components: { Collider: { data: [{ type: 'solid', width, height, enabled: true }] } }
    });

  const makeCoin = (id, sId, parentId, x, y) =>
    createShapeEntity({
      id,
      scriptId: sId,
      type: 'world',
      layerId: 'layer_world_items',
      parentId,
      shapeType: 'circle',
      x,
      y,
      width: 28,
      height: 28,
      zIndex: 1,
      color: GREYBOX_COLORS.collectible,
      tags: ['Collectible'],
      components: {
        Collider: { data: [{ type: 'trigger', width: 28, height: 28, enabled: true }] },
        ScriptController: { data: [{ assetId: coinScriptId, active: true }] }
      }
    });

  const entities = [
    createBackgroundEntity({ type: 'world', layerId: 'layer_world_bg' }),
    createShapeEntity({
      id: 'entCameraRig',
      scriptId: 'cameraRig',
      type: 'world',
      layerId: 'layer_world_actors',
      x: 0,
      y: 0,
      width: 16,
      height: 16,
      visible: false,
      components: { ScriptController: { data: [{ assetId: cameraScriptId, active: true }] } }
    }),
    createShapeEntity({
      id: 'entPlayer',
      scriptId: 'player',
      type: 'world',
      layerId: 'layer_world_actors',
      x: 240,
      y: 780,
      width: 48,
      height: 48,
      zIndex: 2,
      color: GREYBOX_COLORS.player,
      tags: ['Player'],
      components: {
        Physics: {
          enabled: true,
          motionMode: 'platformer',
          type: 'dynamic',
          gravityScale: 1,
          drag: 2,
          coyoteTime: 0.1,
          floorSnapLength: 6,
          stepHeight: 8,
          maxFallSpeed: 1200
        },
        Collider: { data: [{ type: 'solid', width: 48, height: 48, enabled: true }] },
        ScriptController: { data: [{ assetId: playerScriptId, active: true }] }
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
    makeSolid('entGround', 'ground', 'entLevelGeometry', 960, 900, 1800, 48),
    makeSolid('entOneWayPlatLow', 'oneWayPlatLow', 'entLevelGeometry', 420, 760, 180, 20, GREYBOX_COLORS.oneWay, ['OneWay']),
    makeSolid('entPlat1', 'plat1', 'entLevelGeometry', 640, 760, 220, 28),
    makeSolid('entPlat2', 'plat2', 'entLevelGeometry', 1160, 620, 220, 28),
    makeSolid('entOneWayPlat', 'oneWayPlat', 'entLevelGeometry', 880, 690, 200, 20, GREYBOX_COLORS.oneWay, ['OneWay']),
    createShapeEntity({
      id: 'entCoinsGroup',
      scriptId: 'coinsGroup',
      type: 'world',
      layerId: 'layer_world_items',
      x: 0,
      y: 0,
      width: 16,
      height: 16,
      opacity: 0,
      fillOpacity: 0
    }),
    makeCoin('entCoin1', 'coin1', 'entCoinsGroup', 640, 710),
    makeCoin('entCoin2', 'coin2', 'entCoinsGroup', 880, 640),
    makeCoin('entCoin3', 'coin3', 'entCoinsGroup', 1160, 570),
    createShapeEntity({
      id: 'entInteractiveGroup',
      scriptId: 'interactiveGroup',
      type: 'world',
      layerId: 'layer_world_items',
      x: 0,
      y: 0,
      width: 16,
      height: 16,
      opacity: 0,
      fillOpacity: 0
    }),
    createShapeEntity({
      id: 'entHazardSpike',
      scriptId: 'hazardSpike',
      type: 'world',
      layerId: 'layer_world_items',
      parentId: 'entInteractiveGroup',
      x: 1320,
      y: 860,
      width: 80,
      height: 32,
      zIndex: 1,
      color: GREYBOX_COLORS.hazard,
      tags: ['Hazard'],
      components: { Collider: { data: [{ type: 'trigger', width: 80, height: 32, enabled: true }] } }
    }),
    createShapeEntity({
      id: 'entGoalZone',
      scriptId: 'goalZone',
      type: 'world',
      layerId: 'layer_world_items',
      parentId: 'entInteractiveGroup',
      x: 1580,
      y: 828,
      width: 64,
      height: 96,
      zIndex: 1,
      color: GREYBOX_COLORS.goal,
      tags: ['Goal'],
      components: { Collider: { data: [{ type: 'trigger', width: 64, height: 96, enabled: true }] } }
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
      id: 'entHudScore',
      scriptId: 'hudScore',
      type: 'ui',
      layerId: 'layer_ui_hud',
      parentId: 'entHudGroup',
      x: -780,
      y: -484,
      width: 240,
      height: 36,
      value: 'Score: 0',
      fontSize: 22,
      color: GREYBOX_COLORS.text,
      align: 'left'
    }),
    createTextEntity({
      id: 'entHudStatus',
      scriptId: 'hudStatus',
      type: 'ui',
      layerId: 'layer_ui_hud',
      parentId: 'entHudGroup',
      x: 0,
      y: -484,
      width: 640,
      height: 32,
      value: 'A/D: Move | Space: Jump | S: Drop | R: Restart',
      fontSize: 18,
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
        { id: 'layer_world_level', scriptId: 'levelLayer', zIndex: 0, visible: true, locked: false },
        { id: 'layer_world_items', scriptId: 'itemsLayer', zIndex: 1, visible: true, locked: false },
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
      { id: 'score', name: 'score', type: 'number', defaultValue: 0 },
      { id: 'gameState', name: 'gameState', type: 'string', defaultValue: 'playing' }
    ],
    tags: ['Untagged', 'Player', 'Solid', 'OneWay', 'Collectible', 'Hazard', 'Goal'],
    scenes: [mainScene],
    prefabs: [],
    scripts: [playerScript, coinScript, cameraScript],
    folders: []
  });
}
