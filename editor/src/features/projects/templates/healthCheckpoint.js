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

export function buildHealthCheckpointTemplate({ projectId, projectName, description = '' }) {
  const ts = Date.now();
  const sceneId = 'scene_main_' + ts;
  const playerScriptId = 'script_hcPlayer_' + ts;

  const initHpBar = createNodeFromBlueprint('uiBarSetFill', {
    position: { x: 48, y: 48 },
    rootData: { execInMode: 'onSceneStart' },
    values: { targetEntity: 'hpBarFill', value: 100, maxValue: 100, maxWidth: 240 }
  });
  const initHud = createNodeFromBlueprint('setText', {
    position: { x: 336, y: 48 },
    addInputs: ['value'],
    values: { targetEntity: 'hudStats', value: 'HP: {global(hp)} / 100 | Respawns: {global(deaths)}' }
  });

  const axis = createNodeFromBlueprint('calculateAxis2d', {
    position: { x: 48, y: 264 },
    rootData: { execInMode: 'onTick' },
    values: { upKey: 'w', downKey: 's', rightKey: 'd', leftKey: 'a' }
  });
  const norm = createNodeFromBlueprint('vectorNormalize', {
    position: { x: 336, y: 408 },
    values: { x: 0, y: 0 }
  });
  const moveNode = createNodeFromBlueprint('moveAndSlide', {
    position: { x: 624, y: 264 },
    values: { targetEntity: 'self', velocityX: 0, velocityY: 0, oneWayTag: '' }
  });

  const hazardHit = createNodeFromBlueprint('triggerZone', {
    position: { x: 48, y: 600 },
    rootData: { execInMode: 'onTick' },
    values: { targetEntity: 'self', tag: 'Hazard' }
  });
  const dmgCooldown = createNodeFromBlueprint('logicCooldown', {
    position: { x: 336, y: 600 },
    values: { duration: 0.45 }
  });
  const clampHp = createNodeFromBlueprint('mathClamp', {
    position: { x: 336, y: 744 },
    rootData: {
      valueModes: { value: 'variable' },
      variableBindings: { value: 'hp' },
      variableModifiers: { value: { type: 'subtract', value: 25 } }
    },
    values: { value: 100, min: 0, max: 100 }
  });
  const setHp = createNodeFromBlueprint('variableSet', {
    position: { x: 624, y: 600 },
    rootData: {
      scope: 'Global',
      variableId: 'hp',
      items: [{ variableId: 'hp', value: 100, dataType: 'number' }]
    }
  });
  const updateHpBar = createNodeFromBlueprint('uiBarSetFill', {
    position: { x: 912, y: 600 },
    rootData: { valueModes: { value: 'variable' }, variableBindings: { value: 'hp' } },
    values: { targetEntity: 'hpBarFill', value: 100, maxValue: 100, maxWidth: 240 }
  });
  const updateHudDmg = createNodeFromBlueprint('setText', {
    position: { x: 1200, y: 600 },
    addInputs: ['value'],
    values: { targetEntity: 'hudStats', value: 'HP: {global(hp)} / 100 | Respawns: {global(deaths)}' }
  });
  const shakeHit = createNodeFromBlueprint('actionShakeTransform', {
    position: { x: 1488, y: 600 },
    values: { targetEntity: 'player', intensity: 6, duration: 0.15 }
  });
  const cmpDead = createNodeFromBlueprint('logicCompare', {
    position: { x: 1488, y: 792 },
    rootData: { valueModes: { a: 'variable' }, variableBindings: { a: 'hp' } },
    values: { a: 100, b: 0, compare: 'less_equal' }
  });
  const branchDead = createNodeFromBlueprint('logicBranch', { position: { x: 1776, y: 600 } });
  const resetDeadVars = createNodeFromBlueprint('variableSet', {
    position: { x: 2064, y: 600 },
    rootData: {
      scope: 'Global',
      variableId: 'deaths',
      valueModes: { value: 'variable' },
      variableBindings: { value: 'deaths' },
      variableModifiers: { value: { type: 'add', value: 1 } },
      items: [
        { variableId: 'deaths', value: 0, dataType: 'number' },
        { variableId: 'hp', value: 100, dataType: 'number' }
      ]
    },
    values: { value1: 100 }
  });
  const fadeOut = createNodeFromBlueprint('actionFadeScreen', {
    position: { x: 2352, y: 600 },
    values: { mode: 'fade_out', duration: 0.2, color: GREYBOX_COLORS.background }
  });
  const moveToCp = createNodeFromBlueprint('setTransform', {
    position: { x: 2640, y: 600 },
    rootData: {
      valueModes: { x: 'variable', y: 'variable' },
      variableBindings: { x: 'checkpointX', y: 'checkpointY' }
    },
    addInputs: ['x', 'y'],
    values: { targetEntity: 'self' }
  });
  const resetHpBar = createNodeFromBlueprint('uiBarSetFill', {
    position: { x: 2928, y: 600 },
    values: { targetEntity: 'hpBarFill', value: 100, maxValue: 100, maxWidth: 240 }
  });
  const updateHudRespawn = createNodeFromBlueprint('setText', {
    position: { x: 3216, y: 600 },
    addInputs: ['value'],
    values: { targetEntity: 'hudStats', value: 'HP: {global(hp)} / 100 | Respawns: {global(deaths)}' }
  });
  const fadeIn = createNodeFromBlueprint('actionFadeScreen', {
    position: { x: 3504, y: 600 },
    values: { mode: 'fade_in', duration: 0.2, color: GREYBOX_COLORS.background }
  });
  const notifyRespawn = createNodeFromBlueprint('uiNotification', {
    position: { x: 3792, y: 600 },
    values: { source: 'Health & Checkpoint', message: 'Respawned at checkpoint' }
  });

  const cpTrigger = createNodeFromBlueprint('triggerZone', {
    position: { x: 48, y: 984 },
    rootData: { execInMode: 'onTick' },
    values: { targetEntity: 'self', tag: 'Checkpoint' }
  });
  const cpSelfPos = createNodeFromBlueprint('getTransform', {
    position: { x: 48, y: 1224 },
    addOutputs: ['x', 'y'],
    values: { targetEntity: 'self' }
  });
  const saveCp = createNodeFromBlueprint('variableSet', {
    position: { x: 336, y: 984 },
    rootData: {
      scope: 'Global',
      variableId: 'checkpointX',
      items: [
        { variableId: 'checkpointX', value: 440, dataType: 'number' },
        { variableId: 'checkpointY', value: 540, dataType: 'number' }
      ]
    }
  });
  const tintCp = createNodeFromBlueprint('setShape', {
    position: { x: 624, y: 984 },
    addInputs: ['color'],
    values: { targetEntity: 'checkpointFlag', color: GREYBOX_COLORS.goal }
  });
  const notifyCp = createNodeFromBlueprint('uiNotification', {
    position: { x: 912, y: 984 },
    values: { source: 'Health & Checkpoint', message: 'Checkpoint saved' }
  });

  const playerScript = createScriptTemplate({
    id: playerScriptId,
    projectId,
    scriptId: 'hcPlayerScript',
    type: 'component',
    localVariables: [],
    nodes: [
      initHpBar, initHud,
      axis, norm, moveNode,
      hazardHit, dmgCooldown, clampHp, setHp, updateHpBar, updateHudDmg, shakeHit,
      cmpDead, branchDead, resetDeadVars, fadeOut, moveToCp, resetHpBar, updateHudRespawn, fadeIn, notifyRespawn,
      cpTrigger, cpSelfPos, saveCp, tintCp, notifyCp
    ],
    edges: [
      createEdge(initHpBar.id, 'execOut', initHud.id, 'execIn'),

      createEdge(axis.id, 'execOut', moveNode.id, 'execIn'),
      createEdge(axis.id, 'axisX', norm.id, 'x'),
      createEdge(axis.id, 'axisY', norm.id, 'y'),
      createEdge(norm.id, 'x', moveNode.id, 'velocityX', { type: 'multiply', value: 280 }),
      createEdge(norm.id, 'y', moveNode.id, 'velocityY', { type: 'multiply', value: 280 }),

      createEdge(hazardHit.id, 'onEnter', dmgCooldown.id, 'execIn'),
      createEdge(dmgCooldown.id, 'onReady', setHp.id, 'execIn'),
      createEdge(clampHp.id, 'result', setHp.id, 'value'),
      createEdge(setHp.id, 'execOut', updateHpBar.id, 'execIn'),
      createEdge(updateHpBar.id, 'execOut', updateHudDmg.id, 'execIn'),
      createEdge(updateHudDmg.id, 'execOut', shakeHit.id, 'execIn'),
      createEdge(shakeHit.id, 'execOut', branchDead.id, 'execIn'),
      createEdge(cmpDead.id, 'result', branchDead.id, 'condition'),
      createEdge(branchDead.id, 'onTrue', resetDeadVars.id, 'execIn'),
      createEdge(resetDeadVars.id, 'execOut', fadeOut.id, 'execIn'),
      createEdge(fadeOut.id, 'onComplete', moveToCp.id, 'execIn'),
      createEdge(moveToCp.id, 'execOut', resetHpBar.id, 'execIn'),
      createEdge(resetHpBar.id, 'execOut', updateHudRespawn.id, 'execIn'),
      createEdge(updateHudRespawn.id, 'execOut', fadeIn.id, 'execIn'),
      createEdge(fadeIn.id, 'onComplete', notifyRespawn.id, 'execIn'),

      createEdge(cpTrigger.id, 'onEnter', saveCp.id, 'execIn'),
      createEdge(cpSelfPos.id, 'x', saveCp.id, 'value'),
      createEdge(cpSelfPos.id, 'y', saveCp.id, 'value1'),
      createEdge(saveCp.id, 'execOut', tintCp.id, 'execIn'),
      createEdge(tintCp.id, 'execOut', notifyCp.id, 'execIn')
    ],
    groups: [
      createVisualGroup({ title: 'HUD Init', nodeIds: [initHpBar.id, initHud.id], collapsed: true }),
      createVisualGroup({ title: '8-Way Movement', nodeIds: [axis.id, norm.id, moveNode.id], collapsed: true }),
      createVisualGroup({
        title: 'Damage & Fade Respawn',
        nodeIds: [
          hazardHit.id, dmgCooldown.id, clampHp.id, setHp.id, updateHpBar.id, updateHudDmg.id, shakeHit.id,
          cmpDead.id, branchDead.id, resetDeadVars.id, fadeOut.id, moveToCp.id, resetHpBar.id, updateHudRespawn.id, fadeIn.id, notifyRespawn.id
        ],
        collapsed: true
      }),
      createVisualGroup({ title: 'Checkpoint Save', nodeIds: [cpTrigger.id, cpSelfPos.id, saveCp.id, tintCp.id, notifyCp.id], collapsed: true })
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
    createShapeEntity({
      id: 'entHazard',
      scriptId: 'hazardZone',
      type: 'world',
      layerId: 'layer_world_props',
      x: 1320,
      y: 540,
      width: 160,
      height: 240,
      color: GREYBOX_COLORS.hazard,
      opacity: 0.8,
      tags: ['Hazard'],
      components: { Collider: { data: [{ type: 'trigger', width: 160, height: 240, enabled: true }] } }
    }),
    createTextEntity({
      id: 'entHazardLabel',
      scriptId: 'hazardLabel',
      type: 'world',
      layerId: 'layer_world_props',
      parentId: 'entHazard',
      x: 0,
      y: 0,
      width: 140,
      height: 28,
      value: 'HAZARD (-25)',
      fontSize: 16,
      color: GREYBOX_COLORS.textOnAccent,
      align: 'center',
      alignLine: 'middle'
    }),
    createShapeEntity({
      id: 'entCheckpoint',
      scriptId: 'checkpointFlag',
      type: 'world',
      layerId: 'layer_world_props',
      x: 960,
      y: 540,
      width: 72,
      height: 72,
      color: GREYBOX_COLORS.solid,
      tags: ['Checkpoint'],
      components: { Collider: { data: [{ type: 'trigger', width: 88, height: 88, enabled: true }] } }
    }),
    createTextEntity({
      id: 'entCpLabel',
      scriptId: 'cpLabel',
      type: 'world',
      layerId: 'layer_world_props',
      parentId: 'entCheckpoint',
      x: 0,
      y: -52,
      width: 140,
      height: 24,
      value: 'Checkpoint',
      fontSize: 16,
      color: GREYBOX_COLORS.text,
      align: 'center'
    }),
    createShapeEntity({
      id: 'entPlayer',
      scriptId: 'player',
      type: 'world',
      layerId: 'layer_world_actors',
      shapeType: 'circle',
      x: 460,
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
      color: GREYBOX_COLORS.hazard
    }),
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
      value: 'WASD: Move | Touch Checkpoint | Touch Hazard',
      fontSize: 18,
      color: GREYBOX_COLORS.text,
      align: 'center'
    }),
    createTextEntity({
      id: 'entHudStats',
      scriptId: 'hudStats',
      type: 'ui',
      layerId: 'layer_ui_hud',
      parentId: 'entHudGroup',
      x: -740,
      y: -448,
      width: 320,
      height: 28,
      value: 'HP: 100 / 100 | Respawns: 0',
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
        { id: 'layer_world_props', scriptId: 'propsLayer', zIndex: 1, visible: true, locked: false },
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
      { id: 'hp', name: 'hp', type: 'number', defaultValue: 100 },
      { id: 'checkpointX', name: 'checkpointX', type: 'number', defaultValue: 460 },
      { id: 'checkpointY', name: 'checkpointY', type: 'number', defaultValue: 540 },
      { id: 'deaths', name: 'deaths', type: 'number', defaultValue: 0 }
    ],
    tags: ['Untagged', 'Player', 'Solid', 'Hazard', 'Checkpoint'],
    scenes: [mainScene],
    prefabs: [],
    scripts: [playerScript],
    folders: []
  });
}
