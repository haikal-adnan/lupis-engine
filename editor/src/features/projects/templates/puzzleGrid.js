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
  const spawnerScriptId = 'script_gridSpawner_' + ts;
  const shuffleScriptId = 'script_gridShuffle_' + ts;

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
      layerId: 'boardLayer'
    }
  });
  const setSpawnedTiles = createNodeFromBlueprint('variableSet', {
    position: { x: 912, y: 48 },
    rootData: {
      scope: 'Global',
      variableId: 'spawnedTiles',
      items: [{ variableId: 'spawnedTiles', value: [], dataType: 'list' }]
    }
  });
  const countTiles = createNodeFromBlueprint('listLength', { position: { x: 912, y: 144 } });
  const setTileCount = createNodeFromBlueprint('variableSet', {
    position: { x: 1200, y: 48 },
    rootData: {
      scope: 'Local',
      variableId: 'tileCount',
      items: [{ variableId: 'tileCount', value: 0, dataType: 'number' }]
    }
  });
  const setHudInfo = createNodeFromBlueprint('setText', {
    position: { x: 1488, y: 48 },
    addInputs: ['value'],
    values: { targetEntity: 'hudInfo', value: 'Tiles: {local(tileCount)}' }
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
  const shuffleTiles = createNodeFromBlueprint('listShuffle', {
    position: { x: 336, y: 528 },
    rootData: {
      valueModes: { list: 'variable' },
      variableBindings: { list: 'spawnedTiles' }
    }
  });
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

  const spawnerScript = createScriptTemplate({
    id: spawnerScriptId,
    projectId,
    scriptId: 'gridSpawnerScript',
    type: 'component',
    localVariables: [
      { id: 'tileValues', name: 'tileValues', type: 'list', isExposed: true, defaultValue: [] },
      { id: 'tileCount', name: 'tileCount', type: 'number', isExposed: true, defaultValue: 0 }
    ],
    nodes: [
      fillValues, shuffleInit, setTileValues, gridSpawner, setSpawnedTiles, countTiles, setTileCount, setHudInfo,
      prefabBinder, initTileTint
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
      createEdge(countTiles.id, 'length', setTileCount.id, 'value'),
      createEdge(setSpawnedTiles.id, 'execOut', setTileCount.id, 'execIn'),
      createEdge(setTileCount.id, 'execOut', setHudInfo.id, 'execIn'),

      createEdge(gridSpawner.id, 'onSpawnItem', prefabBinder.id, 'execIn'),
      createEdge(gridSpawner.id, 'spawnedEntity', prefabBinder.id, 'targetEntity'),
      createEdge(gridSpawner.id, 'itemData', prefabBinder.id, 'data'),
      createEdge(gridSpawner.id, 'itemIndex', prefabBinder.id, 'itemIndex'),
      createEdge(prefabBinder.id, 'execOut', initTileTint.id, 'execIn'),
      createEdge(gridSpawner.id, 'spawnedEntity', initTileTint.id, 'targetEntity')
    ],
    groups: [
      createVisualGroup({
        title: 'Init & Spawn Grid',
        nodeIds: [fillValues.id, shuffleInit.id, setTileValues.id, gridSpawner.id, setSpawnedTiles.id, countTiles.id, setTileCount.id, setHudInfo.id],
        collapsed: true
      }),
      createVisualGroup({ title: 'Bind Spawned Tiles', nodeIds: [prefabBinder.id, initTileTint.id], collapsed: true })
    ]
  });

  const shuffleScript = createScriptTemplate({
    id: shuffleScriptId,
    projectId,
    scriptId: 'gridShuffleScript',
    type: 'component',
    localVariables: [],
    nodes: [shuffleBtn, shuffleTiles, forEachTile, tintTile, pulseTile, notifyShuffle],
    edges: [
      createEdge(shuffleBtn.id, 'onClick', shuffleTiles.id, 'execIn'),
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
        title: 'Shuffle Button & Loop',
        nodeIds: [shuffleBtn.id, shuffleTiles.id, forEachTile.id, tintTile.id, pulseTile.id, notifyShuffle.id],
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
      layerId: 'layer_ui_board',
      parentId: 'entBoardPanel',
      x: -168,
      y: -168,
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
      layerId: 'layer_ui_hud',
      parentId: 'entHudGroup',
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
      layerId: 'layer_ui_hud',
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
      layerId: 'layer_ui_hud',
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
      layerId: 'layer_world_controller',
      x: 0,
      y: 0,
      width: 16,
      height: 16,
      visible: false,
      components: {
        ScriptController: {
          data: [
            { assetId: spawnerScriptId, active: true },
            { assetId: shuffleScriptId, active: true }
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
      { id: 'spawnedTiles', name: 'spawnedTiles', type: 'list', defaultValue: [] }
    ],
    tags: ['Untagged', 'UI', 'Tile'],
    scenes: [mainScene],
    prefabs: [tilePrefab],
    scripts: [spawnerScript, shuffleScript],
    folders: []
  });
}
