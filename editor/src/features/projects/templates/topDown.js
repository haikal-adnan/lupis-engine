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

export function buildTopDownTemplate({ projectId, projectName, description = '' }) {
  const ts = Date.now();
  const sceneId = 'scene_main_' + ts;
  const playerScriptId = 'script_topDownPlayer_' + ts;
  const projectileScriptId = 'script_projectile_' + ts;
  const hudScriptId = 'script_topDownHud_' + ts;

  const pInitVel = createNodeFromBlueprint('applyImpulse', {
    position: { x: 48, y: 48 },
    rootData: { execInMode: 'onSceneStart' },
    values: { targetEntity: 'self', impulseX: 600, impulseY: 0, useMass: false }
  });
  const pHitEnemy = createNodeFromBlueprint('triggerZone', {
    position: { x: 48, y: 240 },
    rootData: { execInMode: 'onTick' },
    values: { targetEntity: 'self', tag: 'Enemy' }
  });
  const pDestroyEnemy = createNodeFromBlueprint('entityDestroy', {
    position: { x: 336, y: 240 },
    values: { targetEntity: 'self', destroyParent: false }
  });
  const pDestroySelf = createNodeFromBlueprint('entityDestroy', {
    position: { x: 624, y: 240 },
    values: { targetEntity: 'self', destroyParent: false }
  });

  const projectileScript = createScriptTemplate({
    id: projectileScriptId,
    projectId,
    scriptId: 'projectileScript',
    type: 'component',
    localVariables: [],
    nodes: [pInitVel, pHitEnemy, pDestroyEnemy, pDestroySelf],
    edges: [
      createEdge(pHitEnemy.id, 'onEnter', pDestroyEnemy.id, 'execIn'),
      createEdge(pHitEnemy.id, 'otherEntity', pDestroyEnemy.id, 'targetEntity'),
      createEdge(pDestroyEnemy.id, 'execOut', pDestroySelf.id, 'execIn')
    ],
    groups: [
      createVisualGroup({ title: 'Hit Enemy', nodeIds: [pHitEnemy.id, pDestroyEnemy.id, pDestroySelf.id], collapsed: true })
    ]
  });

  const projectilePrefab = createPrefabTemplate({
    id: 'prefab_topDownProjectile',
    projectId,
    scriptId: 'projectilePrefab',
    type: 'world',
    data: createShapeEntity({
      id: 'entProjectilePrefab',
      scriptId: 'projectilePrefab',
      type: 'world',
      shapeType: 'circle',
      x: 0,
      y: 0,
      width: 16,
      height: 16,
      color: GREYBOX_COLORS.collectible,
      tags: ['Projectile'],
      components: {
        Physics: { enabled: true, motionMode: 'topdown', type: 'dynamic', gravityScale: 0, drag: 0 },
        Collider: { data: [{ type: 'trigger', width: 16, height: 16, enabled: true }] },
        ScriptController: { data: [{ assetId: projectileScriptId, active: true }] }
      }
    }),
    children: []
  });

  const camInit = createNodeFromBlueprint('actionCameraFollow', {
    position: { x: 48, y: 48 },
    rootData: { execInMode: 'onSceneStart' },
    values: { targetEntity: 'player', smoothSpeed: 8, offsetX: 0, offsetY: 0 }
  });
  const hpInit = createNodeFromBlueprint('uiBarSetFill', {
    position: { x: 336, y: 48 },
    values: { targetEntity: 'hpBarFill', value: 100, maxValue: 100, maxWidth: 240 }
  });

  const axis = createNodeFromBlueprint('calculateAxis2d', {
    position: { x: 48, y: 240 },
    rootData: { execInMode: 'onTick' },
    values: { upKey: 'w', downKey: 's', rightKey: 'd', leftKey: 'a' }
  });
  const norm = createNodeFromBlueprint('vectorNormalize', { position: { x: 336, y: 240 }, values: { x: 0, y: 0 } });
  const moveNode = createNodeFromBlueprint('moveAndSlide', {
    position: { x: 624, y: 240 },
    values: { targetEntity: 'self', velocityX: 0, velocityY: 0, oneWayTag: '' }
  });

  const keyShoot = createNodeFromBlueprint('getKeyState', { position: { x: 48, y: 480 }, values: { key: 'space', mode: 'down' } });
  const branchShoot = createNodeFromBlueprint('logicBranch', { position: { x: 336, y: 480 }, rootData: { execInMode: 'onTick' } });
  const shootCooldown = createNodeFromBlueprint('logicCooldown', { position: { x: 624, y: 480 }, values: { duration: 0.25 } });
  const playerTransform = createNodeFromBlueprint('getTransform', {
    position: { x: 624, y: 576 },
    addOutputs: ['x', 'y'],
    values: { targetEntity: 'self' }
  });
  const spawnProj = createNodeFromBlueprint('entitySpawn', {
    position: { x: 912, y: 480 },
    values: { prefabName: 'projectilePrefab', x: 0, y: 0, layerId: 'actorLayer', zIndex: 2, customId: '' }
  });

  const enemyTrigger = createNodeFromBlueprint('triggerZone', {
    position: { x: 48, y: 744 },
    rootData: { execInMode: 'onTick' },
    values: { targetEntity: 'self', tag: 'Enemy' }
  });
  const clampHp = createNodeFromBlueprint('mathClamp', {
    position: { x: 336, y: 840 },
    rootData: {
      valueModes: { value: 'variable' },
      variableBindings: { value: 'hp' },
      variableModifiers: { value: { type: 'subtract', value: 20 } }
    },
    values: { value: 100, min: 0, max: 100 }
  });
  const setHp = createNodeFromBlueprint('variableSet', {
    position: { x: 336, y: 744 },
    rootData: {
      scope: 'Global',
      variableId: 'hp',
      items: [{ variableId: 'hp', value: 100, dataType: 'number' }]
    }
  });
  const updateHpBar = createNodeFromBlueprint('uiBarSetFill', {
    position: { x: 624, y: 744 },
    values: { targetEntity: 'hpBarFill', value: 100, maxValue: 100, maxWidth: 240 }
  });

  const hudScript = createScriptTemplate({
    id: hudScriptId,
    projectId,
    scriptId: 'topDownHudScript',
    type: 'component',
    localVariables: [],
    nodes: [camInit, hpInit],
    edges: [
      createEdge(camInit.id, 'execOut', hpInit.id, 'execIn')
    ],
    groups: [
      createVisualGroup({ title: 'Camera & HP Init', nodeIds: [camInit.id, hpInit.id], collapsed: true })
    ]
  });

  const playerScript = createScriptTemplate({
    id: playerScriptId,
    projectId,
    scriptId: 'topDownPlayerScript',
    type: 'component',
    localVariables: [],
    nodes: [
      axis, norm, moveNode,
      keyShoot, branchShoot, shootCooldown, playerTransform, spawnProj,
      enemyTrigger, clampHp, setHp, updateHpBar
    ],
    edges: [
      createEdge(axis.id, 'execOut', moveNode.id, 'execIn'),
      createEdge(axis.id, 'axisX', norm.id, 'x'),
      createEdge(axis.id, 'axisY', norm.id, 'y'),
      createEdge(norm.id, 'x', moveNode.id, 'velocityX', { type: 'multiply', value: 300 }),
      createEdge(norm.id, 'y', moveNode.id, 'velocityY', { type: 'multiply', value: 300 }),

      createEdge(keyShoot.id, 'isDown', branchShoot.id, 'condition'),
      createEdge(branchShoot.id, 'onTrue', shootCooldown.id, 'execIn'),
      createEdge(shootCooldown.id, 'onReady', spawnProj.id, 'execIn'),
      createEdge(playerTransform.id, 'x', spawnProj.id, 'x'),
      createEdge(playerTransform.id, 'y', spawnProj.id, 'y'),

      createEdge(clampHp.id, 'result', setHp.id, 'value'),
      createEdge(enemyTrigger.id, 'onEnter', setHp.id, 'execIn'),
      createEdge(setHp.id, 'execOut', updateHpBar.id, 'execIn'),
      createEdge(setHp.id, 'valueOut', updateHpBar.id, 'value')
    ],
    groups: [
      createVisualGroup({ title: '8-Way Movement', nodeIds: [axis.id, norm.id, moveNode.id], collapsed: true }),
      createVisualGroup({ title: 'Shoot Projectile', nodeIds: [keyShoot.id, branchShoot.id, shootCooldown.id, playerTransform.id, spawnProj.id], collapsed: true }),
      createVisualGroup({ title: 'Enemy Damage', nodeIds: [enemyTrigger.id, clampHp.id, setHp.id, updateHpBar.id], collapsed: true })
    ]
  });

  const makeSolid = (id, sId, parentId, x, y, width, height) =>
    createShapeEntity({
      id,
      scriptId: sId,
      type: 'world',
      layerId: 'layer_world_arena',
      parentId,
      x,
      y,
      width,
      height,
      color: GREYBOX_COLORS.solid,
      tags: ['Solid'],
      components: { Collider: { data: [{ type: 'solid', width, height, enabled: true }] } }
    });

  const makeEnemy = (id, sId, parentId, x, y) =>
    createShapeEntity({
      id,
      scriptId: sId,
      type: 'world',
      layerId: 'layer_world_enemies',
      parentId,
      x,
      y,
      width: 48,
      height: 48,
      zIndex: 1,
      color: GREYBOX_COLORS.enemy,
      tags: ['Enemy'],
      components: { Collider: { data: [{ type: 'trigger', width: 48, height: 48, enabled: true }] } }
    });

  const entities = [
    createBackgroundEntity({ type: 'world', layerId: 'layer_world_bg' }),
    createShapeEntity({
      id: 'entHudController',
      scriptId: 'hudController',
      type: 'world',
      layerId: 'layer_world_actors',
      x: 0,
      y: 0,
      width: 16,
      height: 16,
      visible: false,
      components: { ScriptController: { data: [{ assetId: hudScriptId, active: true }] } }
    }),
    createShapeEntity({
      id: 'entPlayer',
      scriptId: 'player',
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
        Physics: { enabled: true, motionMode: 'topdown', type: 'dynamic', gravityScale: 0, drag: 6 },
        Collider: { data: [{ type: 'solid', width: 48, height: 48, enabled: true }] },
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
    makeSolid('entWallTop', 'wallTop', 'entWallsGroup', 960, 120, 1400, 32),
    makeSolid('entWallBottom', 'wallBottom', 'entWallsGroup', 960, 960, 1400, 32),
    makeSolid('entWallLeft', 'wallLeft', 'entWallsGroup', 260, 540, 32, 840),
    makeSolid('entWallRight', 'wallRight', 'entWallsGroup', 1660, 540, 32, 840),
    createShapeEntity({
      id: 'entEnemiesGroup',
      scriptId: 'enemiesGroup',
      type: 'world',
      layerId: 'layer_world_enemies',
      x: 0,
      y: 0,
      width: 16,
      height: 16,
      opacity: 0,
      fillOpacity: 0
    }),
    makeEnemy('entEnemy1', 'enemy1', 'entEnemiesGroup', 1120, 460),
    makeEnemy('entEnemy2', 'enemy2', 'entEnemiesGroup', 1240, 620),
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
    createShapeEntity({
      id: 'entHpBarBg',
      scriptId: 'hpBarBg',
      type: 'ui',
      layerId: 'layer_ui_hud',
      parentId: 'entHudGroup',
      x: -780,
      y: -476,
      width: 240,
      height: 20,
      zIndex: 1,
      color: GREYBOX_COLORS.uiOutline
    }),
    createShapeEntity({
      id: 'entHpBarFill',
      scriptId: 'hpBarFill',
      type: 'ui',
      layerId: 'layer_ui_hud',
      parentId: 'entHpBarBg',
      x: 0,
      y: 0,
      anchorX: 0,
      pivotX: 0,
      width: 240,
      height: 20,
      zIndex: 2,
      color: GREYBOX_COLORS.goal
    }),
    createTextEntity({
      id: 'entHudInfo',
      scriptId: 'hudInfo',
      type: 'ui',
      layerId: 'layer_ui_hud',
      parentId: 'entHudGroup',
      x: 0,
      y: -484,
      width: 520,
      height: 32,
      value: 'WASD: Move | Space: Shoot',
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
        { id: 'layer_world_enemies', scriptId: 'enemyLayer', zIndex: 1, visible: true, locked: false },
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
    globalVariables: [{ id: 'hp', name: 'hp', type: 'number', defaultValue: 100 }],
    tags: ['Untagged', 'Player', 'Enemy', 'Projectile', 'Solid'],
    scenes: [mainScene],
    prefabs: [projectilePrefab],
    scripts: [playerScript, projectileScript, hudScript],
    folders: []
  });
}
