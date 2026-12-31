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

export function buildPuzzleGridTemplate({ projectId, projectName, description = '' }) {
  const ts = Date.now();
  const sceneId = 'scene_main_' + ts;
  const scriptId = 'script_puzzleGrid_' + ts;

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
      width: 96,
      height: 96,
      color: GREYBOX_COLORS.uiTrack,
      outlineWidth: 2,
      outlineColor: GREYBOX_COLORS.uiOutline
    }),
    children: [
      createTextEntity({
        id: 'entTileLabel',
        scriptId: 'tileLabel',
        type: 'ui',
        parentId: 'entTilePrefab',
        x: 0,
        y: 0,
        width: 80,
        height: 40,
        zIndex: 1,
        value: '1',
        fontSize: 22,
        color: GREYBOX_COLORS.text,
        align: 'center',
        alignLine: 'middle'
      })
    ]
  });

  const fillValues = createNodeFromBlueprint('listFill', { position: { x: 48, y: 144 }, values: { length: 16, value: 1 } });
  const shuffleInit = createNodeFromBlueprint('listShuffle', { position: { x: 48, y: 48 }, rootData: { execInMode: 'onSceneStart' } });
  const setTileValues = createNodeFromBlueprint('variableSet', {
    position: { x: 336, y: 48 },
    rootData: {
      scope: 'Local',
      variableId: 'tileValues',
      items: [{ variableId: 'tileValues', value: [], dataType: 'list' }]
    }
  });
  const gridSpawner = createNodeFromBlueprint('uiGridSpawner', {
    position: { x: 624, y: 48 },
    values: {
      prefabName: 'tilePrefab',
      totalCount: 16,
      columns: 4,
      spacingX: 112,
      spacingY: 112,
      startX: 0,
      startY: 0,
      parentEntity: 'boardContainer',
      layerId: 'uiLayer'
    }
  });
  const setSpawnedTiles = createNodeFromBlueprint('variableSet', {
    position: { x: 912, y: 48 },
    rootData: {
      scope: 'Local',
      variableId: 'spawnedTiles',
      items: [{ variableId: 'spawnedTiles', value: [], dataType: 'list' }]
    }
  });
  const countTiles = createNodeFromBlueprint('listLength', { position: { x: 912, y: 144 } });
  const fmtTiles = createNodeFromBlueprint('stringFormat', { position: { x: 1200, y: 144 }, values: { format: 'Tiles: {v0}' } });
  const setHudInfo = createNodeFromBlueprint('setText', {
    position: { x: 1200, y: 48 },
    addInputs: ['value'],
    values: { targetEntity: 'hudInfo' }
  });

  const prefabBinder = createNodeFromBlueprint('uiPrefabBinder', {
    position: { x: 48, y: 312 },
    values: { targetEntity: 'self', data: null, itemIndex: 0, bindings: [] }
  });
  const initTileTint = createNodeFromBlueprint('shapeSetTint', {
    position: { x: 336, y: 312 },
    values: { targetEntity: 'self', color: GREYBOX_COLORS.uiTrack, overrideElements: true }
  });

  const shuffleBtn = createNodeFromBlueprint('uiButtonScaleEffect', {
    position: { x: 48, y: 528 },
    rootData: { execInMode: 'onTick' },
    values: { targetEntity: 'btnShuffle', useRaycast: true, scaleNormal: 1, scaleHover: 1.05, scalePressed: 0.95, lerpSpeed: 0.25 }
  });
  const getSpawned = createNodeFromBlueprint('variableGet', {
    position: { x: 48, y: 624 },
    rootData: {
      scope: 'Local',
      variableId: 'spawnedTiles',
      items: [{ variableId: 'spawnedTiles', value: [], dataType: 'list' }]
    }
  });
  const shuffleTiles = createNodeFromBlueprint('listShuffle', { position: { x: 336, y: 528 } });
  const forEachTile = createNodeFromBlueprint('logicForEach', { position: { x: 624, y: 528 } });
  const tintTile = createNodeFromBlueprint('shapeSetTint', {
    position: { x: 912, y: 528 },
    values: { targetEntity: 'self', color: '#bfdbfe', overrideElements: true }
  });
  const pulseTile = createNodeFromBlueprint('tweenScaleTo', {
    position: { x: 1200, y: 528 },
    values: { targetEntity: 'self', scaleX: 1.05, scaleY: 1.05, duration: 0.12 }
  });
  const notifyShuffle = createNodeFromBlueprint('uiNotification', {
    position: { x: 912, y: 624 },
    values: { source: 'Puzzle Grid', message: 'Grid shuffled' }
  });

  const script = createScriptTemplate({
    id: scriptId,
    projectId,
    scriptId: 'puzzleGridScript',
    type: 'component',
    localVariables: [
      { id: 'tileValues', name: 'tileValues', type: 'list', isExposed: false, defaultValue: [] },
      { id: 'spawnedTiles', name: 'spawnedTiles', type: 'list', isExposed: false, defaultValue: [] }
    ],
    nodes: [
      fillValues, shuffleInit, setTileValues, gridSpawner, setSpawnedTiles, countTiles, fmtTiles, setHudInfo,
      prefabBinder, initTileTint,
      shuffleBtn, getSpawned, shuffleTiles, forEachTile, tintTile, pulseTile, notifyShuffle
    ],
    edges: [
      createEdge(fillValues.id, 'result', shuffleInit.id, 'list'),
      createEdge(shuffleInit.id, 'execOut', setTileValues.id, 'execIn'),
      createEdge(shuffleInit.id, 'listOut', setTileValues.id, 'value'),
      createEdge(setTileValues.id, 'execOut', gridSpawner.id, 'execIn'),
      createEdge(setTileValues.id, 'valueOut', gridSpawner.id, 'dataList'),
      createEdge(gridSpawner.id, 'execOut', setSpawnedTiles.id, 'execIn'),
      createEdge(gridSpawner.id, 'spawnedEntities', setSpawnedTiles.id, 'value'),
      createEdge(setSpawnedTiles.id, 'valueOut', countTiles.id, 'list'),
      createEdge(countTiles.id, 'length', fmtTiles.id, 'v0'),
      createEdge(setSpawnedTiles.id, 'execOut', setHudInfo.id, 'execIn'),
      createEdge(fmtTiles.id, 'result', setHudInfo.id, 'value'),

      createEdge(gridSpawner.id, 'onSpawnItem', prefabBinder.id, 'execIn'),
      createEdge(gridSpawner.id, 'spawnedEntity', prefabBinder.id, 'targetEntity'),
      createEdge(gridSpawner.id, 'itemData', prefabBinder.id, 'data'),
      createEdge(gridSpawner.id, 'itemIndex', prefabBinder.id, 'itemIndex'),
      createEdge(prefabBinder.id, 'execOut', initTileTint.id, 'execIn'),
      createEdge(gridSpawner.id, 'spawnedEntity', initTileTint.id, 'targetEntity'),

      createEdge(shuffleBtn.id, 'onClick', shuffleTiles.id, 'execIn'),
      createEdge(getSpawned.id, 'value', shuffleTiles.id, 'list'),
      createEdge(shuffleTiles.id, 'execOut', forEachTile.id, 'execIn'),
      createEdge(shuffleTiles.id, 'listOut', forEachTile.id, 'list'),
      createEdge(forEachTile.id, 'loopBody', tintTile.id, 'execIn'),
      createEdge(forEachTile.id, 'item', tintTile.id, 'targetEntity'),
      createEdge(tintTile.id, 'execOut', pulseTile.id, 'execIn'),
      createEdge(forEachTile.id, 'item', pulseTile.id, 'targetEntity'),
      createEdge(forEachTile.id, 'completed', notifyShuffle.id, 'execIn')
    ],
    groups: [
      createVisualGroup({
        title: 'Init & Spawn Grid',
        nodeIds: [fillValues.id, shuffleInit.id, setTileValues.id, gridSpawner.id, setSpawnedTiles.id, countTiles.id, fmtTiles.id, setHudInfo.id],
        collapsed: false
      }),
      createVisualGroup({ title: 'Bind Spawned Tiles', nodeIds: [prefabBinder.id, initTileTint.id], collapsed: false }),
      createVisualGroup({
        title: 'Shuffle Button & Loop',
        nodeIds: [shuffleBtn.id, getSpawned.id, shuffleTiles.id, forEachTile.id, tintTile.id, pulseTile.id, notifyShuffle.id],
        collapsed: false
      })
    ]
  });

  const entities = [
    createBackgroundEntity({ type: 'ui' }),
    createShapeEntity({
      id: 'entBoardPanel',
      scriptId: 'boardPanel',
      type: 'ui',
      x: 0,
      y: 0,
      width: 480,
      height: 480,
      zIndex: 0,
      color: GREYBOX_COLORS.uiPanel,
      outlineWidth: 2,
      outlineColor: GREYBOX_COLORS.uiOutline
    }),
    createShapeEntity({
      id: 'entBoardContainer',
      scriptId: 'boardContainer',
      type: 'ui',
      parentId: 'entBoardPanel',
      x: -168,
      y: -168,
      width: 16,
      height: 16,
      opacity: 0,
      fillOpacity: 0,
      visible: true
    }),
    createTextEntity({
      id: 'entHudTitle',
      scriptId: 'hudTitle',
      type: 'ui',
      x: 0,
      y: -308,
      width: 360,
      height: 40,
      value: 'Puzzle Grid (4x4)',
      fontSize: 26,
      color: GREYBOX_COLORS.text,
      align: 'center'
    }),
    createTextEntity({
      id: 'entHudInfo',
      scriptId: 'hudInfo',
      type: 'ui',
      x: 0,
      y: -266,
      width: 240,
      height: 32,
      value: 'Tiles: 16',
      fontSize: 18,
      color: GREYBOX_COLORS.text,
      align: 'center'
    }),
    createShapeEntity({
      id: 'entBtnShuffle',
      scriptId: 'btnShuffle',
      type: 'ui',
      x: 0,
      y: 296,
      width: 180,
      height: 44,
      zIndex: 1,
      color: GREYBOX_COLORS.player
    }),
    createTextEntity({
      id: 'entBtnShuffleLabel',
      scriptId: 'btnShuffleLabel',
      type: 'ui',
      parentId: 'entBtnShuffle',
      x: 0,
      y: 0,
      width: 160,
      height: 32,
      zIndex: 2,
      value: 'Shuffle Grid',
      fontSize: 18,
      color: GREYBOX_COLORS.textOnAccent,
      align: 'center',
      alignLine: 'middle'
    }),
    createShapeEntity({
      id: 'entGridController',
      scriptId: 'gridController',
      type: 'world',
      x: 0,
      y: 0,
      width: 16,
      height: 16,
      visible: false,
      components: { ScriptController: { data: [{ assetId: scriptId, active: true }] } }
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
    tags: ['Untagged', 'UI', 'Tile'],
    scenes: [mainScene],
    prefabs: [tilePrefab],
    scripts: [script],
    folders: []
  });
}
