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

  const camFollow = createNodeFromBlueprint('actionCameraFollow', {
    position: { x: 48, y: 48 },
    rootData: { execInMode: 'onSceneStart' },
    values: { targetEntity: 'player', smoothSpeed: 8, offsetX: 0, offsetY: 0 }
  });

  const getStateMove = createNodeFromBlueprint('variableGet', {
    position: { x: 48, y: 240 },
    rootData: {
      scope: 'Global',
      variableId: 'gameState',
      items: [{ variableId: 'gameState', value: 'playing', dataType: 'string' }]
    }
  });
  const guardMove = createNodeFromBlueprint('stateMachineGuard', {
    position: { x: 336, y: 240 },
    rootData: { execInMode: 'onTick' },
    values: { state: 'playing', allowedStates: 'playing' }
  });
  const axis = createNodeFromBlueprint('calculateAxis2d', {
    position: { x: 624, y: 240 },
    values: { upKey: 'w', downKey: 's', rightKey: 'd', leftKey: 'a' }
  });
  const mulX = createNodeFromBlueprint('mathMultiply', { position: { x: 624, y: 336 }, values: { v0: 0, v1: 300 } });
  const moveNode = createNodeFromBlueprint('moveAndSlide', {
    position: { x: 912, y: 240 },
    values: { targetEntity: 'self', velocityX: 0, velocityY: 0, oneWayTag: 'OneWay' }
  });

  const keyJump = createNodeFromBlueprint('getKeyState', { position: { x: 48, y: 480 }, values: { key: 'space', mode: 'justPressed' } });
  const physInfo = createNodeFromBlueprint('getPhysics', { position: { x: 48, y: 576 }, addOutputs: ['isGrounded'], values: { targetEntity: 'self' } });
  const canJump = createNodeFromBlueprint('logicAnd', { position: { x: 336, y: 528 } });
  const branchJump = createNodeFromBlueprint('logicBranch', { position: { x: 624, y: 480 }, rootData: { execInMode: 'onTick' } });
  const setJumpVel = createNodeFromBlueprint('setPhysics', {
    position: { x: 912, y: 480 },
    addInputs: ['velocityY'],
    values: { targetEntity: 'self', velocityY: -620 }
  });

  const hazardTrigger = createNodeFromBlueprint('triggerZone', {
    position: { x: 48, y: 744 },
    rootData: { execInMode: 'onTick' },
    values: { targetEntity: 'self', tag: 'Hazard' }
  });
  const shakeHazard = createNodeFromBlueprint('actionShakeTransform', {
    position: { x: 336, y: 744 },
    values: { targetEntity: 'player', intensity: 12, duration: 0.2 }
  });
  const restartOnHazard = createNodeFromBlueprint('restartScene', { position: { x: 624, y: 744 } });
  const goalTrigger = createNodeFromBlueprint('triggerZone', {
    position: { x: 48, y: 864 },
    rootData: { execInMode: 'onTick' },
    values: { targetEntity: 'self', tag: 'Goal' }
  });
  const hudWin = createNodeFromBlueprint('setText', {
    position: { x: 336, y: 864 },
    addInputs: ['value'],
    values: { targetEntity: 'hudStatus', value: 'Goal Reached! Press R to Restart' }
  });
  const keyRestart = createNodeFromBlueprint('getKeyState', { position: { x: 624, y: 864 }, values: { key: 'r', mode: 'justPressed' } });
  const branchRestart = createNodeFromBlueprint('logicBranch', { position: { x: 912, y: 864 }, rootData: { execInMode: 'onTick' } });
  const restartOnKey = createNodeFromBlueprint('restartScene', { position: { x: 1200, y: 864 } });

  const playerScript = createScriptTemplate({
    id: playerScriptId,
    projectId,
    scriptId: 'platformerPlayerScript',
    type: 'component',
    localVariables: [],
    nodes: [
      camFollow,
      getStateMove, guardMove, axis, mulX, moveNode,
      keyJump, physInfo, canJump, branchJump, setJumpVel,
      hazardTrigger, shakeHazard, restartOnHazard,
      goalTrigger, hudWin, keyRestart, branchRestart, restartOnKey
    ],
    edges: [
      createEdge(getStateMove.id, 'value', guardMove.id, 'state'),
      createEdge(guardMove.id, 'onAllowed', axis.id, 'execIn'),
      createEdge(axis.id, 'execOut', moveNode.id, 'execIn'),
      createEdge(axis.id, 'axisX', mulX.id, 'v0'),
      createEdge(mulX.id, 'result', moveNode.id, 'velocityX'),

      createEdge(keyJump.id, 'isDown', canJump.id, 'v0'),
      createEdge(physInfo.id, 'isGrounded', canJump.id, 'v1'),
      createEdge(canJump.id, 'result', branchJump.id, 'condition'),
      createEdge(branchJump.id, 'onTrue', setJumpVel.id, 'execIn'),

      createEdge(hazardTrigger.id, 'onEnter', shakeHazard.id, 'execIn'),
      createEdge(shakeHazard.id, 'onComplete', restartOnHazard.id, 'execIn'),
      createEdge(goalTrigger.id, 'onEnter', hudWin.id, 'execIn'),
      createEdge(keyRestart.id, 'isDown', branchRestart.id, 'condition'),
      createEdge(branchRestart.id, 'onTrue', restartOnKey.id, 'execIn')
    ],
    groups: [
      createVisualGroup({ title: 'Camera Init', nodeIds: [camFollow.id], collapsed: false }),
      createVisualGroup({ title: 'Horizontal Movement', nodeIds: [getStateMove.id, guardMove.id, axis.id, mulX.id, moveNode.id], collapsed: false }),
      createVisualGroup({ title: 'Jump', nodeIds: [keyJump.id, physInfo.id, canJump.id, branchJump.id, setJumpVel.id], collapsed: false }),
      createVisualGroup({
        title: 'Hazard & Goal',
        nodeIds: [hazardTrigger.id, shakeHazard.id, restartOnHazard.id, goalTrigger.id, hudWin.id, keyRestart.id, branchRestart.id, restartOnKey.id],
        collapsed: false
      })
    ]
  });

  const coinTrigger = createNodeFromBlueprint('triggerZone', {
    position: { x: 48, y: 48 },
    rootData: { execInMode: 'onTick' },
    values: { targetEntity: 'self', tag: 'Player' }
  });
  const getScore = createNodeFromBlueprint('variableGet', {
    position: { x: 48, y: 144 },
    rootData: {
      scope: 'Global',
      variableId: 'score',
      items: [{ variableId: 'score', value: 0, dataType: 'number' }]
    }
  });
  const addScore = createNodeFromBlueprint('mathAdd', { position: { x: 336, y: 144 }, values: { v0: 0, v1: 1 } });
  const setScore = createNodeFromBlueprint('variableSet', {
    position: { x: 336, y: 48 },
    rootData: {
      scope: 'Global',
      variableId: 'score',
      items: [{ variableId: 'score', value: 0, dataType: 'number' }]
    }
  });
  const fmtScore = createNodeFromBlueprint('stringFormat', { position: { x: 624, y: 144 }, values: { format: 'Score: {v0}' } });
  const updateScoreHud = createNodeFromBlueprint('setText', {
    position: { x: 624, y: 48 },
    addInputs: ['value'],
    values: { targetEntity: 'hudScore' }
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
    nodes: [coinTrigger, getScore, addScore, setScore, fmtScore, updateScoreHud, destroyCoin],
    edges: [
      createEdge(getScore.id, 'value', addScore.id, 'v0'),
      createEdge(addScore.id, 'result', setScore.id, 'value'),
      createEdge(coinTrigger.id, 'onEnter', setScore.id, 'execIn'),
      createEdge(setScore.id, 'execOut', updateScoreHud.id, 'execIn'),
      createEdge(setScore.id, 'valueOut', fmtScore.id, 'v0'),
      createEdge(fmtScore.id, 'result', updateScoreHud.id, 'value'),
      createEdge(updateScoreHud.id, 'execOut', destroyCoin.id, 'execIn')
    ],
    groups: [
      createVisualGroup({
        title: 'Pickup & Score',
        nodeIds: [coinTrigger.id, getScore.id, addScore.id, setScore.id, fmtScore.id, updateScoreHud.id, destroyCoin.id],
        collapsed: false
      })
    ]
  });

  const makeSolid = (id, sId, x, y, width, height, color = GREYBOX_COLORS.solid, tags = ['Solid']) =>
    createShapeEntity({
      id,
      scriptId: sId,
      type: 'world',
      x,
      y,
      width,
      height,
      color,
      tags,
      components: { Collider: { data: [{ type: 'solid', width, height, enabled: true }] } }
    });

  const makeCoin = (id, sId, x, y) =>
    createShapeEntity({
      id,
      scriptId: sId,
      type: 'world',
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
    createBackgroundEntity({ type: 'world' }),
    createShapeEntity({
      id: 'entPlayer',
      scriptId: 'player',
      type: 'world',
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
    makeSolid('entGround', 'ground', 960, 900, 1800, 48),
    makeSolid('entPlat1', 'plat1', 640, 760, 220, 28),
    makeSolid('entPlat2', 'plat2', 1120, 620, 220, 28),
    makeSolid('entOneWayPlat', 'oneWayPlat', 880, 690, 180, 20, GREYBOX_COLORS.oneWay, ['OneWay']),
    makeCoin('entCoin1', 'coin1', 640, 710),
    makeCoin('entCoin2', 'coin2', 880, 640),
    makeCoin('entCoin3', 'coin3', 1120, 570),
    createShapeEntity({
      id: 'entHazardSpike',
      scriptId: 'hazardSpike',
      type: 'world',
      x: 920,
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
      x: 1580,
      y: 828,
      width: 64,
      height: 96,
      zIndex: 1,
      color: GREYBOX_COLORS.goal,
      tags: ['Goal'],
      components: { Collider: { data: [{ type: 'trigger', width: 64, height: 96, enabled: true }] } }
    }),
    createTextEntity({
      id: 'entHudScore',
      scriptId: 'hudScore',
      type: 'ui',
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
      x: 0,
      y: -484,
      width: 640,
      height: 32,
      value: 'A/D: Move | Space: Jump | R: Restart',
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
    globalVariables: [
      { id: 'score', name: 'score', type: 'number', defaultValue: 0 },
      { id: 'gameState', name: 'gameState', type: 'string', defaultValue: 'playing' }
    ],
    tags: ['Untagged', 'Player', 'Solid', 'OneWay', 'Collectible', 'Hazard', 'Goal'],
    scenes: [mainScene],
    prefabs: [],
    scripts: [playerScript, coinScript],
    folders: []
  });
}
