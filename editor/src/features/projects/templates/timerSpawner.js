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

export function buildTimerSpawnerTemplate({ projectId, projectName, description = '' }) {
  const ts = Date.now();
  const sceneId = 'scene_main_' + ts;
  const spawnerScriptId = 'script_tsSpawner_' + ts;
  const itemScriptId = 'script_tsItem_' + ts;

  const lifeTimer = createNodeFromBlueprint('logicTimer', {
    position: { x: 48, y: 48 },
    rootData: { execInMode: 'onSceneStart' },
    values: { duration: 3.5, isLooping: false, reset: false }
  });
  const destroySelf = createNodeFromBlueprint('entityDestroy', {
    position: { x: 336, y: 48 },
    values: { targetEntity: 'self', destroyParent: false }
  });
  const itemScript = createScriptTemplate({
    id: itemScriptId,
    projectId,
    scriptId: 'itemLifeScript',
    type: 'component',
    localVariables: [],
    nodes: [lifeTimer, destroySelf],
    edges: [createEdge(lifeTimer.id, 'onComplete', destroySelf.id, 'execIn')],
    groups: [createVisualGroup({ title: 'Auto Lifetime Destroy', nodeIds: [lifeTimer.id, destroySelf.id], collapsed: true })]
  });

  const itemPrefab = createPrefabTemplate({
    id: 'prefab_spawnItem',
    projectId,
    scriptId: 'itemPrefab',
    type: 'world',
    data: createShapeEntity({
      id: 'entSpawnItemPrefab',
      scriptId: 'itemPrefab',
      type: 'world',
      shapeType: 'circle',
      x: 0,
      y: 0,
      width: 32,
      height: 32,
      color: GREYBOX_COLORS.collectible,
      tags: ['Spawned'],
      components: { ScriptController: { data: [{ assetId: itemScriptId, active: true }] } }
    }),
    children: []
  });

  // Auto spawn & cap
  const spawnTimer = createNodeFromBlueprint('logicTimer', {
    position: { x: 48, y: 48 },
    rootData: { execInMode: 'onSceneStart' },
    values: { duration: 0.7, isLooping: true, reset: false }
  });
  const getSpawnedAuto = createNodeFromBlueprint('entityGetAllByTag', { position: { x: 48, y: 216 }, values: { tag: 'Spawned' } });
  const cmpUnderCap = createNodeFromBlueprint('logicCompare', {
    position: { x: 336, y: 216 },
    rootData: { valueModes: { b: 'variable' }, variableBindings: { b: 'maxActive' } },
    values: { a: 0, b: 12, compare: 'less' }
  });
  const branchCap = createNodeFromBlueprint('logicBranch', { position: { x: 624, y: 48 } });
  const randX = createNodeFromBlueprint('randomSmart', { position: { x: 624, y: 192 }, values: { min: 360, max: 1560 } });
  const randY = createNodeFromBlueprint('randomSmart', { position: { x: 624, y: 336 }, values: { min: 260, max: 820 } });
  const saveAutoPos = createNodeFromBlueprint('variableSet', {
    position: { x: 912, y: 48 },
    rootData: {
      scope: 'Local',
      variableId: 'sx',
      items: [
        { variableId: 'sx', value: 960, dataType: 'number' },
        { variableId: 'sy', value: 540, dataType: 'number' }
      ]
    }
  });
  const spawnAuto = createNodeFromBlueprint('entitySpawn', {
    position: { x: 1200, y: 48 },
    rootData: { valueModes: { x: 'variable', y: 'variable' }, variableBindings: { x: 'sx', y: 'sy' } },
    values: { prefabName: 'itemPrefab', x: 960, y: 540, layerId: 'itemsLayer', zIndex: 1, customId: '' }
  });
  const incAuto = createNodeFromBlueprint('variableSet', {
    position: { x: 1488, y: 48 },
    rootData: {
      scope: 'Global',
      variableId: 'spawnCount',
      valueModes: { value: 'variable' },
      variableBindings: { value: 'spawnCount' },
      variableModifiers: { value: { type: 'add', value: 1 } },
      items: [{ variableId: 'spawnCount', value: 0, dataType: 'number' }]
    }
  });

  // Manual spawn & clear buttons
  const btnSpawn = createNodeFromBlueprint('uiButtonScaleEffect', {
    position: { x: 48, y: 480 },
    rootData: { execInMode: 'onTick' },
    values: { targetEntity: 'btnSpawn', useRaycast: true, scaleNormal: 1, scaleHover: 1.05, scalePressed: 0.95, lerpSpeed: 0.25 }
  });
  const manualCd = createNodeFromBlueprint('logicCooldown', { position: { x: 336, y: 480 }, values: { duration: 0.25 } });
  const randMX = createNodeFromBlueprint('randomSmart', { position: { x: 336, y: 624 }, values: { min: 360, max: 1560 } });
  const randMY = createNodeFromBlueprint('randomSmart', { position: { x: 336, y: 768 }, values: { min: 260, max: 820 } });
  const saveManualPos = createNodeFromBlueprint('variableSet', {
    position: { x: 624, y: 480 },
    rootData: {
      scope: 'Local',
      variableId: 'mx',
      items: [
        { variableId: 'mx', value: 960, dataType: 'number' },
        { variableId: 'my', value: 540, dataType: 'number' }
      ]
    }
  });
  const spawnManual = createNodeFromBlueprint('entitySpawn', {
    position: { x: 912, y: 480 },
    rootData: { valueModes: { x: 'variable', y: 'variable' }, variableBindings: { x: 'mx', y: 'my' } },
    values: { prefabName: 'itemPrefab', x: 960, y: 540, layerId: 'itemsLayer', zIndex: 1, customId: '' }
  });
  const incManual = createNodeFromBlueprint('variableSet', {
    position: { x: 1200, y: 480 },
    rootData: {
      scope: 'Global',
      variableId: 'spawnCount',
      valueModes: { value: 'variable' },
      variableBindings: { value: 'spawnCount' },
      variableModifiers: { value: { type: 'add', value: 1 } },
      items: [{ variableId: 'spawnCount', value: 0, dataType: 'number' }]
    }
  });
  const btnClear = createNodeFromBlueprint('uiButtonScaleEffect', {
    position: { x: 48, y: 936 },
    rootData: { execInMode: 'onTick' },
    values: { targetEntity: 'btnClear', useRaycast: true, scaleNormal: 1, scaleHover: 1.05, scalePressed: 0.95, lerpSpeed: 0.25 }
  });
  const clearAll = createNodeFromBlueprint('entityDestroyByTag', { position: { x: 336, y: 936 }, values: { tag: 'Spawned' } });

  // Live HUD counter
  const getSpawnedHud = createNodeFromBlueprint('entityGetAllByTag', { position: { x: 48, y: 1200 }, values: { tag: 'Spawned' } });
  const setActiveVar = createNodeFromBlueprint('variableSet', {
    position: { x: 336, y: 1200 },
    rootData: {
      execInMode: 'onTick',
      scope: 'Global',
      variableId: 'activeCount',
      items: [{ variableId: 'activeCount', value: 0, dataType: 'number' }]
    }
  });
  const updateHud = createNodeFromBlueprint('setText', {
    position: { x: 624, y: 1200 },
    addInputs: ['value'],
    values: { targetEntity: 'hudStats', value: 'Active: {global(activeCount)} / {global(maxActive)} | Total: {global(spawnCount)}' }
  });

  const spawnerScript = createScriptTemplate({
    id: spawnerScriptId,
    projectId,
    scriptId: 'spawnerScript',
    type: 'component',
    localVariables: [
      { id: 'sx', name: 'sx', type: 'number', isExposed: true, defaultValue: 960 },
      { id: 'sy', name: 'sy', type: 'number', isExposed: true, defaultValue: 540 },
      { id: 'mx', name: 'mx', type: 'number', isExposed: true, defaultValue: 960 },
      { id: 'my', name: 'my', type: 'number', isExposed: true, defaultValue: 540 }
    ],
    nodes: [
      spawnTimer, getSpawnedAuto, cmpUnderCap, branchCap, randX, randY, saveAutoPos, spawnAuto, incAuto,
      btnSpawn, manualCd, randMX, randMY, saveManualPos, spawnManual, incManual, btnClear, clearAll,
      getSpawnedHud, setActiveVar, updateHud
    ],
    edges: [
      createEdge(spawnTimer.id, 'onComplete', branchCap.id, 'execIn'),
      createEdge(getSpawnedAuto.id, 'count', cmpUnderCap.id, 'a'),
      createEdge(cmpUnderCap.id, 'result', branchCap.id, 'condition'),
      createEdge(branchCap.id, 'onTrue', saveAutoPos.id, 'execIn'),
      createEdge(randX.id, 'result', saveAutoPos.id, 'value'),
      createEdge(randY.id, 'result', saveAutoPos.id, 'value1'),
      createEdge(saveAutoPos.id, 'execOut', spawnAuto.id, 'execIn'),
      createEdge(spawnAuto.id, 'execOut', incAuto.id, 'execIn'),

      createEdge(btnSpawn.id, 'onClick', manualCd.id, 'execIn'),
      createEdge(manualCd.id, 'onReady', saveManualPos.id, 'execIn'),
      createEdge(randMX.id, 'result', saveManualPos.id, 'value'),
      createEdge(randMY.id, 'result', saveManualPos.id, 'value1'),
      createEdge(saveManualPos.id, 'execOut', spawnManual.id, 'execIn'),
      createEdge(spawnManual.id, 'execOut', incManual.id, 'execIn'),
      createEdge(btnClear.id, 'onClick', clearAll.id, 'execIn'),

      createEdge(getSpawnedHud.id, 'count', setActiveVar.id, 'value'),
      createEdge(setActiveVar.id, 'execOut', updateHud.id, 'execIn')
    ],
    groups: [
      createVisualGroup({ title: 'Auto Spawn & Cap', nodeIds: [spawnTimer.id, getSpawnedAuto.id, cmpUnderCap.id, branchCap.id, randX.id, randY.id, saveAutoPos.id, spawnAuto.id, incAuto.id], collapsed: true }),
      createVisualGroup({ title: 'Manual Spawn & Clear', nodeIds: [btnSpawn.id, manualCd.id, randMX.id, randMY.id, saveManualPos.id, spawnManual.id, incManual.id, btnClear.id, clearAll.id], collapsed: true }),
      createVisualGroup({ title: 'HUD Counter', nodeIds: [getSpawnedHud.id, setActiveVar.id, updateHud.id], collapsed: true })
    ]
  });

  const entities = [
    createBackgroundEntity({ type: 'world', layerId: 'layer_world_bg' }),
    createShapeEntity({
      id: 'entSpawnZone',
      scriptId: 'spawnZone',
      type: 'world',
      layerId: 'layer_world_bg',
      x: 960,
      y: 540,
      width: 1280,
      height: 640,
      zIndex: -5,
      color: GREYBOX_COLORS.uiPanel,
      outlineWidth: 2,
      outlineColor: GREYBOX_COLORS.uiOutline
    }),
    createShapeEntity({
      id: 'entSpawnerController',
      scriptId: 'spawnerController',
      type: 'world',
      layerId: 'layer_world_items',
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
      y: -468,
      width: 640,
      height: 36,
      value: 'Timer & Spawner (Auto 0.7s, Lifetime 3.5s)',
      fontSize: 22,
      color: GREYBOX_COLORS.text,
      align: 'center'
    }),
    createTextEntity({
      id: 'entHudStats',
      scriptId: 'hudStats',
      type: 'ui',
      layerId: 'layer_ui_hud',
      parentId: 'entHudGroup',
      x: 0,
      y: -428,
      width: 520,
      height: 32,
      value: 'Active: 0 / 12 | Total: 0',
      fontSize: 18,
      color: GREYBOX_COLORS.solid,
      align: 'center'
    }),
    createShapeEntity({
      id: 'entBtnSpawn',
      scriptId: 'btnSpawn',
      type: 'ui',
      layerId: 'layer_ui_hud',
      x: -104,
      y: 420,
      width: 180,
      height: 48,
      zIndex: 1,
      color: GREYBOX_COLORS.player
    }),
    createTextEntity({
      id: 'entBtnSpawnLabel',
      scriptId: 'btnSpawnLabel',
      type: 'ui',
      layerId: 'layer_ui_hud',
      parentId: 'entBtnSpawn',
      x: 0,
      y: 0,
      width: 164,
      height: 32,
      zIndex: 2,
      value: 'Spawn Now',
      fontSize: 18,
      color: GREYBOX_COLORS.textOnAccent,
      align: 'center',
      alignLine: 'middle'
    }),
    createShapeEntity({
      id: 'entBtnClear',
      scriptId: 'btnClear',
      type: 'ui',
      layerId: 'layer_ui_hud',
      x: 104,
      y: 420,
      width: 180,
      height: 48,
      zIndex: 1,
      color: GREYBOX_COLORS.hazard
    }),
    createTextEntity({
      id: 'entBtnClearLabel',
      scriptId: 'btnClearLabel',
      type: 'ui',
      layerId: 'layer_ui_hud',
      parentId: 'entBtnClear',
      x: 0,
      y: 0,
      width: 164,
      height: 32,
      zIndex: 2,
      value: 'Clear All',
      fontSize: 18,
      color: GREYBOX_COLORS.textOnAccent,
      align: 'center',
      alignLine: 'middle'
    })
  ];

  const mainScene = createSceneTemplate(
    {
      id: sceneId,
      scriptId: 'mainScene',
      settings: { backgroundColor: GREYBOX_COLORS.background },
      layersWorld: [
        { id: 'layer_world_bg', scriptId: 'bgLayer', zIndex: -10, visible: true, locked: false },
        { id: 'layer_world_items', scriptId: 'itemsLayer', zIndex: 1, visible: true, locked: false }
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
      { id: 'spawnCount', name: 'spawnCount', type: 'number', defaultValue: 0 },
      { id: 'activeCount', name: 'activeCount', type: 'number', defaultValue: 0 },
      { id: 'maxActive', name: 'maxActive', type: 'number', defaultValue: 12 }
    ],
    tags: ['Untagged', 'Spawned'],
    scenes: [mainScene],
    prefabs: [itemPrefab],
    scripts: [spawnerScript, itemScript],
    folders: []
  });
}
