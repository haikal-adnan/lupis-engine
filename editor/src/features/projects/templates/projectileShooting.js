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

export function buildProjectileShootingTemplate({ projectId, projectName, description = '' }) {
  const ts = Date.now();
  const sceneId = 'scene_main_' + ts;
  const shooterScriptId = 'script_psShooter_' + ts;
  const bulletScriptId = 'script_psBullet_' + ts;

  // Bullet script
  const launch = createNodeFromBlueprint('applyImpulse', {
    position: { x: 48, y: 48 },
    rootData: {
      execInMode: 'onSceneStart',
      valueModes: { impulseX: 'variable', impulseY: 'variable' },
      variableBindings: { impulseX: 'shotDirX', impulseY: 'shotDirY' },
      variableModifiers: {
        impulseX: { type: 'multiply', value: 780 },
        impulseY: { type: 'multiply', value: 780 }
      }
    },
    values: { targetEntity: 'self', impulseX: 0, impulseY: 0, useMass: false }
  });
  const lifeTimer = createNodeFromBlueprint('logicTimer', {
    position: { x: 336, y: 48 },
    rootData: { execInMode: 'onSceneStart' },
    values: { duration: 2.0, isLooping: false, reset: false }
  });
  const destroyLife = createNodeFromBlueprint('entityDestroy', {
    position: { x: 624, y: 48 },
    values: { targetEntity: 'self', destroyParent: false }
  });

  const hitTarget = createNodeFromBlueprint('triggerZone', {
    position: { x: 48, y: 264 },
    rootData: { execInMode: 'onTick' },
    values: { targetEntity: 'self', tag: 'Target' }
  });
  const incHits = createNodeFromBlueprint('variableSet', {
    position: { x: 336, y: 264 },
    rootData: {
      scope: 'Global',
      variableId: 'hits',
      valueModes: { value: 'variable' },
      variableBindings: { value: 'hits' },
      variableModifiers: { value: { type: 'add', value: 1 } },
      items: [{ variableId: 'hits', value: 0, dataType: 'number' }]
    }
  });
  const hudHits = createNodeFromBlueprint('setText', {
    position: { x: 624, y: 264 },
    addInputs: ['value'],
    values: { targetEntity: 'hudHits', value: 'Hits: {global(hits)}' }
  });
  const destroyOnHit = createNodeFromBlueprint('entityDestroy', {
    position: { x: 912, y: 264 },
    values: { targetEntity: 'self', destroyParent: false }
  });

  const bulletScript = createScriptTemplate({
    id: bulletScriptId,
    projectId,
    scriptId: 'projBulletScript',
    type: 'component',
    localVariables: [],
    nodes: [launch, lifeTimer, destroyLife, hitTarget, incHits, hudHits, destroyOnHit],
    edges: [
      createEdge(lifeTimer.id, 'onComplete', destroyLife.id, 'execIn'),
      createEdge(hitTarget.id, 'onEnter', incHits.id, 'execIn'),
      createEdge(incHits.id, 'execOut', hudHits.id, 'execIn'),
      createEdge(hudHits.id, 'execOut', destroyOnHit.id, 'execIn')
    ],
    groups: [
      createVisualGroup({ title: 'Launch & Lifetime', nodeIds: [launch.id, lifeTimer.id, destroyLife.id], collapsed: true }),
      createVisualGroup({ title: 'Hit Target & Score', nodeIds: [hitTarget.id, incHits.id, hudHits.id, destroyOnHit.id], collapsed: true })
    ]
  });

  const bulletPrefab = createPrefabTemplate({
    id: 'prefab_projBullet',
    projectId,
    scriptId: 'bulletPrefab',
    type: 'world',
    data: createShapeEntity({
      id: 'entProjBulletPrefab',
      scriptId: 'bulletPrefab',
      type: 'world',
      shapeType: 'circle',
      x: 0,
      y: 0,
      width: 16,
      height: 16,
      color: GREYBOX_COLORS.collectible,
      tags: ['Bullet'],
      components: {
        Physics: { enabled: true, motionMode: 'topdown', type: 'dynamic', gravityScale: 0, drag: 0 },
        Collider: { data: [{ type: 'trigger', width: 16, height: 16, enabled: true }] },
        ScriptController: { data: [{ assetId: bulletScriptId, active: true }] }
      }
    }),
    children: []
  });

  // Turret / shooter script (manual pointer aim + Space to fire)
  const turretPos = createNodeFromBlueprint('getTransform', { position: { x: 48, y: 48 }, addOutputs: ['x', 'y'], values: { targetEntity: 'self' } });
  const pointerPos = createNodeFromBlueprint('getPointerPosition', { position: { x: 48, y: 192 } });
  const aimDir = createNodeFromBlueprint('mathDirection2d', { position: { x: 336, y: 48 }, values: { fromX: 0, fromY: 0, toX: 960, toY: 540 } });
  const saveAim = createNodeFromBlueprint('variableSet', {
    position: { x: 624, y: 48 },
    rootData: {
      execInMode: 'onTick',
      scope: 'Global',
      variableId: 'shotDirX',
      items: [
        { variableId: 'shotDirX', value: 1, dataType: 'number' },
        { variableId: 'shotDirY', value: 0, dataType: 'number' },
        { variableId: 'shotAngle', value: 0, dataType: 'number' }
      ]
    }
  });
  const setTurretRot = createNodeFromBlueprint('setTransform', {
    position: { x: 912, y: 48 },
    rootData: { valueModes: { rotation: 'variable' }, variableBindings: { rotation: 'shotAngle' } },
    addInputs: ['rotation'],
    values: { targetEntity: 'self', rotation: 0 }
  });

  const keyFire = createNodeFromBlueprint('getKeyState', { position: { x: 48, y: 432 }, values: { key: 'space', mode: 'down' } });
  const branchFire = createNodeFromBlueprint('logicBranch', { position: { x: 336, y: 432 }, rootData: { execInMode: 'onTick' } });
  const fireCooldown = createNodeFromBlueprint('logicCooldown', { position: { x: 624, y: 432 }, values: { duration: 0.22 } });
  const spawnBullet = createNodeFromBlueprint('entitySpawn', {
    position: { x: 912, y: 432 },
    values: { prefabName: 'bulletPrefab', x: 420, y: 540, layerId: 'actorLayer', zIndex: 2, customId: '' }
  });

  const shooterScript = createScriptTemplate({
    id: shooterScriptId,
    projectId,
    scriptId: 'shooterTurretScript',
    type: 'component',
    localVariables: [],
    nodes: [turretPos, pointerPos, aimDir, saveAim, setTurretRot, keyFire, branchFire, fireCooldown, spawnBullet],
    edges: [
      createEdge(turretPos.id, 'x', aimDir.id, 'fromX'),
      createEdge(turretPos.id, 'y', aimDir.id, 'fromY'),
      createEdge(pointerPos.id, 'worldX', aimDir.id, 'toX'),
      createEdge(pointerPos.id, 'worldY', aimDir.id, 'toY'),
      createEdge(aimDir.id, 'directionX', saveAim.id, 'value'),
      createEdge(aimDir.id, 'directionY', saveAim.id, 'value1'),
      createEdge(aimDir.id, 'angle', saveAim.id, 'value2'),
      createEdge(saveAim.id, 'execOut', setTurretRot.id, 'execIn'),

      createEdge(keyFire.id, 'isDown', branchFire.id, 'condition'),
      createEdge(branchFire.id, 'onTrue', fireCooldown.id, 'execIn'),
      createEdge(fireCooldown.id, 'onReady', spawnBullet.id, 'execIn')
    ],
    groups: [
      createVisualGroup({ title: 'Pointer Aim', nodeIds: [turretPos.id, pointerPos.id, aimDir.id, saveAim.id, setTurretRot.id], collapsed: true }),
      createVisualGroup({ title: 'Fire Prefab Bullet', nodeIds: [keyFire.id, branchFire.id, fireCooldown.id, spawnBullet.id], collapsed: true })
    ]
  });

  const makeTarget = (id, sId, y) =>
    createShapeEntity({
      id,
      scriptId: sId,
      type: 'world',
      layerId: 'layer_world_targets',
      x: 1380,
      y,
      width: 64,
      height: 64,
      color: GREYBOX_COLORS.hazard,
      tags: ['Target'],
      components: { Collider: { data: [{ type: 'trigger', width: 64, height: 64, enabled: true }] } }
    });

  const entities = [
    createBackgroundEntity({ type: 'world', layerId: 'layer_world_bg' }),
    createShapeEntity({
      id: 'entTurret',
      scriptId: 'turret',
      type: 'world',
      layerId: 'layer_world_actors',
      x: 420,
      y: 540,
      width: 56,
      height: 36,
      zIndex: 2,
      color: GREYBOX_COLORS.player,
      tags: ['Player'],
      components: { ScriptController: { data: [{ assetId: shooterScriptId, active: true }] } }
    }),
    makeTarget('entTarget1', 'target1', 320),
    makeTarget('entTarget2', 'target2', 540),
    makeTarget('entTarget3', 'target3', 760),
    createShapeEntity({ id: 'entHudGroup', scriptId: 'hudGroup', type: 'ui', layerId: 'layer_ui_hud', x: 0, y: 0, width: 16, height: 16, opacity: 0, fillOpacity: 0 }),
    createTextEntity({
      id: 'entHudTitle',
      scriptId: 'hudTitle',
      type: 'ui',
      layerId: 'layer_ui_hud',
      parentId: 'entHudGroup',
      x: 0,
      y: -484,
      width: 640,
      height: 32,
      value: 'Mouse: Aim | Space: Fire Projectile',
      fontSize: 18,
      color: GREYBOX_COLORS.text,
      align: 'center'
    }),
    createTextEntity({
      id: 'entHudHits',
      scriptId: 'hudHits',
      type: 'ui',
      layerId: 'layer_ui_hud',
      parentId: 'entHudGroup',
      x: 0,
      y: -444,
      width: 240,
      height: 32,
      value: 'Hits: 0',
      fontSize: 20,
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
        { id: 'layer_world_targets', scriptId: 'targetLayer', zIndex: 0, visible: true, locked: false },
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
      { id: 'shotDirX', name: 'shotDirX', type: 'number', defaultValue: 1 },
      { id: 'shotDirY', name: 'shotDirY', type: 'number', defaultValue: 0 },
      { id: 'shotAngle', name: 'shotAngle', type: 'number', defaultValue: 0 },
      { id: 'hits', name: 'hits', type: 'number', defaultValue: 0 }
    ],
    tags: ['Untagged', 'Player', 'Target', 'Bullet'],
    scenes: [mainScene],
    prefabs: [bulletPrefab],
    scripts: [shooterScript, bulletScript],
    folders: []
  });
}
