import {
  GREYBOX_COLORS,
  createShapeEntity,
  createTextEntity,
  createBackgroundEntity,
  createPrefabTemplate,
  createSceneTemplate,
  createNodeFromBlueprint,
  createEdge,
  createVisualGroup,
  createScriptTemplate,
  createProjectPayload
} from './templateHelpers.js';

export function buildArcadeShooterTemplate({ projectId, projectName, description = '' }) {
  const ts = Date.now();
  const sceneId = 'scene_main_' + ts;
  const playerScriptId = 'script_shooterPlayer_' + ts;
  const spawnerScriptId = 'script_waveSpawner_' + ts;
  const bulletScriptId = 'script_bullet_' + ts;
  const enemyScriptId = 'script_enemy_' + ts;

  const bVel = createNodeFromBlueprint('applyImpulse', {
    position: { x: 48, y: 48 },
    rootData: { execInMode: 'onSceneStart' },
    values: { targetEntity: 'self', impulseX: 0, impulseY: -720, useMass: false }
  });
  const bHit = createNodeFromBlueprint('triggerZone', {
    position: { x: 48, y: 240 },
    rootData: { execInMode: 'onTick' },
    values: { targetEntity: 'self', tag: 'Enemy' }
  });
  const bDestroyEnemy = createNodeFromBlueprint('entityDestroy', {
    position: { x: 336, y: 240 },
    values: { targetEntity: 'self', destroyParent: false }
  });
  const bSetScore = createNodeFromBlueprint('variableSet', {
    position: { x: 624, y: 240 },
    rootData: {
      scope: 'Global',
      variableId: 'score',
      items: [{ variableId: 'score', value: 0, dataType: 'number' }],
      valueModes: { value: 'variable' },
      variableBindings: { value: 'score' },
      variableModifiers: { value: { type: 'add', value: 10 } }
    }
  });
  const bUpdateScore = createNodeFromBlueprint('setText', {
    position: { x: 912, y: 240 },
    addInputs: ['value'],
    values: { targetEntity: 'hudScore', value: 'Score: {global(score)}' }
  });
  const bDestroySelf = createNodeFromBlueprint('entityDestroy', {
    position: { x: 1200, y: 240 },
    values: { targetEntity: 'self', destroyParent: false }
  });

  const bulletScript = createScriptTemplate({
    id: bulletScriptId,
    projectId,
    scriptId: 'bulletScript',
    type: 'component',
    localVariables: [],
    nodes: [bVel, bHit, bDestroyEnemy, bSetScore, bUpdateScore, bDestroySelf],
    edges: [
      createEdge(bHit.id, 'onEnter', bDestroyEnemy.id, 'execIn'),
      createEdge(bHit.id, 'otherEntity', bDestroyEnemy.id, 'targetEntity'),
      createEdge(bDestroyEnemy.id, 'execOut', bSetScore.id, 'execIn'),
      createEdge(bSetScore.id, 'execOut', bUpdateScore.id, 'execIn'),
      createEdge(bUpdateScore.id, 'execOut', bDestroySelf.id, 'execIn')
    ],
    groups: [
      createVisualGroup({
        title: 'Bullet Hit & Score',
        nodeIds: [bHit.id, bDestroyEnemy.id, bSetScore.id, bUpdateScore.id, bDestroySelf.id],
        collapsed: true
      })
    ]
  });

  const eVel = createNodeFromBlueprint('applyImpulse', {
    position: { x: 48, y: 48 },
    rootData: { execInMode: 'onSceneStart' },
    values: { targetEntity: 'self', impulseX: 0, impulseY: 220, useMass: false }
  });
  const eHitPlayer = createNodeFromBlueprint('triggerZone', {
    position: { x: 48, y: 240 },
    rootData: { execInMode: 'onTick' },
    values: { targetEntity: 'self', tag: 'Player' }
  });
  const eSaveBest = createNodeFromBlueprint('storageSet', {
    position: { x: 336, y: 240 },
    rootData: {
      valueModes: { value: 'variable' },
      variableBindings: { value: 'score' }
    },
    values: { key: 'arcade_high_score', value: 0 }
  });
  const eClearEnemies = createNodeFromBlueprint('entityDestroyByTag', { position: { x: 624, y: 240 }, values: { tag: 'Enemy' } });
  const eNotify = createNodeFromBlueprint('uiNotification', {
    position: { x: 912, y: 240 },
    values: { source: 'Arcade Shooter', message: 'Game Over - Restarting' }
  });
  const eRestart = createNodeFromBlueprint('restartScene', { position: { x: 1200, y: 240 } });

  const enemyScript = createScriptTemplate({
    id: enemyScriptId,
    projectId,
    scriptId: 'enemyScript',
    type: 'component',
    localVariables: [],
    nodes: [eVel, eHitPlayer, eSaveBest, eClearEnemies, eNotify, eRestart],
    edges: [
      createEdge(eHitPlayer.id, 'onEnter', eSaveBest.id, 'execIn'),
      createEdge(eSaveBest.id, 'execOut', eClearEnemies.id, 'execIn'),
      createEdge(eClearEnemies.id, 'execOut', eNotify.id, 'execIn'),
      createEdge(eNotify.id, 'execOut', eRestart.id, 'execIn')
    ],
    groups: [
      createVisualGroup({
        title: 'Player Collision & Game Over',
        nodeIds: [eHitPlayer.id, eSaveBest.id, eClearEnemies.id, eNotify.id, eRestart.id],
        collapsed: true
      })
    ]
  });

  const bulletPrefab = createPrefabTemplate({
    id: 'prefab_bullet',
    projectId,
    scriptId: 'bulletPrefab',
    type: 'world',
    data: createShapeEntity({
      id: 'entBulletPrefab',
      scriptId: 'bulletPrefab',
      type: 'world',
      x: 0,
      y: 0,
      width: 10,
      height: 24,
      color: GREYBOX_COLORS.collectible,
      tags: ['Bullet'],
      components: {
        Physics: { enabled: true, motionMode: 'topdown', type: 'dynamic', gravityScale: 0, drag: 0 },
        Collider: { data: [{ type: 'trigger', width: 10, height: 24, enabled: true }] },
        ScriptController: { data: [{ assetId: bulletScriptId, active: true }] }
      }
    }),
    children: []
  });

  const enemyPrefab = createPrefabTemplate({
    id: 'prefab_enemy',
    projectId,
    scriptId: 'enemyPrefab',
    type: 'world',
    data: createShapeEntity({
      id: 'entEnemyPrefab',
      scriptId: 'enemyPrefab',
      type: 'world',
      x: 0,
      y: 0,
      width: 44,
      height: 44,
      color: GREYBOX_COLORS.enemy,
      tags: ['Enemy'],
      components: {
        Physics: { enabled: true, motionMode: 'topdown', type: 'dynamic', gravityScale: 0, drag: 0 },
        Collider: { data: [{ type: 'trigger', width: 44, height: 44, enabled: true }] },
        ScriptController: { data: [{ assetId: enemyScriptId, active: true }] }
      }
    }),
    children: []
  });

  const loadBest = createNodeFromBlueprint('storageGet', {
    position: { x: 48, y: 144 },
    values: { key: 'arcade_high_score', type: 'number', defaultValue: 0 }
  });
  const setBestVar = createNodeFromBlueprint('variableSet', {
    position: { x: 48, y: 48 },
    rootData: {
      execInMode: 'onSceneStart',
      scope: 'Global',
      variableId: 'highScore',
      items: [{ variableId: 'highScore', value: 0, dataType: 'number' }]
    }
  });
  const hudBestSet = createNodeFromBlueprint('setText', {
    position: { x: 336, y: 48 },
    addInputs: ['value'],
    values: { targetEntity: 'hudBest', value: 'Best: {global(highScore)}' }
  });

  const axis = createNodeFromBlueprint('calculateAxis2d', {
    position: { x: 48, y: 312 },
    rootData: { execInMode: 'onTick' },
    values: { upKey: 'w', downKey: 's', rightKey: 'd', leftKey: 'a' }
  });
  const moveShip = createNodeFromBlueprint('moveAndSlide', {
    position: { x: 336, y: 312 },
    values: { targetEntity: 'self', velocityX: 0, velocityY: 0, oneWayTag: '' }
  });

  const keyFire = createNodeFromBlueprint('getKeyState', { position: { x: 48, y: 504 }, values: { key: 'space', mode: 'down' } });
  const branchFire = createNodeFromBlueprint('logicBranch', { position: { x: 336, y: 504 }, rootData: { execInMode: 'onTick' } });
  const fireCooldown = createNodeFromBlueprint('logicCooldown', { position: { x: 624, y: 504 }, values: { duration: 0.2 } });
  const shipPos = createNodeFromBlueprint('getTransform', {
    position: { x: 624, y: 600 },
    addOutputs: ['x', 'y'],
    values: { targetEntity: 'self' }
  });
  const spawnBullet = createNodeFromBlueprint('entitySpawn', {
    position: { x: 912, y: 504 },
    values: { prefabName: 'bulletPrefab', x: 0, y: 0, layerId: 'actorLayer', zIndex: 2, customId: '' }
  });

  const spawnTimer = createNodeFromBlueprint('logicTimer', {
    position: { x: 48, y: 768 },
    rootData: { execInMode: 'onTick' },
    values: { duration: 1.5, isLooping: true, reset: false }
  });
  const randX = createNodeFromBlueprint('randomSmart', { position: { x: 48, y: 864 }, values: { min: 320, max: 1600 } });
  const spawnEnemy = createNodeFromBlueprint('entitySpawn', {
    position: { x: 336, y: 768 },
    values: { prefabName: 'enemyPrefab', x: 960, y: 80, layerId: 'actorLayer', zIndex: 2, customId: '' }
  });

  const playerScript = createScriptTemplate({
    id: playerScriptId,
    projectId,
    scriptId: 'shooterPlayerScript',
    type: 'component',
    localVariables: [],
    nodes: [
      axis, moveShip,
      keyFire, branchFire, fireCooldown, shipPos, spawnBullet
    ],
    edges: [
      createEdge(axis.id, 'execOut', moveShip.id, 'execIn'),
      createEdge(axis.id, 'axisX', moveShip.id, 'velocityX', { type: 'multiply', value: 420 }),

      createEdge(keyFire.id, 'isDown', branchFire.id, 'condition'),
      createEdge(branchFire.id, 'onTrue', fireCooldown.id, 'execIn'),
      createEdge(fireCooldown.id, 'onReady', spawnBullet.id, 'execIn'),
      createEdge(shipPos.id, 'x', spawnBullet.id, 'x'),
      createEdge(shipPos.id, 'y', spawnBullet.id, 'y')
    ],
    groups: [
      createVisualGroup({ title: 'Ship Movement', nodeIds: [axis.id, moveShip.id], collapsed: true }),
      createVisualGroup({ title: 'Fire Bullet', nodeIds: [keyFire.id, branchFire.id, fireCooldown.id, shipPos.id, spawnBullet.id], collapsed: true })
    ]
  });

  const spawnerScript = createScriptTemplate({
    id: spawnerScriptId,
    projectId,
    scriptId: 'waveSpawnerScript',
    type: 'component',
    localVariables: [],
    nodes: [
      loadBest, setBestVar, hudBestSet,
      spawnTimer, randX, spawnEnemy
    ],
    edges: [
      createEdge(loadBest.id, 'value', setBestVar.id, 'value'),
      createEdge(setBestVar.id, 'execOut', hudBestSet.id, 'execIn'),

      createEdge(spawnTimer.id, 'onComplete', spawnEnemy.id, 'execIn'),
      createEdge(randX.id, 'result', spawnEnemy.id, 'x')
    ],
    groups: [
      createVisualGroup({ title: 'Load High Score', nodeIds: [loadBest.id, setBestVar.id, hudBestSet.id], collapsed: true }),
      createVisualGroup({ title: 'Enemy Spawner', nodeIds: [spawnTimer.id, randX.id, spawnEnemy.id], collapsed: true })
    ]
  });

  const makeWall = (id, sId, parentId, x) =>
    createShapeEntity({
      id,
      scriptId: sId,
      type: 'world',
      layerId: 'layer_world_arena',
      parentId,
      x,
      y: 540,
      width: 32,
      height: 1080,
      color: GREYBOX_COLORS.solid,
      tags: ['Solid'],
      components: { Collider: { data: [{ type: 'solid', width: 32, height: 1080, enabled: true }] } }
    });

  const entities = [
    createBackgroundEntity({ type: 'world', layerId: 'layer_world_bg' }),
    createShapeEntity({
      id: 'entSpawnerController',
      scriptId: 'spawnerController',
      type: 'world',
      layerId: 'layer_world_arena',
      x: 0,
      y: 0,
      width: 16,
      height: 16,
      visible: false,
      components: {
        ScriptController: { data: [{ assetId: spawnerScriptId, active: true }] }
      }
    }),
    createShapeEntity({
      id: 'entShip',
      scriptId: 'ship',
      type: 'world',
      layerId: 'layer_world_actors',
      x: 960,
      y: 940,
      width: 56,
      height: 36,
      zIndex: 2,
      color: GREYBOX_COLORS.player,
      tags: ['Player'],
      components: {
        Physics: { enabled: true, motionMode: 'topdown', type: 'dynamic', gravityScale: 0, drag: 6 },
        Collider: { data: [{ type: 'solid', width: 56, height: 36, enabled: true }] },
        ScriptController: { data: [{ assetId: playerScriptId, active: true }] }
      }
    }),
    createShapeEntity({
      id: 'entWallsGroup',
      scriptId: 'wallsGroup',
      type: 'world',
      layerId: 'layer_world_arena',
      x: 0,
      y: 0,
      width: 16,
      height: 16,
      opacity: 0,
      fillOpacity: 0
    }),
    makeWall('entWallLeft', 'wallLeft', 'entWallsGroup', 260),
    makeWall('entWallRight', 'wallRight', 'entWallsGroup', 1660),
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
      id: 'entHudBest',
      scriptId: 'hudBest',
      type: 'ui',
      layerId: 'layer_ui_hud',
      parentId: 'entHudGroup',
      x: -780,
      y: -444,
      width: 240,
      height: 32,
      value: 'Best: 0',
      fontSize: 18,
      color: GREYBOX_COLORS.text,
      align: 'left'
    }),
    createTextEntity({
      id: 'entHudHint',
      scriptId: 'hudHint',
      type: 'ui',
      layerId: 'layer_ui_hud',
      parentId: 'entHudGroup',
      x: 0,
      y: -484,
      width: 520,
      height: 32,
      value: 'A/D: Move | Space: Fire',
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
        { id: 'layer_world_arena', scriptId: 'arenaLayer', zIndex: 0, visible: true, locked: false },
        { id: 'layer_world_actors', scriptId: 'actorLayer', zIndex: 1, visible: true, locked: false }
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
      { id: 'highScore', name: 'highScore', type: 'number', defaultValue: 0 }
    ],
    tags: ['Untagged', 'Player', 'Enemy', 'Bullet', 'Solid'],
    scenes: [mainScene],
    prefabs: [bulletPrefab, enemyPrefab],
    scripts: [playerScript, spawnerScript, bulletScript, enemyScript],
    folders: []
  });
}
