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

const INITIAL_LIGHTS = [false, true, false, true, true, true, false, true, false];
const NEIGHBORS_MAP = {
  '0': [0, 1, 3],
  '1': [0, 1, 2, 4],
  '2': [1, 2, 5],
  '3': [0, 3, 4, 6],
  '4': [1, 3, 4, 5, 7],
  '5': [2, 4, 5, 8],
  '6': [3, 6, 7],
  '7': [4, 6, 7, 8],
  '8': [5, 7, 8]
};

const COLOR_ON = '#2563eb';
const COLOR_OFF = '#cbd5e1';

export function buildPuzzleGridTemplate({ projectId, projectName, description = '' }) {
  const ts = Date.now();
  const sceneId = 'scene_main_' + ts;
  const boardScriptId = 'script_lightsBoard_' + ts;
  const controlsScriptId = 'script_lightsControls_' + ts;
  const tileScriptId = 'script_lightsTile_' + ts;

  // --- Tile Click Script (attached to each spawned tile) ---
  const tileInteract = createNodeFromBlueprint('mouseEntityInteract', {
    position: { x: 48, y: 48 },
    rootData: { execInMode: 'onTick' },
    values: { targetEntity: 'self', useRaycast: true, useColliderBounds: false }
  });
  const tileIndexOf = createNodeFromBlueprint('listIndexOf', {
    position: { x: 336, y: 192 },
    rootData: {
      valueModes: { list: 'variable' },
      variableBindings: { list: 'spawnedTiles' }
    }
  });
  const setSelectedIdx = createNodeFromBlueprint('variableSet', {
    position: { x: 624, y: 48 },
    rootData: {
      scope: 'Global',
      variableId: 'selectedIndex',
      items: [{ variableId: 'selectedIndex', value: -1, dataType: 'number' }]
    }
  });
  const emitToggle = createNodeFromBlueprint('actionEmitSignal', {
    position: { x: 912, y: 48 },
    values: { signalName: 'toggleTile', value: true }
  });

  const tileScript = createScriptTemplate({
    id: tileScriptId,
    projectId,
    scriptId: 'lightsTileScript',
    type: 'component',
    localVariables: [],
    nodes: [tileInteract, tileIndexOf, setSelectedIdx, emitToggle],
    edges: [
      createEdge(tileInteract.id, 'selfEntity', tileIndexOf.id, 'value'),
      createEdge(tileIndexOf.id, 'index', setSelectedIdx.id, 'value'),
      createEdge(tileInteract.id, 'onDown', setSelectedIdx.id, 'execIn'),
      createEdge(setSelectedIdx.id, 'execOut', emitToggle.id, 'execIn')
    ],
    groups: [
      createVisualGroup({
        title: 'Tile Click Signal',
        nodeIds: [tileInteract.id, tileIndexOf.id, setSelectedIdx.id, emitToggle.id],
        collapsed: true
      })
    ]
  });

  const tilePrefab = createPrefabTemplate({
    id: 'prefab_tileGrid',
    projectId,
    scriptId: 'tilePrefab',
    type: 'ui',
    data: createShapeEntity({
      id: 'entTilePrefab',
      scriptId: 'tilePrefab',
      type: 'ui',
      x: 0,
      y: 0,
      width: 112,
      height: 112,
      color: COLOR_OFF,
      outlineWidth: 2,
      outlineColor: GREYBOX_COLORS.uiOutline,
      components: {
        ScriptController: { data: [{ assetId: tileScriptId, active: true }] }
      }
    }),
    children: []
  });

  // --- Board Script (spawn 3x3, toggle neighbors, refresh colors, check win) ---
  const gridSpawner = createNodeFromBlueprint('uiGridSpawner', {
    position: { x: 48, y: 48 },
    rootData: { execInMode: 'onSceneStart' },
    values: {
      prefabName: 'tilePrefab',
      totalCount: 9,
      columns: 3,
      spacingX: 128,
      spacingY: 128,
      startX: 0,
      startY: 0,
      parentEntity: 'boardContainer',
      layerId: 'boardLayer'
    }
  });
  const setSpawnedTiles = createNodeFromBlueprint('variableSet', {
    position: { x: 336, y: 48 },
    rootData: {
      scope: 'Global',
      variableId: 'spawnedTiles',
      items: [{ variableId: 'spawnedTiles', value: [], dataType: 'list' }]
    }
  });
  const emitInitRefresh = createNodeFromBlueprint('actionEmitSignal', {
    position: { x: 624, y: 48 },
    values: { signalName: 'refreshBoard', value: true }
  });

  // Toggle selected tile + orthogonal neighbors
  const onToggleSignal = createNodeFromBlueprint('eventOnSignal', {
    position: { x: 48, y: 240 },
    values: { signalName: 'toggleTile' }
  });
  const guardNotSolved = createNodeFromBlueprint('logicBranch', {
    position: { x: 336, y: 240 },
    rootData: {
      valueModes: { condition: 'variable' },
      variableBindings: { condition: 'solved' }
    }
  });
  const selectedIndexToKey = createNodeFromBlueprint('convertType', {
    position: { x: 48, y: 336 },
    rootData: {
      valueModes: { value: 'variable' },
      variableBindings: { value: 'selectedIndex' }
    },
    values: { targetType: 'string' }
  });
  const getNeighbors = createNodeFromBlueprint('mapGet', {
    position: { x: 336, y: 336 },
    rootData: {
      valueModes: { map: 'variable' },
      variableBindings: { map: 'neighborsMap' }
    },
    values: { key: '0' }
  });
  const forEachNeighbor = createNodeFromBlueprint('logicForEach', {
    position: { x: 624, y: 240 }
  });
  const getCurLight = createNodeFromBlueprint('listGet', {
    position: { x: 912, y: 408 },
    rootData: {
      valueModes: { list: 'variable' },
      variableBindings: { list: 'lightsState' }
    },
    values: { index: 0 }
  });
  const invertLight = createNodeFromBlueprint('logicNot', {
    position: { x: 1200, y: 408 }
  });
  const setLightItem = createNodeFromBlueprint('listSet', {
    position: { x: 1488, y: 240 },
    rootData: {
      valueModes: { list: 'variable' },
      variableBindings: { list: 'lightsState' }
    },
    values: { index: 0, value: false }
  });
  const saveLightsAfterToggle = createNodeFromBlueprint('variableSet', {
    position: { x: 1776, y: 240 },
    rootData: {
      scope: 'Global',
      variableId: 'lightsState',
      items: [{ variableId: 'lightsState', value: [], dataType: 'list' }]
    }
  });
  const incMoves = createNodeFromBlueprint('variableSet', {
    position: { x: 912, y: 552 },
    rootData: {
      scope: 'Global',
      variableId: 'moves',
      valueModes: { value: 'variable' },
      variableBindings: { value: 'moves' },
      variableModifiers: { value: { type: 'add', value: 1 } },
      items: [{ variableId: 'moves', value: 0, dataType: 'number' }]
    }
  });
  const emitRefreshAfterToggle = createNodeFromBlueprint('actionEmitSignal', {
    position: { x: 1200, y: 552 },
    values: { signalName: 'refreshBoard', value: true }
  });

  // Refresh board colors, count lit tiles, and check solved (litCount == 9)
  const onRefreshSignal = createNodeFromBlueprint('eventOnSignal', {
    position: { x: 48, y: 744 },
    values: { signalName: 'refreshBoard' }
  });
  const resetLitCount = createNodeFromBlueprint('variableSet', {
    position: { x: 336, y: 744 },
    rootData: {
      scope: 'Global',
      variableId: 'litCount',
      items: [{ variableId: 'litCount', value: 0, dataType: 'number' }]
    },
    values: { value: 0 }
  });
  const forEachTileState = createNodeFromBlueprint('logicForEach', {
    position: { x: 624, y: 744 },
    rootData: {
      valueModes: { list: 'variable' },
      variableBindings: { list: 'lightsState' }
    }
  });
  const getTileEntity = createNodeFromBlueprint('listGet', {
    position: { x: 912, y: 912 },
    rootData: {
      valueModes: { list: 'variable' },
      variableBindings: { list: 'spawnedTiles' }
    },
    values: { index: 0 }
  });
  const setCurTile = createNodeFromBlueprint('variableSet', {
    position: { x: 1200, y: 744 },
    rootData: {
      scope: 'Local',
      variableId: 'curTile',
      items: [{ variableId: 'curTile', value: '', dataType: 'string' }]
    }
  });
  const setCurLit = createNodeFromBlueprint('variableSet', {
    position: { x: 912, y: 744 },
    rootData: {
      scope: 'Local',
      variableId: 'curLit',
      items: [{ variableId: 'curLit', value: false, dataType: 'boolean' }]
    }
  });
  const branchTileOn = createNodeFromBlueprint('logicBranch', {
    position: { x: 1488, y: 744 },
    rootData: {
      valueModes: { condition: 'variable' },
      variableBindings: { condition: 'curLit' }
    }
  });
  const tintTileOn = createNodeFromBlueprint('shapeSetTint', {
    position: { x: 1776, y: 744 },
    rootData: {
      valueModes: { targetEntity: 'variable' },
      variableBindings: { targetEntity: 'curTile' }
    },
    values: { targetEntity: 'self', color: COLOR_ON, overrideElements: true }
  });
  const incLitCount = createNodeFromBlueprint('variableSet', {
    position: { x: 2064, y: 744 },
    rootData: {
      scope: 'Global',
      variableId: 'litCount',
      valueModes: { value: 'variable' },
      variableBindings: { value: 'litCount' },
      variableModifiers: { value: { type: 'add', value: 1 } },
      items: [{ variableId: 'litCount', value: 0, dataType: 'number' }]
    }
  });
  const tintTileOff = createNodeFromBlueprint('shapeSetTint', {
    position: { x: 1776, y: 936 },
    rootData: {
      valueModes: { targetEntity: 'variable' },
      variableBindings: { targetEntity: 'curTile' }
    },
    values: { targetEntity: 'self', color: COLOR_OFF, overrideElements: true }
  });
  const cmpSolved = createNodeFromBlueprint('logicCompare', {
    position: { x: 624, y: 1128 },
    rootData: {
      valueModes: { a: 'variable' },
      variableBindings: { a: 'litCount' }
    },
    values: { a: 0, b: 9, compare: 'equal' }
  });
  const branchSolved = createNodeFromBlueprint('logicBranch', {
    position: { x: 912, y: 1056 }
  });
  const setSolvedTrue = createNodeFromBlueprint('variableSet', {
    position: { x: 1200, y: 1056 },
    rootData: {
      scope: 'Global',
      variableId: 'solved',
      items: [{ variableId: 'solved', value: true, dataType: 'boolean' }]
    },
    values: { value: true }
  });
  const hudSolved = createNodeFromBlueprint('setText', {
    position: { x: 1488, y: 1056 },
    addInputs: ['value'],
    values: { targetEntity: 'hudInfo', value: 'Solved in {global(moves)} moves!' }
  });
  const notifySolved = createNodeFromBlueprint('uiNotification', {
    position: { x: 1776, y: 1128 },
    values: { source: 'Lights Out', message: 'Puzzle solved!' }
  });
  const hudPlaying = createNodeFromBlueprint('setText', {
    position: { x: 1200, y: 1200 },
    addInputs: ['value'],
    values: { targetEntity: 'hudInfo', value: 'Moves: {global(moves)} | Lit: {global(litCount)} / 9' }
  });

  const boardScript = createScriptTemplate({
    id: boardScriptId,
    projectId,
    scriptId: 'lightsBoardScript',
    type: 'component',
    localVariables: [
      { id: 'curLit', name: 'curLit', type: 'boolean', isExposed: true, defaultValue: false },
      { id: 'curTile', name: 'curTile', type: 'string', isExposed: true, defaultValue: '' }
    ],
    nodes: [
      gridSpawner, setSpawnedTiles, emitInitRefresh,
      onToggleSignal, guardNotSolved, selectedIndexToKey, getNeighbors, forEachNeighbor, getCurLight, invertLight, setLightItem, saveLightsAfterToggle, incMoves, emitRefreshAfterToggle,
      onRefreshSignal, resetLitCount, forEachTileState, setCurLit, getTileEntity, setCurTile, branchTileOn, tintTileOn, incLitCount, tintTileOff,
      cmpSolved, branchSolved, setSolvedTrue, hudSolved, notifySolved, hudPlaying
    ],
    edges: [
      createEdge(gridSpawner.id, 'execOut', setSpawnedTiles.id, 'execIn'),
      createEdge(gridSpawner.id, 'spawnedEntities', setSpawnedTiles.id, 'value'),
      createEdge(setSpawnedTiles.id, 'execOut', emitInitRefresh.id, 'execIn'),

      createEdge(onToggleSignal.id, 'execOut', guardNotSolved.id, 'execIn'),
      createEdge(guardNotSolved.id, 'onFalse', forEachNeighbor.id, 'execIn'),
      createEdge(selectedIndexToKey.id, 'asString', getNeighbors.id, 'key'),
      createEdge(getNeighbors.id, 'value', forEachNeighbor.id, 'list'),
      createEdge(forEachNeighbor.id, 'loopBody', setLightItem.id, 'execIn'),
      createEdge(forEachNeighbor.id, 'item', getCurLight.id, 'index'),
      createEdge(getCurLight.id, 'item', invertLight.id, 'value'),
      createEdge(forEachNeighbor.id, 'item', setLightItem.id, 'index'),
      createEdge(invertLight.id, 'result', setLightItem.id, 'value'),
      createEdge(setLightItem.id, 'execOut', saveLightsAfterToggle.id, 'execIn'),
      createEdge(setLightItem.id, 'listOut', saveLightsAfterToggle.id, 'value'),
      createEdge(forEachNeighbor.id, 'completed', incMoves.id, 'execIn'),
      createEdge(incMoves.id, 'execOut', emitRefreshAfterToggle.id, 'execIn'),

      createEdge(onRefreshSignal.id, 'execOut', resetLitCount.id, 'execIn'),
      createEdge(resetLitCount.id, 'execOut', forEachTileState.id, 'execIn'),
      createEdge(forEachTileState.id, 'loopBody', setCurLit.id, 'execIn'),
      createEdge(forEachTileState.id, 'item', setCurLit.id, 'value'),
      createEdge(forEachTileState.id, 'index', getTileEntity.id, 'index'),
      createEdge(setCurLit.id, 'execOut', setCurTile.id, 'execIn'),
      createEdge(getTileEntity.id, 'item', setCurTile.id, 'value'),
      createEdge(setCurTile.id, 'execOut', branchTileOn.id, 'execIn'),
      createEdge(branchTileOn.id, 'onTrue', tintTileOn.id, 'execIn'),
      createEdge(tintTileOn.id, 'execOut', incLitCount.id, 'execIn'),
      createEdge(branchTileOn.id, 'onFalse', tintTileOff.id, 'execIn'),
      createEdge(forEachTileState.id, 'completed', branchSolved.id, 'execIn'),
      createEdge(cmpSolved.id, 'result', branchSolved.id, 'condition'),
      createEdge(branchSolved.id, 'onTrue', setSolvedTrue.id, 'execIn'),
      createEdge(setSolvedTrue.id, 'execOut', hudSolved.id, 'execIn'),
      createEdge(hudSolved.id, 'execOut', notifySolved.id, 'execIn'),
      createEdge(branchSolved.id, 'onFalse', hudPlaying.id, 'execIn')
    ],
    groups: [
      createVisualGroup({
        title: 'Spawn 3x3 Board',
        nodeIds: [gridSpawner.id, setSpawnedTiles.id, emitInitRefresh.id],
        collapsed: true
      }),
      createVisualGroup({
        title: 'Toggle Tile & Neighbors',
        nodeIds: [onToggleSignal.id, guardNotSolved.id, selectedIndexToKey.id, getNeighbors.id, forEachNeighbor.id, getCurLight.id, invertLight.id, setLightItem.id, saveLightsAfterToggle.id, incMoves.id, emitRefreshAfterToggle.id],
        collapsed: true
      }),
      createVisualGroup({
        title: 'Render & Check Win',
        nodeIds: [onRefreshSignal.id, resetLitCount.id, forEachTileState.id, setCurLit.id, getTileEntity.id, setCurTile.id, branchTileOn.id, tintTileOn.id, incLitCount.id, tintTileOff.id, cmpSolved.id, branchSolved.id, setSolvedTrue.id, hudSolved.id, notifySolved.id, hudPlaying.id],
        collapsed: true
      })
    ]
  });

  // --- Controls Script (Shuffle & Reset buttons) ---
  const shuffleBtn = createNodeFromBlueprint('uiButtonScaleEffect', {
    position: { x: 48, y: 48 },
    rootData: { execInMode: 'onTick' },
    values: { targetEntity: 'btnShuffle', useRaycast: true, scaleNormal: 1, scaleHover: 1.05, scalePressed: 0.95, lerpSpeed: 0.25 }
  });
  const shuffleLights = createNodeFromBlueprint('listShuffle', {
    position: { x: 336, y: 48 },
    rootData: {
      valueModes: { list: 'variable' },
      variableBindings: { list: 'lightsState' }
    }
  });
  const saveShuffled = createNodeFromBlueprint('variableSet', {
    position: { x: 624, y: 48 },
    rootData: {
      scope: 'Global',
      variableId: 'lightsState',
      items: [{ variableId: 'lightsState', value: [], dataType: 'list' }]
    }
  });
  const resetAfterShuffle = createNodeFromBlueprint('variableSet', {
    position: { x: 912, y: 48 },
    rootData: {
      scope: 'Global',
      variableId: 'moves',
      items: [
        { variableId: 'moves', value: 0, dataType: 'number' },
        { variableId: 'solved', value: false, dataType: 'boolean' }
      ]
    }
  });
  const emitShuffleRefresh = createNodeFromBlueprint('actionEmitSignal', {
    position: { x: 1200, y: 48 },
    values: { signalName: 'refreshBoard', value: true }
  });

  const resetBtn = createNodeFromBlueprint('uiButtonScaleEffect', {
    position: { x: 48, y: 240 },
    rootData: { execInMode: 'onTick' },
    values: { targetEntity: 'btnReset', useRaycast: true, scaleNormal: 1, scaleHover: 1.05, scalePressed: 0.95, lerpSpeed: 0.25 }
  });
  const restorePattern = createNodeFromBlueprint('variableSet', {
    position: { x: 336, y: 240 },
    rootData: {
      scope: 'Global',
      variableId: 'lightsState',
      items: [
        { variableId: 'lightsState', value: [...INITIAL_LIGHTS], dataType: 'list' },
        { variableId: 'moves', value: 0, dataType: 'number' },
        { variableId: 'solved', value: false, dataType: 'boolean' }
      ]
    },
    values: { value: [...INITIAL_LIGHTS], value1: 0, value2: false }
  });
  const emitResetRefresh = createNodeFromBlueprint('actionEmitSignal', {
    position: { x: 624, y: 240 },
    values: { signalName: 'refreshBoard', value: true }
  });

  const controlsScript = createScriptTemplate({
    id: controlsScriptId,
    projectId,
    scriptId: 'lightsControlsScript',
    type: 'component',
    localVariables: [],
    nodes: [
      shuffleBtn, shuffleLights, saveShuffled, resetAfterShuffle, emitShuffleRefresh,
      resetBtn, restorePattern, emitResetRefresh
    ],
    edges: [
      createEdge(shuffleBtn.id, 'onClick', shuffleLights.id, 'execIn'),
      createEdge(shuffleLights.id, 'execOut', saveShuffled.id, 'execIn'),
      createEdge(shuffleLights.id, 'listOut', saveShuffled.id, 'value'),
      createEdge(saveShuffled.id, 'execOut', resetAfterShuffle.id, 'execIn'),
      createEdge(resetAfterShuffle.id, 'execOut', emitShuffleRefresh.id, 'execIn'),

      createEdge(resetBtn.id, 'onClick', restorePattern.id, 'execIn'),
      createEdge(restorePattern.id, 'execOut', emitResetRefresh.id, 'execIn')
    ],
    groups: [
      createVisualGroup({
        title: 'Shuffle Board',
        nodeIds: [shuffleBtn.id, shuffleLights.id, saveShuffled.id, resetAfterShuffle.id, emitShuffleRefresh.id],
        collapsed: true
      }),
      createVisualGroup({
        title: 'Reset Board',
        nodeIds: [resetBtn.id, restorePattern.id, emitResetRefresh.id],
        collapsed: true
      })
    ]
  });

  const entities = [
    createBackgroundEntity({ type: 'ui', layerId: 'layer_ui_bg' }),
    createShapeEntity({
      id: 'entBoardPanel',
      scriptId: 'boardPanel',
      type: 'ui',
      layerId: 'layer_ui_board',
      x: 0,
      y: 0,
      width: 440,
      height: 440,
      zIndex: 0,
      color: GREYBOX_COLORS.uiPanel,
      outlineWidth: 2,
      outlineColor: GREYBOX_COLORS.uiOutline
    }),
    createShapeEntity({
      id: 'entBoardContainer',
      scriptId: 'boardContainer',
      type: 'ui',
      layerId: 'layer_ui_board',
      parentId: 'entBoardPanel',
      x: -128,
      y: -128,
      width: 16,
      height: 16,
      opacity: 0,
      fillOpacity: 0,
      visible: true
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
      y: -308,
      width: 480,
      height: 40,
      value: 'Lights Out (3x3)',
      fontSize: 26,
      color: GREYBOX_COLORS.text,
      align: 'center'
    }),
    createTextEntity({
      id: 'entHudHint',
      scriptId: 'hudHint',
      type: 'ui',
      layerId: 'layer_ui_hud',
      parentId: 'entHudGroup',
      x: 0,
      y: -272,
      width: 520,
      height: 28,
      value: 'Turn all tiles blue. Click toggles a tile and neighbors.',
      fontSize: 16,
      color: GREYBOX_COLORS.solid,
      align: 'center'
    }),
    createTextEntity({
      id: 'entHudInfo',
      scriptId: 'hudInfo',
      type: 'ui',
      layerId: 'layer_ui_hud',
      parentId: 'entHudGroup',
      x: 0,
      y: -242,
      width: 400,
      height: 32,
      value: 'Moves: 0 | Lit: 5 / 9',
      fontSize: 18,
      color: GREYBOX_COLORS.text,
      align: 'center'
    }),
    createShapeEntity({
      id: 'entBtnShuffle',
      scriptId: 'btnShuffle',
      type: 'ui',
      layerId: 'layer_ui_hud',
      x: -96,
      y: 284,
      width: 168,
      height: 44,
      zIndex: 1,
      color: GREYBOX_COLORS.player
    }),
    createTextEntity({
      id: 'entBtnShuffleLabel',
      scriptId: 'btnShuffleLabel',
      type: 'ui',
      layerId: 'layer_ui_hud',
      parentId: 'entBtnShuffle',
      x: 0,
      y: 0,
      width: 150,
      height: 32,
      zIndex: 2,
      value: 'Shuffle',
      fontSize: 18,
      color: GREYBOX_COLORS.textOnAccent,
      align: 'center',
      alignLine: 'middle'
    }),
    createShapeEntity({
      id: 'entBtnReset',
      scriptId: 'btnReset',
      type: 'ui',
      layerId: 'layer_ui_hud',
      x: 96,
      y: 284,
      width: 168,
      height: 44,
      zIndex: 1,
      color: GREYBOX_COLORS.solid
    }),
    createTextEntity({
      id: 'entBtnResetLabel',
      scriptId: 'btnResetLabel',
      type: 'ui',
      layerId: 'layer_ui_hud',
      parentId: 'entBtnReset',
      x: 0,
      y: 0,
      width: 150,
      height: 32,
      zIndex: 2,
      value: 'Reset',
      fontSize: 18,
      color: GREYBOX_COLORS.textOnAccent,
      align: 'center',
      alignLine: 'middle'
    }),
    createShapeEntity({
      id: 'entGridController',
      scriptId: 'gridController',
      type: 'world',
      layerId: 'layer_world_controller',
      x: 0,
      y: 0,
      width: 16,
      height: 16,
      visible: false,
      components: {
        ScriptController: {
          data: [
            { assetId: boardScriptId, active: true },
            { assetId: controlsScriptId, active: true }
          ]
        }
      }
    })
  ];

  const mainScene = createSceneTemplate(
    {
      id: sceneId,
      scriptId: 'mainScene',
      settings: { backgroundColor: GREYBOX_COLORS.background },
      layersWorld: [
        { id: 'layer_world_controller', scriptId: 'controllerLayer', zIndex: 0, visible: true, locked: false }
      ],
      layersUI: [
        { id: 'layer_ui_bg', scriptId: 'uiBgLayer', zIndex: -10, visible: true, locked: false },
        { id: 'layer_ui_board', scriptId: 'boardLayer', zIndex: 0, visible: true, locked: false },
        { id: 'layer_ui_hud', scriptId: 'hudLayer', zIndex: 5, visible: true, locked: false }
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
      { id: 'spawnedTiles', name: 'spawnedTiles', type: 'list', defaultValue: [] },
      { id: 'lightsState', name: 'lightsState', type: 'list', defaultValue: [...INITIAL_LIGHTS] },
      { id: 'neighborsMap', name: 'neighborsMap', type: 'map', defaultValue: NEIGHBORS_MAP },
      { id: 'selectedIndex', name: 'selectedIndex', type: 'number', defaultValue: -1 },
      { id: 'moves', name: 'moves', type: 'number', defaultValue: 0 },
      { id: 'litCount', name: 'litCount', type: 'number', defaultValue: 5 },
      { id: 'solved', name: 'solved', type: 'boolean', defaultValue: false }
    ],
    tags: ['Untagged', 'UI', 'Tile'],
    scenes: [mainScene],
    prefabs: [tilePrefab],
    scripts: [boardScript, controlsScript, tileScript],
    folders: []
  });
}
