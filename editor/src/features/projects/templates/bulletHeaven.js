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

export function buildBulletHeavenTemplate({ projectId, projectName, description = '' }) {
  const ts = Date.now();
  const sceneId = 'scene_main_' + ts;
  const playerScriptId = 'script_bhPlayer_' + ts;
  const boltScriptId = 'script_bhBolt_' + ts;
  const swarmScriptId = 'script_bhSwarm_' + ts;
  const runnerScriptId = 'script_bhRunner_' + ts;
  const tankScriptId = 'script_bhTank_' + ts;
  const gemScriptId = 'script_bhGem_' + ts;
  const spawnerScriptId = 'script_bhSpawner_' + ts;

  const makeEnemyChaseScript = (id, scriptId, speed) => {
    const eSelfPos = createNodeFromBlueprint('getTransform', {
      position: { x: 48, y: 48 },
      addOutputs: ['x', 'y'],
      values: { targetEntity: 'self' }
    });
    const ePlayerPos = createNodeFromBlueprint('getTransform', {
      position: { x: 48, y: 192 },
      addOutputs: ['x', 'y'],
      values: { targetEntity: 'player' }
    });
    const eChaseDir = createNodeFromBlueprint('mathDirection2d', {
      position: { x: 336, y: 48 },
      values: { fromX: 0, fromY: 0, toX: 0, toY: 0 }
    });
    const eMove = createNodeFromBlueprint('moveAndSlide', {
      position: { x: 624, y: 48 },
      rootData: { execInMode: 'onTick' },
      values: { targetEntity: 'self', velocityX: 0, velocityY: 0, oneWayTag: '' }
    });

    return createScriptTemplate({
      id,
      projectId,
      scriptId,
      type: 'component',
      localVariables: [],
      nodes: [eSelfPos, ePlayerPos, eChaseDir, eMove],
      edges: [
        createEdge(eSelfPos.id, 'x', eChaseDir.id, 'fromX'),
        createEdge(eSelfPos.id, 'y', eChaseDir.id, 'fromY'),
        createEdge(ePlayerPos.id, 'x', eChaseDir.id, 'toX'),
        createEdge(ePlayerPos.id, 'y', eChaseDir.id, 'toY'),
        createEdge(eChaseDir.id, 'directionX', eMove.id, 'velocityX', { type: 'multiply', value: speed }),
        createEdge(eChaseDir.id, 'directionY', eMove.id, 'velocityY', { type: 'multiply', value: speed })
      ],
      groups: [
        createVisualGroup({ title: 'Chase Player', nodeIds: [eSelfPos.id, ePlayerPos.id, eChaseDir.id, eMove.id], collapsed: true })
      ]
    });
  };

  const swarmScript = makeEnemyChaseScript(swarmScriptId, 'bhSwarmScript', 95);
  const runnerScript = makeEnemyChaseScript(runnerScriptId, 'bhRunnerScript', 160);
  const tankScript = makeEnemyChaseScript(tankScriptId, 'bhTankScript', 62);

  // --- Bolt Script (auto-aim launch, lifetime cleanup, hit enemy -> spawn XP gem) ---
  const launchBolt = createNodeFromBlueprint('applyImpulse', {
    position: { x: 48, y: 48 },
    rootData: {
      execInMode: 'onSceneStart',
      valueModes: { impulseX: 'variable', impulseY: 'variable' },
      variableBindings: { impulseX: 'boltDirX', impulseY: 'boltDirY' },
      variableModifiers: {
        impulseX: { type: 'multiply', value: 720 },
        impulseY: { type: 'multiply', value: 720 }
      }
    },
    values: { targetEntity: 'self', impulseX: 0, impulseY: 0, useMass: false }
  });
  const boltLifeTimer = createNodeFromBlueprint('logicTimer', {
    position: { x: 336, y: 48 },
    rootData: { execInMode: 'onSceneStart' },
    values: { duration: 1.8, isLooping: false, reset: false }
  });
  const destroyExpiredBolt = createNodeFromBlueprint('entityDestroy', {
    position: { x: 624, y: 48 },
    values: { targetEntity: 'self', destroyParent: false }
  });

  const boltHit = createNodeFromBlueprint('triggerZone', {
    position: { x: 48, y: 264 },
    rootData: { execInMode: 'onTick' },
    values: { targetEntity: 'self', tag: 'Enemy' }
  });
  const boltPos = createNodeFromBlueprint('getTransform', {
    position: { x: 336, y: 384 },
    addOutputs: ['x', 'y'],
    values: { targetEntity: 'self' }
  });
  const destroyEnemyHit = createNodeFromBlueprint('entityDestroy', {
    position: { x: 336, y: 264 },
    values: { targetEntity: 'self', destroyParent: false }
  });
  const spawnGem = createNodeFromBlueprint('entitySpawn', {
    position: { x: 624, y: 264 },
    values: { prefabName: 'gemPrefab', x: 0, y: 0, layerId: 'pickupLayer', zIndex: 1, customId: '' }
  });
  const incKills = createNodeFromBlueprint('variableSet', {
    position: { x: 912, y: 264 },
    rootData: {
      scope: 'Global',
      variableId: 'kills',
      valueModes: { value: 'variable' },
      variableBindings: { value: 'kills' },
      variableModifiers: { value: { type: 'add', value: 1 } },
      items: [{ variableId: 'kills', value: 0, dataType: 'number' }]
    }
  });
  const updateKillsHud = createNodeFromBlueprint('setText', {
    position: { x: 1200, y: 264 },
    addInputs: ['value'],
    values: { targetEntity: 'hudKills', value: 'Kills: {global(kills)}' }
  });
  const destroyBoltAfterHit = createNodeFromBlueprint('entityDestroy', {
    position: { x: 1488, y: 264 },
    values: { targetEntity: 'self', destroyParent: false }
  });

  const boltScript = createScriptTemplate({
    id: boltScriptId,
    projectId,
    scriptId: 'bhBoltScript',
    type: 'component',
    localVariables: [],
    nodes: [
      launchBolt, boltLifeTimer, destroyExpiredBolt,
      boltHit, boltPos, destroyEnemyHit, spawnGem, incKills, updateKillsHud, destroyBoltAfterHit
    ],
    edges: [
      createEdge(boltLifeTimer.id, 'onComplete', destroyExpiredBolt.id, 'execIn'),

      createEdge(boltHit.id, 'onEnter', destroyEnemyHit.id, 'execIn'),
      createEdge(boltHit.id, 'otherEntity', destroyEnemyHit.id, 'targetEntity'),
      createEdge(destroyEnemyHit.id, 'execOut', spawnGem.id, 'execIn'),
      createEdge(boltPos.id, 'x', spawnGem.id, 'x'),
      createEdge(boltPos.id, 'y', spawnGem.id, 'y'),
      createEdge(spawnGem.id, 'execOut', incKills.id, 'execIn'),
      createEdge(incKills.id, 'execOut', updateKillsHud.id, 'execIn'),
      createEdge(updateKillsHud.id, 'execOut', destroyBoltAfterHit.id, 'execIn')
    ],
    groups: [
      createVisualGroup({ title: 'Launch & Lifetime', nodeIds: [launchBolt.id, boltLifeTimer.id, destroyExpiredBolt.id], collapsed: true }),
      createVisualGroup({
        title: 'Hit Enemy & Drop XP',
        nodeIds: [boltHit.id, boltPos.id, destroyEnemyHit.id, spawnGem.id, incKills.id, updateKillsHud.id, destroyBoltAfterHit.id],
        collapsed: true
      })
    ]
  });

  // --- XP Gem Script (magnet pull + pickup + level up + wave escalation) ---
  const magSelfPos = createNodeFromBlueprint('getTransform', {
    position: { x: 48, y: 48 },
    addOutputs: ['x', 'y'],
    values: { targetEntity: 'self' }
  });
  const magPlayerPos = createNodeFromBlueprint('getTransform', {
    position: { x: 48, y: 192 },
    addOutputs: ['x', 'y'],
    values: { targetEntity: 'player' }
  });
  const saveMagCoords = createNodeFromBlueprint('variableSet', {
    position: { x: 336, y: 48 },
    rootData: {
      execInMode: 'onTick',
      scope: 'Local',
      variableId: 'gx',
      items: [
        { variableId: 'gx', value: 0, dataType: 'number' },
        { variableId: 'gy', value: 0, dataType: 'number' },
        { variableId: 'px', value: 0, dataType: 'number' },
        { variableId: 'py', value: 0, dataType: 'number' }
      ]
    }
  });
  const magDist = createNodeFromBlueprint('mathDistance2d', {
    position: { x: 336, y: 264 },
    rootData: {
      valueModes: { x1: 'variable', y1: 'variable', x2: 'variable', y2: 'variable' },
      variableBindings: { x1: 'gx', y1: 'gy', x2: 'px', y2: 'py' }
    },
    values: { x1: 0, y1: 0, x2: 0, y2: 0 }
  });
  const cmpMagnet = createNodeFromBlueprint('logicCompare', {
    position: { x: 624, y: 264 },
    values: { a: 999, b: 160, compare: 'less_equal' }
  });
  const branchMagnet = createNodeFromBlueprint('logicBranch', {
    position: { x: 912, y: 48 }
  });
  const magDir = createNodeFromBlueprint('mathDirection2d', {
    position: { x: 912, y: 192 },
    rootData: {
      valueModes: { fromX: 'variable', fromY: 'variable', toX: 'variable', toY: 'variable' },
      variableBindings: { fromX: 'gx', fromY: 'gy', toX: 'px', toY: 'py' }
    },
    values: { fromX: 0, fromY: 0, toX: 0, toY: 0 }
  });
  const moveGem = createNodeFromBlueprint('moveAndSlide', {
    position: { x: 1200, y: 48 },
    values: { targetEntity: 'self', velocityX: 0, velocityY: 0, oneWayTag: '' }
  });

  const gemTrigger = createNodeFromBlueprint('triggerZone', {
    position: { x: 48, y: 456 },
    rootData: { execInMode: 'onTick' },
    values: { targetEntity: 'self', tag: 'Player' }
  });
  const addXp = createNodeFromBlueprint('variableSet', {
    position: { x: 336, y: 456 },
    rootData: {
      scope: 'Global',
      variableId: 'xp',
      valueModes: { value: 'variable' },
      variableBindings: { value: 'xp' },
      variableModifiers: { value: { type: 'add', value: 10 } },
      items: [{ variableId: 'xp', value: 0, dataType: 'number' }]
    }
  });
  const updateXpBar = createNodeFromBlueprint('uiBarSetFill', {
    position: { x: 624, y: 456 },
    rootData: {
      valueModes: { value: 'variable', maxValue: 'variable' },
      variableBindings: { value: 'xp', maxValue: 'xpToNext' }
    },
    values: { targetEntity: 'xpBarFill', value: 0, maxValue: 40, maxWidth: 240 }
  });
  const cmpLvlUp = createNodeFromBlueprint('logicCompare', {
    position: { x: 624, y: 672 },
    rootData: {
      valueModes: { a: 'variable', b: 'variable' },
      variableBindings: { a: 'xp', b: 'xpToNext' }
    },
    values: { a: 0, b: 40, compare: 'greater_equal' }
  });
  const branchLvlUp = createNodeFromBlueprint('logicBranch', {
    position: { x: 912, y: 456 }
  });
  const incLevel = createNodeFromBlueprint('variableSet', {
    position: { x: 1200, y: 456 },
    rootData: {
      scope: 'Global',
      variableId: 'level',
      valueModes: { value: 'variable', value2: 'variable' },
      variableBindings: { value: 'level', value2: 'xpToNext' },
      variableModifiers: { value: { type: 'add', value: 1 }, value2: { type: 'add', value: 20 } },
      items: [
        { variableId: 'level', value: 1, dataType: 'number' },
        { variableId: 'xp', value: 0, dataType: 'number' },
        { variableId: 'xpToNext', value: 40, dataType: 'number' }
      ]
    },
    values: { value1: 0 }
  });
  const clampInterval = createNodeFromBlueprint('mathClamp', {
    position: { x: 1200, y: 648 },
    rootData: {
      valueModes: { value: 'variable' },
      variableBindings: { value: 'spawnInterval' },
      variableModifiers: { value: { type: 'subtract', value: 0.1 } }
    },
    values: { value: 1.2, min: 0.35, max: 1.2 }
  });
  const saveInterval = createNodeFromBlueprint('variableSet', {
    position: { x: 1488, y: 456 },
    rootData: {
      scope: 'Global',
      variableId: 'spawnInterval',
      items: [{ variableId: 'spawnInterval', value: 1.2, dataType: 'number' }]
    }
  });
  const updateLvlHud = createNodeFromBlueprint('setText', {
    position: { x: 1776, y: 456 },
    addInputs: ['value'],
    values: { targetEntity: 'hudLevel', value: 'Lv.{global(level)}' }
  });
  const resetXpBar = createNodeFromBlueprint('uiBarSetFill', {
    position: { x: 2064, y: 456 },
    rootData: {
      valueModes: { maxValue: 'variable' },
      variableBindings: { maxValue: 'xpToNext' }
    },
    values: { targetEntity: 'xpBarFill', value: 0, maxValue: 40, maxWidth: 240 }
  });
  const notifyLvl = createNodeFromBlueprint('uiNotification', {
    position: { x: 2352, y: 456 },
    values: { source: 'Bullet Heaven', message: 'Level Up! Wave faster' }
  });
  const destroyGem = createNodeFromBlueprint('entityDestroy', {
    position: { x: 2640, y: 456 },
    values: { targetEntity: 'self', destroyParent: false }
  });
  const destroyGemNoLvl = createNodeFromBlueprint('entityDestroy', {
    position: { x: 1200, y: 816 },
    values: { targetEntity: 'self', destroyParent: false }
  });

  const gemScript = createScriptTemplate({
    id: gemScriptId,
    projectId,
    scriptId: 'bhGemScript',
    type: 'component',
    localVariables: [
      { id: 'gx', name: 'gx', type: 'number', isExposed: true, defaultValue: 0 },
      { id: 'gy', name: 'gy', type: 'number', isExposed: true, defaultValue: 0 },
      { id: 'px', name: 'px', type: 'number', isExposed: true, defaultValue: 0 },
      { id: 'py', name: 'py', type: 'number', isExposed: true, defaultValue: 0 }
    ],
    nodes: [
      magSelfPos, magPlayerPos, saveMagCoords, magDist, cmpMagnet, branchMagnet, magDir, moveGem,
      gemTrigger, addXp, updateXpBar, cmpLvlUp, branchLvlUp, incLevel, clampInterval, saveInterval,
      updateLvlHud, resetXpBar, notifyLvl, destroyGem, destroyGemNoLvl
    ],
    edges: [
      createEdge(magSelfPos.id, 'x', saveMagCoords.id, 'value'),
      createEdge(magSelfPos.id, 'y', saveMagCoords.id, 'value1'),
      createEdge(magPlayerPos.id, 'x', saveMagCoords.id, 'value2'),
      createEdge(magPlayerPos.id, 'y', saveMagCoords.id, 'value3'),
      createEdge(magDist.id, 'result', cmpMagnet.id, 'a'),
      createEdge(cmpMagnet.id, 'result', branchMagnet.id, 'condition'),
      createEdge(saveMagCoords.id, 'execOut', branchMagnet.id, 'execIn'),
      createEdge(branchMagnet.id, 'onTrue', moveGem.id, 'execIn'),
      createEdge(magDir.id, 'directionX', moveGem.id, 'velocityX', { type: 'multiply', value: 340 }),
      createEdge(magDir.id, 'directionY', moveGem.id, 'velocityY', { type: 'multiply', value: 340 }),

      createEdge(gemTrigger.id, 'onEnter', addXp.id, 'execIn'),
      createEdge(addXp.id, 'execOut', updateXpBar.id, 'execIn'),
      createEdge(updateXpBar.id, 'execOut', branchLvlUp.id, 'execIn'),
      createEdge(cmpLvlUp.id, 'result', branchLvlUp.id, 'condition'),
      createEdge(branchLvlUp.id, 'onTrue', incLevel.id, 'execIn'),
      createEdge(incLevel.id, 'execOut', saveInterval.id, 'execIn'),
      createEdge(clampInterval.id, 'result', saveInterval.id, 'value'),
      createEdge(saveInterval.id, 'execOut', updateLvlHud.id, 'execIn'),
      createEdge(updateLvlHud.id, 'execOut', resetXpBar.id, 'execIn'),
      createEdge(resetXpBar.id, 'execOut', notifyLvl.id, 'execIn'),
      createEdge(notifyLvl.id, 'execOut', destroyGem.id, 'execIn'),
      createEdge(branchLvlUp.id, 'onFalse', destroyGemNoLvl.id, 'execIn')
    ],
    groups: [
      createVisualGroup({
        title: 'Gem Magnet Pull',
        nodeIds: [magSelfPos.id, magPlayerPos.id, saveMagCoords.id, magDist.id, cmpMagnet.id, branchMagnet.id, magDir.id, moveGem.id],
        collapsed: true
      }),
      createVisualGroup({
        title: 'Collect XP & Level Up',
        nodeIds: [
          gemTrigger.id, addXp.id, updateXpBar.id, cmpLvlUp.id, branchLvlUp.id,
          incLevel.id, clampInterval.id, saveInterval.id, updateLvlHud.id, resetXpBar.id, notifyLvl.id, destroyGem.id, destroyGemNoLvl.id
        ],
        collapsed: true
      })
    ]
  });

  // --- Player Script (8-way move, auto-aim & fire, damage & game over, world bounds clamp) ---
  const axis = createNodeFromBlueprint('calculateAxis2d', {
    position: { x: 48, y: 48 },
    rootData: { execInMode: 'onTick' },
    values: { upKey: 'w', downKey: 's', rightKey: 'd', leftKey: 'a' }
  });
  const norm = createNodeFromBlueprint('vectorNormalize', {
    position: { x: 336, y: 192 },
    values: { x: 0, y: 0 }
  });
  const moveNode = createNodeFromBlueprint('moveAndSlide', {
    position: { x: 624, y: 48 },
    values: { targetEntity: 'self', velocityX: 0, velocityY: 0, oneWayTag: '' }
  });

  const findSelfPos = createNodeFromBlueprint('getTransform', {
    position: { x: 48, y: 360 },
    addOutputs: ['x', 'y'],
    values: { targetEntity: 'self' }
  });
  const closestEnemy = createNodeFromBlueprint('findClosestByTag', {
    position: { x: 336, y: 360 },
    values: { tag: 'Enemy', fromX: 0, fromY: 0 }
  });
  const setNearestFound = createNodeFromBlueprint('variableSet', {
    position: { x: 624, y: 360 },
    rootData: {
      execInMode: 'onTick',
      scope: 'Local',
      variableId: 'nearestEnemy',
      items: [
        { variableId: 'nearestEnemy', value: '', dataType: 'string' },
        { variableId: 'hasEnemy', value: false, dataType: 'boolean' }
      ]
    }
  });
  const branchHasEnemy = createNodeFromBlueprint('logicBranch', {
    position: { x: 912, y: 360 },
    rootData: { valueModes: { condition: 'variable' }, variableBindings: { condition: 'hasEnemy' } }
  });
  const fireCooldown = createNodeFromBlueprint('logicCooldown', {
    position: { x: 1200, y: 360 },
    values: { duration: 0.45 }
  });
  const aimFromPos = createNodeFromBlueprint('getTransform', {
    position: { x: 1200, y: 504 },
    addOutputs: ['x', 'y'],
    values: { targetEntity: 'self' }
  });
  const aimToPos = createNodeFromBlueprint('getTransform', {
    position: { x: 1200, y: 648 },
    rootData: { valueModes: { targetEntity: 'variable' }, variableBindings: { targetEntity: 'nearestEnemy' } },
    addOutputs: ['x', 'y'],
    values: { targetEntity: '' }
  });
  const aimDir = createNodeFromBlueprint('mathDirection2d', {
    position: { x: 1488, y: 504 },
    values: { fromX: 0, fromY: 0, toX: 0, toY: 0 }
  });
  const saveBoltDir = createNodeFromBlueprint('variableSet', {
    position: { x: 1776, y: 360 },
    rootData: {
      scope: 'Global',
      variableId: 'boltDirX',
      items: [
        { variableId: 'boltDirX', value: 1, dataType: 'number' },
        { variableId: 'boltDirY', value: 0, dataType: 'number' }
      ]
    }
  });
  const spawnOrigin = createNodeFromBlueprint('getTransform', {
    position: { x: 1776, y: 528 },
    addOutputs: ['x', 'y'],
    values: { targetEntity: 'self' }
  });
  const spawnBolt = createNodeFromBlueprint('entitySpawn', {
    position: { x: 2064, y: 360 },
    values: { prefabName: 'boltPrefab', x: 0, y: 0, layerId: 'actorLayer', zIndex: 2, customId: '' }
  });

  const enemyHit = createNodeFromBlueprint('triggerZone', {
    position: { x: 48, y: 864 },
    rootData: { execInMode: 'onTick' },
    values: { targetEntity: 'self', tag: 'Enemy' }
  });
  const clampHp = createNodeFromBlueprint('mathClamp', {
    position: { x: 48, y: 1104 },
    rootData: {
      valueModes: { value: 'variable' },
      variableBindings: { value: 'hp' },
      variableModifiers: { value: { type: 'subtract', value: 15 } }
    },
    values: { value: 100, min: 0, max: 100 }
  });
  const setHp = createNodeFromBlueprint('variableSet', {
    position: { x: 336, y: 864 },
    rootData: {
      scope: 'Global',
      variableId: 'hp',
      items: [{ variableId: 'hp', value: 100, dataType: 'number' }]
    }
  });
  const updateHpBar = createNodeFromBlueprint('uiBarSetFill', {
    position: { x: 624, y: 864 },
    rootData: { valueModes: { value: 'variable' }, variableBindings: { value: 'hp' } },
    values: { targetEntity: 'hpBarFill', value: 100, maxValue: 100, maxWidth: 240 }
  });
  const cmpHpDead = createNodeFromBlueprint('logicCompare', {
    position: { x: 624, y: 1080 },
    rootData: { valueModes: { a: 'variable' }, variableBindings: { a: 'hp' } },
    values: { a: 100, b: 0, compare: 'less_equal' }
  });
  const branchDead = createNodeFromBlueprint('logicBranch', { position: { x: 912, y: 864 } });
  const cmpBest = createNodeFromBlueprint('logicCompare', {
    position: { x: 912, y: 1008 },
    rootData: {
      valueModes: { a: 'variable', b: 'variable' },
      variableBindings: { a: 'kills', b: 'bestKills' }
    },
    values: { a: 0, b: 0, compare: 'greater' }
  });
  const branchBest = createNodeFromBlueprint('logicBranch', { position: { x: 1200, y: 864 } });
  const saveBest = createNodeFromBlueprint('variableSet', {
    position: { x: 1488, y: 864 },
    rootData: {
      scope: 'Global',
      variableId: 'bestKills',
      valueModes: { value: 'variable' },
      variableBindings: { value: 'kills' },
      items: [{ variableId: 'bestKills', value: 0, dataType: 'number' }]
    }
  });
  const clearEnemies = createNodeFromBlueprint('entityDestroyByTag', {
    position: { x: 1776, y: 1080 },
    values: { tag: 'Enemy' }
  });
  const notifyOver = createNodeFromBlueprint('uiNotification', {
    position: { x: 2064, y: 1080 },
    values: { source: 'Bullet Heaven', message: 'Game Over - Restarting' }
  });
  const restartGame = createNodeFromBlueprint('restartScene', {
    position: { x: 2352, y: 1080 }
  });

  const clampReadPos = createNodeFromBlueprint('getTransform', {
    position: { x: 48, y: 1272 },
    addOutputs: ['x', 'y'],
    values: { targetEntity: 'self' }
  });
  const clampX = createNodeFromBlueprint('mathClamp', {
    position: { x: 336, y: 1272 },
    values: { value: 960, min: -458, max: 2378 }
  });
  const clampY = createNodeFromBlueprint('mathClamp', {
    position: { x: 336, y: 1440 },
    values: { value: 540, min: -338, max: 1418 }
  });
  const clampWritePos = createNodeFromBlueprint('setTransform', {
    position: { x: 624, y: 1272 },
    rootData: { execInMode: 'onTick' },
    addInputs: ['x', 'y'],
    values: { targetEntity: 'self' }
  });

  const playerScript = createScriptTemplate({
    id: playerScriptId,
    projectId,
    scriptId: 'bhPlayerScript',
    type: 'component',
    localVariables: [
      { id: 'nearestEnemy', name: 'nearestEnemy', type: 'string', isExposed: true, defaultValue: '' },
      { id: 'hasEnemy', name: 'hasEnemy', type: 'boolean', isExposed: true, defaultValue: false }
    ],
    nodes: [
      axis, norm, moveNode,
      findSelfPos, closestEnemy, setNearestFound, branchHasEnemy, fireCooldown,
      aimFromPos, aimToPos, aimDir, saveBoltDir, spawnOrigin, spawnBolt,
      enemyHit, clampHp, setHp, updateHpBar, cmpHpDead, branchDead, cmpBest, branchBest, saveBest, clearEnemies, notifyOver, restartGame,
      clampReadPos, clampX, clampY, clampWritePos
    ],
    edges: [
      createEdge(axis.id, 'execOut', moveNode.id, 'execIn'),
      createEdge(axis.id, 'axisX', norm.id, 'x'),
      createEdge(axis.id, 'axisY', norm.id, 'y'),
      createEdge(norm.id, 'x', moveNode.id, 'velocityX', { type: 'multiply', value: 300 }),
      createEdge(norm.id, 'y', moveNode.id, 'velocityY', { type: 'multiply', value: 300 }),

      createEdge(findSelfPos.id, 'x', closestEnemy.id, 'fromX'),
      createEdge(findSelfPos.id, 'y', closestEnemy.id, 'fromY'),
      createEdge(closestEnemy.id, 'targetEntity', setNearestFound.id, 'value'),
      createEdge(closestEnemy.id, 'found', setNearestFound.id, 'value1'),
      createEdge(setNearestFound.id, 'execOut', branchHasEnemy.id, 'execIn'),
      createEdge(branchHasEnemy.id, 'onTrue', fireCooldown.id, 'execIn'),
      createEdge(aimFromPos.id, 'x', aimDir.id, 'fromX'),
      createEdge(aimFromPos.id, 'y', aimDir.id, 'fromY'),
      createEdge(aimToPos.id, 'x', aimDir.id, 'toX'),
      createEdge(aimToPos.id, 'y', aimDir.id, 'toY'),
      createEdge(fireCooldown.id, 'onReady', saveBoltDir.id, 'execIn'),
      createEdge(aimDir.id, 'directionX', saveBoltDir.id, 'value'),
      createEdge(aimDir.id, 'directionY', saveBoltDir.id, 'value1'),
      createEdge(saveBoltDir.id, 'execOut', spawnBolt.id, 'execIn'),
      createEdge(spawnOrigin.id, 'x', spawnBolt.id, 'x'),
      createEdge(spawnOrigin.id, 'y', spawnBolt.id, 'y'),

      createEdge(enemyHit.id, 'onEnter', setHp.id, 'execIn'),
      createEdge(clampHp.id, 'result', setHp.id, 'value'),
      createEdge(setHp.id, 'execOut', updateHpBar.id, 'execIn'),
      createEdge(updateHpBar.id, 'execOut', branchDead.id, 'execIn'),
      createEdge(cmpHpDead.id, 'result', branchDead.id, 'condition'),
      createEdge(branchDead.id, 'onTrue', branchBest.id, 'execIn'),
      createEdge(cmpBest.id, 'result', branchBest.id, 'condition'),
      createEdge(branchBest.id, 'onTrue', saveBest.id, 'execIn'),
      createEdge(branchBest.id, 'onFalse', clearEnemies.id, 'execIn'),
      createEdge(saveBest.id, 'execOut', clearEnemies.id, 'execIn'),
      createEdge(clearEnemies.id, 'execOut', notifyOver.id, 'execIn'),
      createEdge(notifyOver.id, 'execOut', restartGame.id, 'execIn'),

      createEdge(clampReadPos.id, 'x', clampX.id, 'value'),
      createEdge(clampReadPos.id, 'y', clampY.id, 'value'),
      createEdge(clampX.id, 'result', clampWritePos.id, 'x'),
      createEdge(clampY.id, 'result', clampWritePos.id, 'y')
    ],
    groups: [
      createVisualGroup({ title: '8-Way Movement', nodeIds: [axis.id, norm.id, moveNode.id], collapsed: true }),
      createVisualGroup({
        title: 'Auto-Aim & Fire',
        nodeIds: [
          findSelfPos.id, closestEnemy.id, setNearestFound.id, branchHasEnemy.id, fireCooldown.id,
          aimFromPos.id, aimToPos.id, aimDir.id, saveBoltDir.id, spawnOrigin.id, spawnBolt.id
        ],
        collapsed: true
      }),
      createVisualGroup({
        title: 'Damage & Game Over',
        nodeIds: [enemyHit.id, clampHp.id, setHp.id, updateHpBar.id, cmpHpDead.id, branchDead.id, cmpBest.id, branchBest.id, saveBest.id, clearEnemies.id, notifyOver.id, restartGame.id],
        collapsed: true
      }),
      createVisualGroup({
        title: 'World Bounds Clamp',
        nodeIds: [clampReadPos.id, clampX.id, clampY.id, clampWritePos.id],
        collapsed: true
      })
    ]
  });

  // --- Spawner Script (radial spawn around player, enemy cap, 3 prefabs, escalating interval) ---
  const camInit = createNodeFromBlueprint('actionCameraFollow', {
    position: { x: 48, y: 48 },
    rootData: { execInMode: 'onSceneStart' },
    values: { targetEntity: 'player', smoothSpeed: 0.12, offsetX: 0, offsetY: 0 }
  });
  const initHpBar = createNodeFromBlueprint('uiBarSetFill', {
    position: { x: 336, y: 48 },
    values: { targetEntity: 'hpBarFill', value: 100, maxValue: 100, maxWidth: 240 }
  });
  const initXpBar = createNodeFromBlueprint('uiBarSetFill', {
    position: { x: 624, y: 48 },
    values: { targetEntity: 'xpBarFill', value: 0, maxValue: 40, maxWidth: 240 }
  });
  const initBestHud = createNodeFromBlueprint('setText', {
    position: { x: 912, y: 48 },
    addInputs: ['value'],
    values: { targetEntity: 'hudBest', value: 'Best: {global(bestKills)}' }
  });
  const spawnInitSwarm = createNodeFromBlueprint('entitySpawn', {
    position: { x: 1200, y: 48 },
    values: { prefabName: 'enemySwarmPrefab', x: 460, y: 320, layerId: 'enemyLayer', zIndex: 1, customId: '' }
  });
  const spawnInitRunner = createNodeFromBlueprint('entitySpawn', {
    position: { x: 1488, y: 48 },
    values: { prefabName: 'enemyRunnerPrefab', x: 1460, y: 760, layerId: 'enemyLayer', zIndex: 1, customId: '' }
  });

  const spawnTimer = createNodeFromBlueprint('logicTimer', {
    position: { x: 48, y: 288 },
    rootData: {
      execInMode: 'onSceneStart',
      valueModes: { duration: 'variable' },
      variableBindings: { duration: 'spawnInterval' }
    },
    values: { duration: 1.2, isLooping: true, reset: false }
  });
  const allEnemies = createNodeFromBlueprint('entityGetAllByTag', {
    position: { x: 48, y: 456 },
    values: { tag: 'Enemy' }
  });
  const cmpUnderCap = createNodeFromBlueprint('logicCompare', {
    position: { x: 336, y: 456 },
    values: { a: 0, b: 40, compare: 'less' }
  });
  const branchCap = createNodeFromBlueprint('logicBranch', {
    position: { x: 624, y: 288 }
  });
  const readPlayerPos = createNodeFromBlueprint('getTransform', {
    position: { x: 624, y: 432 },
    addOutputs: ['x', 'y'],
    values: { targetEntity: 'player' }
  });
  const randAngle = createNodeFromBlueprint('randomSmart', {
    position: { x: 624, y: 576 },
    values: { min: 0, max: 628 }
  });
  const saveAnchorAndAngle = createNodeFromBlueprint('variableSet', {
    position: { x: 912, y: 288 },
    rootData: {
      scope: 'Local',
      variableId: 'px',
      items: [
        { variableId: 'px', value: 960, dataType: 'number' },
        { variableId: 'py', value: 540, dataType: 'number' },
        { variableId: 'spawnAngle', value: 0, dataType: 'number' }
      ]
    }
  });
  const trigCos = createNodeFromBlueprint('mathTrig', {
    position: { x: 912, y: 480 },
    rootData: { valueModes: { value: 'variable' }, variableBindings: { value: 'spawnAngle' } },
    values: { value: 0, y: 0, operation: 'cos' }
  });
  const trigSin = createNodeFromBlueprint('mathTrig', {
    position: { x: 912, y: 648 },
    rootData: { valueModes: { value: 'variable' }, variableBindings: { value: 'spawnAngle' } },
    values: { value: 0, y: 0, operation: 'sin' }
  });
  const saveOffset = createNodeFromBlueprint('variableSet', {
    position: { x: 1200, y: 288 },
    rootData: {
      scope: 'Local',
      variableId: 'ox',
      items: [
        { variableId: 'ox', value: 0, dataType: 'number' },
        { variableId: 'oy', value: 0, dataType: 'number' }
      ]
    }
  });
  const clampSpawnX = createNodeFromBlueprint('mathClamp', {
    position: { x: 1200, y: 456 },
    rootData: {
      valueModes: { value: 'variable' },
      variableBindings: { value: 'px' },
      variableModifiers: { value: { type: 'add', valueMode: 'variable', valueVariableId: 'ox' } }
    },
    values: { value: 960, min: -420, max: 2340 }
  });
  const clampSpawnY = createNodeFromBlueprint('mathClamp', {
    position: { x: 1200, y: 624 },
    rootData: {
      valueModes: { value: 'variable' },
      variableBindings: { value: 'py' },
      variableModifiers: { value: { type: 'add', valueMode: 'variable', valueVariableId: 'oy' } }
    },
    values: { value: 540, min: -300, max: 1380 }
  });
  const rollEnemyType = createNodeFromBlueprint('randomSmart', {
    position: { x: 1200, y: 792 },
    values: { min: 1, max: 10 }
  });
  const saveSpawnData = createNodeFromBlueprint('variableSet', {
    position: { x: 1488, y: 288 },
    rootData: {
      scope: 'Local',
      variableId: 'sx',
      items: [
        { variableId: 'sx', value: 960, dataType: 'number' },
        { variableId: 'sy', value: 540, dataType: 'number' },
        { variableId: 'enemyRoll', value: 1, dataType: 'number' }
      ]
    }
  });
  const cmpIsTank = createNodeFromBlueprint('logicCompare', {
    position: { x: 1488, y: 480 },
    rootData: { valueModes: { a: 'variable' }, variableBindings: { a: 'enemyRoll' } },
    values: { a: 1, b: 9, compare: 'greater_equal' }
  });
  const branchIsTank = createNodeFromBlueprint('logicBranch', {
    position: { x: 1776, y: 288 }
  });
  const spawnTank = createNodeFromBlueprint('entitySpawn', {
    position: { x: 2064, y: 288 },
    rootData: {
      valueModes: { x: 'variable', y: 'variable' },
      variableBindings: { x: 'sx', y: 'sy' }
    },
    values: { prefabName: 'enemyTankPrefab', x: 960, y: 540, layerId: 'enemyLayer', zIndex: 2, customId: '' }
  });
  const cmpIsRunner = createNodeFromBlueprint('logicCompare', {
    position: { x: 1776, y: 576 },
    rootData: { valueModes: { a: 'variable' }, variableBindings: { a: 'enemyRoll' } },
    values: { a: 1, b: 6, compare: 'greater_equal' }
  });
  const branchIsRunner = createNodeFromBlueprint('logicBranch', {
    position: { x: 2064, y: 552 }
  });
  const spawnRunner = createNodeFromBlueprint('entitySpawn', {
    position: { x: 2352, y: 552 },
    rootData: {
      valueModes: { x: 'variable', y: 'variable' },
      variableBindings: { x: 'sx', y: 'sy' }
    },
    values: { prefabName: 'enemyRunnerPrefab', x: 960, y: 540, layerId: 'enemyLayer', zIndex: 1, customId: '' }
  });
  const spawnSwarm = createNodeFromBlueprint('entitySpawn', {
    position: { x: 2352, y: 816 },
    rootData: {
      valueModes: { x: 'variable', y: 'variable' },
      variableBindings: { x: 'sx', y: 'sy' }
    },
    values: { prefabName: 'enemySwarmPrefab', x: 960, y: 540, layerId: 'enemyLayer', zIndex: 1, customId: '' }
  });

  const spawnerScript = createScriptTemplate({
    id: spawnerScriptId,
    projectId,
    scriptId: 'bhSpawnerScript',
    type: 'component',
    localVariables: [
      { id: 'px', name: 'px', type: 'number', isExposed: true, defaultValue: 960 },
      { id: 'py', name: 'py', type: 'number', isExposed: true, defaultValue: 540 },
      { id: 'spawnAngle', name: 'spawnAngle', type: 'number', isExposed: true, defaultValue: 0 },
      { id: 'ox', name: 'ox', type: 'number', isExposed: true, defaultValue: 0 },
      { id: 'oy', name: 'oy', type: 'number', isExposed: true, defaultValue: 0 },
      { id: 'sx', name: 'sx', type: 'number', isExposed: true, defaultValue: 960 },
      { id: 'sy', name: 'sy', type: 'number', isExposed: true, defaultValue: 540 },
      { id: 'enemyRoll', name: 'enemyRoll', type: 'number', isExposed: true, defaultValue: 1 }
    ],
    nodes: [
      camInit, initHpBar, initXpBar, initBestHud, spawnInitSwarm, spawnInitRunner,
      spawnTimer, allEnemies, cmpUnderCap, branchCap, readPlayerPos, randAngle, saveAnchorAndAngle,
      trigCos, trigSin, saveOffset, clampSpawnX, clampSpawnY, rollEnemyType, saveSpawnData,
      cmpIsTank, branchIsTank, spawnTank, cmpIsRunner, branchIsRunner, spawnRunner, spawnSwarm
    ],
    edges: [
      createEdge(camInit.id, 'execOut', initHpBar.id, 'execIn'),
      createEdge(initHpBar.id, 'execOut', initXpBar.id, 'execIn'),
      createEdge(initXpBar.id, 'execOut', initBestHud.id, 'execIn'),
      createEdge(initBestHud.id, 'execOut', spawnInitSwarm.id, 'execIn'),
      createEdge(spawnInitSwarm.id, 'execOut', spawnInitRunner.id, 'execIn'),

      createEdge(spawnTimer.id, 'onComplete', branchCap.id, 'execIn'),
      createEdge(allEnemies.id, 'count', cmpUnderCap.id, 'a'),
      createEdge(cmpUnderCap.id, 'result', branchCap.id, 'condition'),
      createEdge(branchCap.id, 'onTrue', saveAnchorAndAngle.id, 'execIn'),
      createEdge(readPlayerPos.id, 'x', saveAnchorAndAngle.id, 'value'),
      createEdge(readPlayerPos.id, 'y', saveAnchorAndAngle.id, 'value1'),
      createEdge(randAngle.id, 'result', saveAnchorAndAngle.id, 'value2', { type: 'multiply', value: 0.01 }),
      createEdge(saveAnchorAndAngle.id, 'execOut', saveOffset.id, 'execIn'),
      createEdge(trigCos.id, 'result', saveOffset.id, 'value', { type: 'multiply', value: 420 }),
      createEdge(trigSin.id, 'result', saveOffset.id, 'value1', { type: 'multiply', value: 420 }),
      createEdge(saveOffset.id, 'execOut', saveSpawnData.id, 'execIn'),
      createEdge(clampSpawnX.id, 'result', saveSpawnData.id, 'value'),
      createEdge(clampSpawnY.id, 'result', saveSpawnData.id, 'value1'),
      createEdge(rollEnemyType.id, 'result', saveSpawnData.id, 'value2'),
      createEdge(saveSpawnData.id, 'execOut', branchIsTank.id, 'execIn'),
      createEdge(cmpIsTank.id, 'result', branchIsTank.id, 'condition'),
      createEdge(branchIsTank.id, 'onTrue', spawnTank.id, 'execIn'),
      createEdge(branchIsTank.id, 'onFalse', branchIsRunner.id, 'execIn'),
      createEdge(cmpIsRunner.id, 'result', branchIsRunner.id, 'condition'),
      createEdge(branchIsRunner.id, 'onTrue', spawnRunner.id, 'execIn'),
      createEdge(branchIsRunner.id, 'onFalse', spawnSwarm.id, 'execIn')
    ],
    groups: [
      createVisualGroup({ title: 'Camera, HUD & Initial Spawn', nodeIds: [camInit.id, initHpBar.id, initXpBar.id, initBestHud.id, spawnInitSwarm.id, spawnInitRunner.id], collapsed: true }),
      createVisualGroup({
        title: 'Wave Spawner (Radial & 3 Prefabs)',
        nodeIds: [
          spawnTimer.id, allEnemies.id, cmpUnderCap.id, branchCap.id, readPlayerPos.id, randAngle.id, saveAnchorAndAngle.id,
          trigCos.id, trigSin.id, saveOffset.id, clampSpawnX.id, clampSpawnY.id, rollEnemyType.id, saveSpawnData.id,
          cmpIsTank.id, branchIsTank.id, spawnTank.id, cmpIsRunner.id, branchIsRunner.id, spawnRunner.id, spawnSwarm.id
        ],
        collapsed: true
      })
    ]
  });

  // --- Prefabs ---
  const boltPrefab = createPrefabTemplate({
    id: 'prefab_bhBolt',
    projectId,
    scriptId: 'boltPrefab',
    type: 'world',
    data: createShapeEntity({
      id: 'entBhBoltPrefab',
      scriptId: 'boltPrefab',
      type: 'world',
      shapeType: 'circle',
      x: 0,
      y: 0,
      width: 14,
      height: 14,
      color: GREYBOX_COLORS.collectible,
      tags: ['Bolt'],
      components: {
        Physics: { enabled: true, motionMode: 'topdown', type: 'dynamic', gravityScale: 0, drag: 0 },
        Collider: { data: [{ type: 'trigger', width: 14, height: 14, enabled: true }] },
        ScriptController: { data: [{ assetId: boltScriptId, active: true }] }
      }
    }),
    children: []
  });

  const makeEnemyPrefab = (id, scriptId, size, color, tag, controllerScriptId) =>
    createPrefabTemplate({
      id,
      projectId,
      scriptId,
      type: 'world',
      data: createShapeEntity({
        id: `ent_${scriptId}`,
        scriptId,
        type: 'world',
        x: 0,
        y: 0,
        width: size,
        height: size,
        color,
        tags: ['Enemy', tag],
        components: {
          Physics: { enabled: true, motionMode: 'topdown', type: 'dynamic', gravityScale: 0, drag: 4 },
          Collider: { data: [{ type: 'trigger', width: size, height: size, enabled: true }] },
          ScriptController: { data: [{ assetId: controllerScriptId, active: true }] }
        }
      }),
      children: []
    });

  const enemySwarmPrefab = makeEnemyPrefab('prefab_bhSwarm', 'enemySwarmPrefab', 32, GREYBOX_COLORS.enemy, 'Swarm', swarmScriptId);
  const enemyRunnerPrefab = makeEnemyPrefab('prefab_bhRunner', 'enemyRunnerPrefab', 24, '#f97316', 'Runner', runnerScriptId);
  const enemyTankPrefab = makeEnemyPrefab('prefab_bhTank', 'enemyTankPrefab', 48, '#991b1b', 'Tank', tankScriptId);

  const gemPrefab = createPrefabTemplate({
    id: 'prefab_bhGem',
    projectId,
    scriptId: 'gemPrefab',
    type: 'world',
    data: createShapeEntity({
      id: 'entBhGemPrefab',
      scriptId: 'gemPrefab',
      type: 'world',
      shapeType: 'circle',
      x: 0,
      y: 0,
      width: 16,
      height: 16,
      color: GREYBOX_COLORS.goal,
      tags: ['Gem'],
      components: {
        Physics: { enabled: true, motionMode: 'topdown', type: 'dynamic', gravityScale: 0, drag: 6 },
        Collider: { data: [{ type: 'trigger', width: 24, height: 24, enabled: true }] },
        ScriptController: { data: [{ assetId: gemScriptId, active: true }] }
      }
    }),
    children: []
  });

  // --- Scene (uses worldBounds larger than viewport so camera follows smoothly) ---
  const makeFloorMarker = (id, sId, x, y, w = 24, h = 24) =>
    createShapeEntity({
      id,
      scriptId: sId,
      type: 'world',
      layerId: 'layer_world_bg',
      x,
      y,
      width: w,
      height: h,
      zIndex: -8,
      color: '#e2e8f0'
    });

  const entities = [
    createBackgroundEntity({ type: 'world', layerId: 'layer_world_bg' }),
    createShapeEntity({
      id: 'entArenaFrame',
      scriptId: 'arenaFrame',
      type: 'world',
      layerId: 'layer_world_bg',
      x: 960,
      y: 540,
      width: 2880,
      height: 1800,
      zIndex: -9,
      isFilled: false,
      fillOpacity: 0,
      outlineWidth: 4,
      outlineColor: '#cbd5e1',
      outlineOpacity: 0.9
    }),
    makeFloorMarker('entMarkC', 'markCenter', 960, 540, 32, 32),
    makeFloorMarker('entMarkNW', 'markNW', 240, 90),
    makeFloorMarker('entMarkNE', 'markNE', 1680, 90),
    makeFloorMarker('entMarkSW', 'markSW', 240, 990),
    makeFloorMarker('entMarkSE', 'markSE', 1680, 990),
    makeFloorMarker('entMarkW', 'markW', -120, 540),
    makeFloorMarker('entMarkE', 'markE', 2040, 540),
    createShapeEntity({
      id: 'entSpawnerController',
      scriptId: 'spawnerController',
      type: 'world',
      layerId: 'layer_world_actors',
      x: 0,
      y: 0,
      width: 16,
      height: 16,
      opacity: 0,
      fillOpacity: 0,
      visible: true,
      components: { ScriptController: { data: [{ assetId: spawnerScriptId, active: true }] } }
    }),
    createShapeEntity({
      id: 'entPlayer',
      scriptId: 'player',
      type: 'world',
      layerId: 'layer_world_actors',
      shapeType: 'circle',
      x: 960,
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
      y: -484,
      width: 240,
      height: 18,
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
      height: 18,
      zIndex: 2,
      color: GREYBOX_COLORS.hazard
    }),
    createShapeEntity({
      id: 'entXpBarBg',
      scriptId: 'xpBarBg',
      type: 'ui',
      layerId: 'layer_ui_hud',
      parentId: 'entHudGroup',
      x: -780,
      y: -456,
      width: 240,
      height: 12,
      zIndex: 1,
      color: GREYBOX_COLORS.uiOutline
    }),
    createShapeEntity({
      id: 'entXpBarFill',
      scriptId: 'xpBarFill',
      type: 'ui',
      layerId: 'layer_ui_hud',
      parentId: 'entXpBarBg',
      x: 0,
      y: 0,
      anchorX: 0,
      pivotX: 0,
      width: 0,
      height: 12,
      zIndex: 2,
      color: GREYBOX_COLORS.goal
    }),
    createTextEntity({
      id: 'entHudLevel',
      scriptId: 'hudLevel',
      type: 'ui',
      layerId: 'layer_ui_hud',
      parentId: 'entHudGroup',
      x: -580,
      y: -474,
      width: 120,
      height: 28,
      value: 'Lv.1',
      fontSize: 18,
      color: GREYBOX_COLORS.text,
      align: 'left'
    }),
    createTextEntity({
      id: 'entHudKills',
      scriptId: 'hudKills',
      type: 'ui',
      layerId: 'layer_ui_hud',
      parentId: 'entHudGroup',
      x: 780,
      y: -484,
      width: 200,
      height: 28,
      value: 'Kills: 0',
      fontSize: 18,
      color: GREYBOX_COLORS.text,
      align: 'right'
    }),
    createTextEntity({
      id: 'entHudBest',
      scriptId: 'hudBest',
      type: 'ui',
      layerId: 'layer_ui_hud',
      parentId: 'entHudGroup',
      x: 780,
      y: -452,
      width: 200,
      height: 28,
      value: 'Best: 0',
      fontSize: 18,
      color: GREYBOX_COLORS.solid,
      align: 'right'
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
      height: 28,
      value: 'WASD: Move | Auto-Fire | Collect Green XP',
      fontSize: 18,
      color: GREYBOX_COLORS.text,
      align: 'center'
    })
  ];

  const mainScene = createSceneTemplate(
    {
      id: sceneId,
      scriptId: 'mainScene',
      settings: {
        backgroundColor: GREYBOX_COLORS.background,
        worldBounds: { x1: -480, y1: -360, x2: 2400, y2: 1440, active: true }
      },
      layersWorld: [
        { id: 'layer_world_bg', scriptId: 'bgLayer', zIndex: -10, visible: true, locked: false },
        { id: 'layer_world_pickups', scriptId: 'pickupLayer', zIndex: 1, visible: true, locked: false },
        { id: 'layer_world_enemies', scriptId: 'enemyLayer', zIndex: 2, visible: true, locked: false },
        { id: 'layer_world_actors', scriptId: 'actorLayer', zIndex: 3, visible: true, locked: false }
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
      { id: 'hp', name: 'hp', type: 'number', defaultValue: 100 },
      { id: 'xp', name: 'xp', type: 'number', defaultValue: 0 },
      { id: 'xpToNext', name: 'xpToNext', type: 'number', defaultValue: 40 },
      { id: 'level', name: 'level', type: 'number', defaultValue: 1 },
      { id: 'kills', name: 'kills', type: 'number', defaultValue: 0 },
      { id: 'bestKills', name: 'bestKills', type: 'number', defaultValue: 0, persist: true },
      { id: 'spawnInterval', name: 'spawnInterval', type: 'number', defaultValue: 1.2 },
      { id: 'boltDirX', name: 'boltDirX', type: 'number', defaultValue: 1 },
      { id: 'boltDirY', name: 'boltDirY', type: 'number', defaultValue: 0 }
    ],
    tags: ['Untagged', 'Player', 'Enemy', 'Swarm', 'Runner', 'Tank', 'Bolt', 'Gem'],
    scenes: [mainScene],
    prefabs: [boltPrefab, enemySwarmPrefab, enemyRunnerPrefab, enemyTankPrefab, gemPrefab],
    scripts: [playerScript, boltScript, swarmScript, runnerScript, tankScript, gemScript, spawnerScript],
    folders: []
  });
}
