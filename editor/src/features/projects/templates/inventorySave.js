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

export function buildInventorySaveTemplate({ projectId, projectName, description = '' }) {
  const ts = Date.now();
  const sceneId = 'scene_main_' + ts;
  const invScriptId = 'script_invSave_' + ts;

  const initLen = createNodeFromBlueprint('listLength', {
    position: { x: 48, y: 192 },
    rootData: { valueModes: { list: 'variable' }, variableBindings: { list: 'items' } }
  });
  const initCount = createNodeFromBlueprint('variableSet', {
    position: { x: 336, y: 48 },
    rootData: {
      execInMode: 'onSceneStart',
      scope: 'Global',
      variableId: 'itemCount',
      items: [{ variableId: 'itemCount', value: 0, dataType: 'number' }]
    }
  });
  const initHud = createNodeFromBlueprint('setText', {
    position: { x: 624, y: 48 },
    addInputs: ['value'],
    values: { targetEntity: 'hudState', value: 'Items ({global(itemCount)}): {global(items)} | Coins: {global(coins)}' }
  });

  // Add item
  const btnAdd = createNodeFromBlueprint('uiButtonScaleEffect', {
    position: { x: 48, y: 360 },
    rootData: { execInMode: 'onTick' },
    values: { targetEntity: 'btnAdd', useRaycast: true, scaleNormal: 1, scaleHover: 1.05, scalePressed: 0.95, lerpSpeed: 0.25 }
  });
  const pushItem = createNodeFromBlueprint('listPush', {
    position: { x: 336, y: 360 },
    rootData: { valueModes: { list: 'variable' }, variableBindings: { list: 'items' } },
    values: { value: 'Potion' }
  });
  const saveAdded = createNodeFromBlueprint('variableSet', {
    position: { x: 624, y: 360 },
    rootData: { scope: 'Global', variableId: 'items', items: [{ variableId: 'items', value: [], dataType: 'list' }] }
  });
  const addLen = createNodeFromBlueprint('listLength', {
    position: { x: 624, y: 504 },
    rootData: { valueModes: { list: 'variable' }, variableBindings: { list: 'items' } }
  });
  const setAddCount = createNodeFromBlueprint('variableSet', {
    position: { x: 912, y: 360 },
    rootData: { scope: 'Global', variableId: 'itemCount', items: [{ variableId: 'itemCount', value: 0, dataType: 'number' }] }
  });
  const hudAfterAdd = createNodeFromBlueprint('setText', {
    position: { x: 1200, y: 360 },
    addInputs: ['value'],
    values: { targetEntity: 'hudState', value: 'Items ({global(itemCount)}): {global(items)} | Coins: {global(coins)}' }
  });

  // Use (remove first) item
  const btnUse = createNodeFromBlueprint('uiButtonScaleEffect', {
    position: { x: 48, y: 696 },
    rootData: { execInMode: 'onTick' },
    values: { targetEntity: 'btnUse', useRaycast: true, scaleNormal: 1, scaleHover: 1.05, scalePressed: 0.95, lerpSpeed: 0.25 }
  });
  const useLen = createNodeFromBlueprint('listLength', {
    position: { x: 48, y: 960 },
    rootData: { valueModes: { list: 'variable' }, variableBindings: { list: 'items' } }
  });
  const cmpHasItem = createNodeFromBlueprint('logicCompare', {
    position: { x: 336, y: 960 },
    values: { a: 0, b: 0, compare: 'greater' }
  });
  const branchHasItem = createNodeFromBlueprint('logicBranch', { position: { x: 624, y: 696 } });
  const removeItem = createNodeFromBlueprint('listRemoveAt', {
    position: { x: 912, y: 696 },
    rootData: { valueModes: { list: 'variable' }, variableBindings: { list: 'items' } },
    values: { index: 0 }
  });
  const saveRemoved = createNodeFromBlueprint('variableSet', {
    position: { x: 1200, y: 696 },
    rootData: { scope: 'Global', variableId: 'items', items: [{ variableId: 'items', value: [], dataType: 'list' }] }
  });
  const postUseLen = createNodeFromBlueprint('listLength', {
    position: { x: 1200, y: 840 },
    rootData: { valueModes: { list: 'variable' }, variableBindings: { list: 'items' } }
  });
  const setUseCount = createNodeFromBlueprint('variableSet', {
    position: { x: 1488, y: 696 },
    rootData: { scope: 'Global', variableId: 'itemCount', items: [{ variableId: 'itemCount', value: 0, dataType: 'number' }] }
  });
  const hudAfterUse = createNodeFromBlueprint('setText', {
    position: { x: 1776, y: 696 },
    addInputs: ['value'],
    values: { targetEntity: 'hudState', value: 'Items ({global(itemCount)}): {global(items)} | Coins: {global(coins)}' }
  });
  const notifyUse = createNodeFromBlueprint('uiNotification', {
    position: { x: 2064, y: 696 },
    values: { source: 'Inventory', message: 'Used 1 item' }
  });
  const notifyEmpty = createNodeFromBlueprint('uiNotification', {
    position: { x: 912, y: 912 },
    values: { source: 'Inventory', message: 'Inventory empty' }
  });

  // Add coins & save in persisted map
  const btnCoin = createNodeFromBlueprint('uiButtonScaleEffect', {
    position: { x: 48, y: 1152 },
    rootData: { execInMode: 'onTick' },
    values: { targetEntity: 'btnCoin', useRaycast: true, scaleNormal: 1, scaleHover: 1.05, scalePressed: 0.95, lerpSpeed: 0.25 }
  });
  const incCoins = createNodeFromBlueprint('variableSet', {
    position: { x: 336, y: 1152 },
    rootData: {
      scope: 'Global',
      variableId: 'coins',
      valueModes: { value: 'variable' },
      variableBindings: { value: 'coins' },
      variableModifiers: { value: { type: 'add', value: 10 } },
      items: [{ variableId: 'coins', value: 0, dataType: 'number' }]
    }
  });
  const mapSetCoins = createNodeFromBlueprint('mapSet', {
    position: { x: 624, y: 1152 },
    rootData: { valueModes: { map: 'variable', value: 'variable' }, variableBindings: { map: 'saveMeta', value: 'coins' } },
    values: { key: 'coins' }
  });
  const saveMetaVar = createNodeFromBlueprint('variableSet', {
    position: { x: 912, y: 1152 },
    rootData: { scope: 'Global', variableId: 'saveMeta', items: [{ variableId: 'saveMeta', value: {}, dataType: 'map' }] }
  });
  const hudAfterCoin = createNodeFromBlueprint('setText', {
    position: { x: 1200, y: 1152 },
    addInputs: ['value'],
    values: { targetEntity: 'hudState', value: 'Items ({global(itemCount)}): {global(items)} | Coins: {global(coins)}' }
  });

  // Reset persisted state
  const btnReset = createNodeFromBlueprint('uiButtonScaleEffect', {
    position: { x: 48, y: 1464 },
    rootData: { execInMode: 'onTick' },
    values: { targetEntity: 'btnReset', useRaycast: true, scaleNormal: 1, scaleHover: 1.05, scalePressed: 0.95, lerpSpeed: 0.25 }
  });
  const resetMap = createNodeFromBlueprint('mapRemove', {
    position: { x: 336, y: 1464 },
    rootData: { valueModes: { map: 'variable' }, variableBindings: { map: 'saveMeta' } },
    values: { key: 'coins' }
  });
  const resetVars = createNodeFromBlueprint('variableSet', {
    position: { x: 624, y: 1464 },
    rootData: {
      scope: 'Global',
      variableId: 'items',
      items: [
        { variableId: 'items', value: [], dataType: 'list' },
        { variableId: 'itemCount', value: 0, dataType: 'number' },
        { variableId: 'coins', value: 0, dataType: 'number' },
        { variableId: 'saveMeta', value: {}, dataType: 'map' }
      ]
    },
    values: { value: [], value1: 0, value2: 0, value3: {} }
  });
  const hudAfterReset = createNodeFromBlueprint('setText', {
    position: { x: 912, y: 1464 },
    addInputs: ['value'],
    values: { targetEntity: 'hudState', value: 'Items ({global(itemCount)}): {global(items)} | Coins: {global(coins)}' }
  });
  const notifyReset = createNodeFromBlueprint('uiNotification', {
    position: { x: 1200, y: 1464 },
    values: { source: 'Inventory', message: 'Save data reset' }
  });

  const invScript = createScriptTemplate({
    id: invScriptId,
    projectId,
    scriptId: 'inventorySaveScript',
    type: 'component',
    localVariables: [],
    nodes: [
      initLen, initCount, initHud,
      btnAdd, pushItem, saveAdded, addLen, setAddCount, hudAfterAdd,
      btnUse, useLen, cmpHasItem, branchHasItem, removeItem, saveRemoved, postUseLen, setUseCount, hudAfterUse, notifyUse, notifyEmpty,
      btnCoin, incCoins, mapSetCoins, saveMetaVar, hudAfterCoin,
      btnReset, resetMap, resetVars, hudAfterReset, notifyReset
    ],
    edges: [
      createEdge(initLen.id, 'length', initCount.id, 'value'),
      createEdge(initCount.id, 'execOut', initHud.id, 'execIn'),

      createEdge(btnAdd.id, 'onClick', pushItem.id, 'execIn'),
      createEdge(pushItem.id, 'execOut', saveAdded.id, 'execIn'),
      createEdge(pushItem.id, 'listOut', saveAdded.id, 'value'),
      createEdge(saveAdded.id, 'execOut', setAddCount.id, 'execIn'),
      createEdge(addLen.id, 'length', setAddCount.id, 'value'),
      createEdge(setAddCount.id, 'execOut', hudAfterAdd.id, 'execIn'),

      createEdge(btnUse.id, 'onClick', branchHasItem.id, 'execIn'),
      createEdge(useLen.id, 'length', cmpHasItem.id, 'a'),
      createEdge(cmpHasItem.id, 'result', branchHasItem.id, 'condition'),
      createEdge(branchHasItem.id, 'onTrue', removeItem.id, 'execIn'),
      createEdge(removeItem.id, 'execOut', saveRemoved.id, 'execIn'),
      createEdge(removeItem.id, 'listOut', saveRemoved.id, 'value'),
      createEdge(saveRemoved.id, 'execOut', setUseCount.id, 'execIn'),
      createEdge(postUseLen.id, 'length', setUseCount.id, 'value'),
      createEdge(setUseCount.id, 'execOut', hudAfterUse.id, 'execIn'),
      createEdge(hudAfterUse.id, 'execOut', notifyUse.id, 'execIn'),
      createEdge(branchHasItem.id, 'onFalse', notifyEmpty.id, 'execIn'),

      createEdge(btnCoin.id, 'onClick', incCoins.id, 'execIn'),
      createEdge(incCoins.id, 'execOut', mapSetCoins.id, 'execIn'),
      createEdge(mapSetCoins.id, 'execOut', saveMetaVar.id, 'execIn'),
      createEdge(mapSetCoins.id, 'mapOut', saveMetaVar.id, 'value'),
      createEdge(saveMetaVar.id, 'execOut', hudAfterCoin.id, 'execIn'),

      createEdge(btnReset.id, 'onClick', resetMap.id, 'execIn'),
      createEdge(resetMap.id, 'execOut', resetVars.id, 'execIn'),
      createEdge(resetVars.id, 'execOut', hudAfterReset.id, 'execIn'),
      createEdge(hudAfterReset.id, 'execOut', notifyReset.id, 'execIn')
    ],
    groups: [
      createVisualGroup({ title: 'Load Saved State', nodeIds: [initLen.id, initCount.id, initHud.id], collapsed: true }),
      createVisualGroup({ title: 'Add Item (listPush)', nodeIds: [btnAdd.id, pushItem.id, saveAdded.id, addLen.id, setAddCount.id, hudAfterAdd.id], collapsed: true }),
      createVisualGroup({ title: 'Use Item (listRemoveAt)', nodeIds: [btnUse.id, useLen.id, cmpHasItem.id, branchHasItem.id, removeItem.id, saveRemoved.id, postUseLen.id, setUseCount.id, hudAfterUse.id, notifyUse.id, notifyEmpty.id], collapsed: true }),
      createVisualGroup({ title: 'Coins Map (persist)', nodeIds: [btnCoin.id, incCoins.id, mapSetCoins.id, saveMetaVar.id, hudAfterCoin.id], collapsed: true }),
      createVisualGroup({ title: 'Reset Save (mapRemove)', nodeIds: [btnReset.id, resetMap.id, resetVars.id, hudAfterReset.id, notifyReset.id], collapsed: true })
    ]
  });

  const makeBtn = (id, sId, parentId, x, y, color, label) => [
    createShapeEntity({ id, scriptId: sId, type: 'ui', layerId: 'layer_ui_widgets', parentId, x, y, width: 176, height: 48, zIndex: 1, color }),
    createTextEntity({ id: `${id}Label`, scriptId: `${sId}Label`, type: 'ui', layerId: 'layer_ui_widgets', parentId: id, x: 0, y: 0, width: 160, height: 32, zIndex: 2, value: label, fontSize: 18, color: GREYBOX_COLORS.textOnAccent, align: 'center', alignLine: 'middle' })
  ];

  const entities = [
    createBackgroundEntity({ type: 'ui', layerId: 'layer_ui_bg' }),
    createShapeEntity({ id: 'entPanel', scriptId: 'panelBg', type: 'ui', layerId: 'layer_ui_widgets', x: 0, y: 0, width: 880, height: 420, zIndex: 0, color: GREYBOX_COLORS.uiPanel, outlineWidth: 2, outlineColor: GREYBOX_COLORS.uiOutline }),
    createTextEntity({ id: 'entTitle', scriptId: 'titleText', type: 'ui', layerId: 'layer_ui_widgets', parentId: 'entPanel', x: 0, y: -140, width: 760, height: 40, value: 'Inventory & Persisted Save State', fontSize: 26, color: GREYBOX_COLORS.text, align: 'center' }),
    createTextEntity({ id: 'entHudState', scriptId: 'hudState', type: 'ui', layerId: 'layer_ui_widgets', parentId: 'entPanel', x: 0, y: -64, width: 800, height: 48, value: 'Items (1): Potion | Coins: 50', fontSize: 20, color: GREYBOX_COLORS.solid, align: 'center', maxLine: 2 }),
    ...makeBtn('entBtnAdd', 'btnAdd', 'entPanel', -296, 60, GREYBOX_COLORS.player, 'Add Potion'),
    ...makeBtn('entBtnUse', 'btnUse', 'entPanel', -100, 60, GREYBOX_COLORS.collectible, 'Use Item'),
    ...makeBtn('entBtnCoin', 'btnCoin', 'entPanel', 96, 60, GREYBOX_COLORS.goal, 'Coins +10'),
    ...makeBtn('entBtnReset', 'btnReset', 'entPanel', 292, 60, GREYBOX_COLORS.hazard, 'Reset Save'),
    createTextEntity({ id: 'entHint', scriptId: 'hintText', type: 'ui', layerId: 'layer_ui_widgets', parentId: 'entPanel', x: 0, y: 140, width: 760, height: 28, value: 'State persists across preview reloads via persist: true global variables.', fontSize: 16, color: GREYBOX_COLORS.solid, align: 'center' }),
    createShapeEntity({ id: 'entInvController', scriptId: 'invController', type: 'world', layerId: 'layer_world_controller', x: 0, y: 0, width: 16, height: 16, opacity: 0, fillOpacity: 0, visible: true, components: { ScriptController: { data: [{ assetId: invScriptId, active: true }] } } })
  ];

  const mainScene = createSceneTemplate(
    {
      id: sceneId,
      scriptId: 'mainScene',
      settings: { backgroundColor: GREYBOX_COLORS.background },
      layersWorld: [{ id: 'layer_world_controller', scriptId: 'controllerLayer', zIndex: 0, visible: true, locked: false }],
      layersUI: [
        { id: 'layer_ui_bg', scriptId: 'uiBgLayer', zIndex: -10, visible: true, locked: false },
        { id: 'layer_ui_widgets', scriptId: 'uiWidgetsLayer', zIndex: 0, visible: true, locked: false }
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
      { id: 'items', name: 'items', type: 'list', defaultValue: ['Potion'], persist: true },
      { id: 'itemCount', name: 'itemCount', type: 'number', defaultValue: 1 },
      { id: 'coins', name: 'coins', type: 'number', defaultValue: 50, persist: true },
      { id: 'saveMeta', name: 'saveMeta', type: 'map', defaultValue: { coins: 50 }, persist: true }
    ],
    tags: ['Untagged', 'UI'],
    scenes: [mainScene],
    prefabs: [],
    scripts: [invScript],
    folders: []
  });
}
