import {
  GREYBOX_COLORS,
  createShapeEntity,
  createTextEntity,
  createSceneTemplate,
  createNodeFromBlueprint,
  createEdge,
  createVisualGroup,
  createScriptTemplate,
  createProjectPayload
} from './templateHelpers.js';

export function buildVisualNovelTemplate({ projectId, projectName, description = '' }) {
  const ts = Date.now();
  const sceneId = 'scene_main_' + ts;
  const scriptId = 'script_vnStory_' + ts;

  const storyLinesDefault = [
    'Welcome to the Visual Novel starter template.',
    'Click anywhere to reveal the next line of dialogue.',
    'Choose a branch below to change the active character.'
  ];
  const speakersDefault = ['Guide', 'Guide', 'Partner'];

  const loadLine = createNodeFromBlueprint('storageGet', {
    position: { x: 48, y: 144 },
    values: { key: 'vn_line_index', type: 'number', defaultValue: 0 }
  });
  const setLineInit = createNodeFromBlueprint('variableSet', {
    position: { x: 48, y: 48 },
    rootData: {
      execInMode: 'onSceneStart',
      scope: 'Local',
      variableId: 'lineIndex',
      items: [{ variableId: 'lineIndex', value: 0, dataType: 'number' }]
    }
  });
  const fadeIn = createNodeFromBlueprint('actionFadeScreen', {
    position: { x: 336, y: 48 },
    values: { mode: 'fade_in', duration: 0.35, color: GREYBOX_COLORS.background }
  });
  const getLinesInit = createNodeFromBlueprint('variableGet', {
    position: { x: 336, y: 144 },
    rootData: {
      scope: 'Local',
      variableId: 'storyLines',
      items: [{ variableId: 'storyLines', value: storyLinesDefault, dataType: 'list' }]
    }
  });
  const pickLineInit = createNodeFromBlueprint('listGet', { position: { x: 624, y: 144 }, values: { index: 0 } });
  const typewriterInit = createNodeFromBlueprint('logicTypewriter', {
    position: { x: 912, y: 48 },
    values: { targetEntity: 'dialogText', text: '', speed: 45 }
  });

  const onTap = createNodeFromBlueprint('eventPointerTap', { position: { x: 48, y: 312 } });
  const getIndexAdv = createNodeFromBlueprint('variableGet', {
    position: { x: 48, y: 408 },
    rootData: {
      scope: 'Local',
      variableId: 'lineIndex',
      items: [{ variableId: 'lineIndex', value: 0, dataType: 'number' }]
    }
  });
  const incIndex = createNodeFromBlueprint('mathAdd', { position: { x: 336, y: 408 }, values: { v0: 0, v1: 1 } });
  const wrapIndex = createNodeFromBlueprint('mathMod', { position: { x: 624, y: 408 }, values: { a: 0, b: 3 } });
  const setIndexAdv = createNodeFromBlueprint('variableSet', {
    position: { x: 336, y: 312 },
    rootData: {
      scope: 'Local',
      variableId: 'lineIndex',
      items: [{ variableId: 'lineIndex', value: 0, dataType: 'number' }]
    }
  });
  const getSpeakers = createNodeFromBlueprint('variableGet', {
    position: { x: 624, y: 504 },
    rootData: {
      scope: 'Local',
      variableId: 'speakers',
      items: [{ variableId: 'speakers', value: speakersDefault, dataType: 'list' }]
    }
  });
  const pickSpeaker = createNodeFromBlueprint('listGet', { position: { x: 912, y: 504 }, values: { index: 0 } });
  const setSpeakerText = createNodeFromBlueprint('setText', {
    position: { x: 912, y: 312 },
    addInputs: ['value'],
    values: { targetEntity: 'speakerText' }
  });
  const getLinesAdv = createNodeFromBlueprint('variableGet', {
    position: { x: 912, y: 408 },
    rootData: {
      scope: 'Local',
      variableId: 'storyLines',
      items: [{ variableId: 'storyLines', value: storyLinesDefault, dataType: 'list' }]
    }
  });
  const pickLineAdv = createNodeFromBlueprint('listGet', { position: { x: 1200, y: 408 }, values: { index: 0 } });
  const typewriterAdv = createNodeFromBlueprint('logicTypewriter', {
    position: { x: 1200, y: 312 },
    values: { targetEntity: 'dialogText', text: '', speed: 45 }
  });

  const choiceA = createNodeFromBlueprint('mouseEntityInteract', {
    position: { x: 48, y: 648 },
    rootData: { execInMode: 'onTick' },
    values: { targetEntity: 'choiceABtn', useRaycast: true, useColliderBounds: false }
  });
  const focusLeft = createNodeFromBlueprint('tweenFadeTo', {
    position: { x: 336, y: 648 },
    values: { targetEntity: 'charLeft', opacity: 1, duration: 0.2 }
  });
  const dimRight = createNodeFromBlueprint('tweenFadeTo', {
    position: { x: 624, y: 648 },
    values: { targetEntity: 'charRight', opacity: 0.35, duration: 0.2 }
  });
  const setTextA = createNodeFromBlueprint('setText', {
    position: { x: 912, y: 648 },
    addInputs: ['value'],
    values: { targetEntity: 'dialogText', value: 'You chose Path A: Exploring the ruins ahead.' }
  });

  const choiceB = createNodeFromBlueprint('mouseEntityInteract', {
    position: { x: 48, y: 768 },
    rootData: { execInMode: 'onTick' },
    values: { targetEntity: 'choiceBBtn', useRaycast: true, useColliderBounds: false }
  });
  const focusRight = createNodeFromBlueprint('tweenFadeTo', {
    position: { x: 336, y: 768 },
    values: { targetEntity: 'charRight', opacity: 1, duration: 0.2 }
  });
  const dimLeft = createNodeFromBlueprint('tweenFadeTo', {
    position: { x: 624, y: 768 },
    values: { targetEntity: 'charLeft', opacity: 0.35, duration: 0.2 }
  });
  const setTextB = createNodeFromBlueprint('setText', {
    position: { x: 912, y: 768 },
    addInputs: ['value'],
    values: { targetEntity: 'dialogText', value: 'You chose Path B: Taking a short rest.' }
  });

  const saveBtn = createNodeFromBlueprint('mouseEntityInteract', {
    position: { x: 48, y: 936 },
    rootData: { execInMode: 'onTick' },
    values: { targetEntity: 'btnSave', useRaycast: true, useColliderBounds: false }
  });
  const getSaveIdx = createNodeFromBlueprint('variableGet', {
    position: { x: 48, y: 1032 },
    rootData: {
      scope: 'Local',
      variableId: 'lineIndex',
      items: [{ variableId: 'lineIndex', value: 0, dataType: 'number' }]
    }
  });
  const saveStorage = createNodeFromBlueprint('storageSet', {
    position: { x: 336, y: 936 },
    values: { key: 'vn_line_index', value: 0 }
  });
  const notifySaved = createNodeFromBlueprint('uiNotification', {
    position: { x: 624, y: 936 },
    values: { source: 'Visual Novel', message: 'Progress saved' }
  });

  const script = createScriptTemplate({
    id: scriptId,
    projectId,
    scriptId: 'vnStoryScript',
    type: 'component',
    localVariables: [
      { id: 'lineIndex', name: 'lineIndex', type: 'number', isExposed: false, defaultValue: 0 },
      { id: 'storyLines', name: 'storyLines', type: 'list', isExposed: false, defaultValue: storyLinesDefault },
      { id: 'speakers', name: 'speakers', type: 'list', isExposed: false, defaultValue: speakersDefault }
    ],
    nodes: [
      loadLine, setLineInit, fadeIn, getLinesInit, pickLineInit, typewriterInit,
      onTap, getIndexAdv, incIndex, wrapIndex, setIndexAdv, getSpeakers, pickSpeaker,
      setSpeakerText, getLinesAdv, pickLineAdv, typewriterAdv,
      choiceA, focusLeft, dimRight, setTextA,
      choiceB, focusRight, dimLeft, setTextB,
      saveBtn, getSaveIdx, saveStorage, notifySaved
    ],
    edges: [
      createEdge(loadLine.id, 'value', setLineInit.id, 'value'),
      createEdge(setLineInit.id, 'execOut', fadeIn.id, 'execIn'),
      createEdge(getLinesInit.id, 'value', pickLineInit.id, 'list'),
      createEdge(setLineInit.id, 'valueOut', pickLineInit.id, 'index'),
      createEdge(fadeIn.id, 'execOut', typewriterInit.id, 'execIn'),
      createEdge(pickLineInit.id, 'item', typewriterInit.id, 'text'),

      createEdge(getIndexAdv.id, 'value', incIndex.id, 'v0'),
      createEdge(incIndex.id, 'result', wrapIndex.id, 'a'),
      createEdge(wrapIndex.id, 'result', setIndexAdv.id, 'value'),
      createEdge(onTap.id, 'onClick', setIndexAdv.id, 'execIn'),
      createEdge(getSpeakers.id, 'value', pickSpeaker.id, 'list'),
      createEdge(setIndexAdv.id, 'valueOut', pickSpeaker.id, 'index'),
      createEdge(setIndexAdv.id, 'execOut', setSpeakerText.id, 'execIn'),
      createEdge(pickSpeaker.id, 'item', setSpeakerText.id, 'value'),
      createEdge(getLinesAdv.id, 'value', pickLineAdv.id, 'list'),
      createEdge(setIndexAdv.id, 'valueOut', pickLineAdv.id, 'index'),
      createEdge(setSpeakerText.id, 'execOut', typewriterAdv.id, 'execIn'),
      createEdge(pickLineAdv.id, 'item', typewriterAdv.id, 'text'),

      createEdge(choiceA.id, 'onDown', focusLeft.id, 'execIn'),
      createEdge(focusLeft.id, 'execOut', dimRight.id, 'execIn'),
      createEdge(dimRight.id, 'execOut', setTextA.id, 'execIn'),
      createEdge(choiceB.id, 'onDown', focusRight.id, 'execIn'),
      createEdge(focusRight.id, 'execOut', dimLeft.id, 'execIn'),
      createEdge(dimLeft.id, 'execOut', setTextB.id, 'execIn'),

      createEdge(saveBtn.id, 'onDown', saveStorage.id, 'execIn'),
      createEdge(getSaveIdx.id, 'value', saveStorage.id, 'value'),
      createEdge(saveStorage.id, 'execOut', notifySaved.id, 'execIn')
    ],
    groups: [
      createVisualGroup({ title: 'Init & Load Progress', nodeIds: [loadLine.id, setLineInit.id, fadeIn.id, getLinesInit.id, pickLineInit.id, typewriterInit.id], collapsed: false }),
      createVisualGroup({
        title: 'Click to Advance Dialog',
        nodeIds: [
          onTap.id, getIndexAdv.id, incIndex.id, wrapIndex.id, setIndexAdv.id,
          getSpeakers.id, pickSpeaker.id, setSpeakerText.id, getLinesAdv.id, pickLineAdv.id, typewriterAdv.id
        ],
        collapsed: false
      }),
      createVisualGroup({ title: 'Branching Choices', nodeIds: [choiceA.id, focusLeft.id, dimRight.id, setTextA.id, choiceB.id, focusRight.id, dimLeft.id, setTextB.id], collapsed: false }),
      createVisualGroup({ title: 'Save Progress', nodeIds: [saveBtn.id, getSaveIdx.id, saveStorage.id, notifySaved.id], collapsed: false })
    ]
  });

  const entities = [
    createShapeEntity({
      id: 'entBgPanel',
      scriptId: 'bgPanel',
      type: 'ui',
      x: 0,
      y: 0,
      width: 1920,
      height: 1080,
      zIndex: -10,
      color: GREYBOX_COLORS.background
    }),
    createShapeEntity({
      id: 'entCharLeft',
      scriptId: 'charLeft',
      type: 'ui',
      x: -440,
      y: 20,
      width: 180,
      height: 360,
      zIndex: 1,
      color: GREYBOX_COLORS.player
    }),
    createShapeEntity({
      id: 'entCharRight',
      scriptId: 'charRight',
      type: 'ui',
      x: 440,
      y: 20,
      width: 180,
      height: 360,
      zIndex: 1,
      color: GREYBOX_COLORS.collectible,
      opacity: 0.35
    }),
    createShapeEntity({
      id: 'entDialogBox',
      scriptId: 'dialogBox',
      type: 'ui',
      x: 0,
      y: 320,
      width: 1520,
      height: 240,
      zIndex: 2,
      color: GREYBOX_COLORS.uiPanel,
      outlineWidth: 2,
      outlineColor: GREYBOX_COLORS.uiOutline
    }),
    createTextEntity({
      id: 'entSpeakerText',
      scriptId: 'speakerText',
      type: 'ui',
      parentId: 'entDialogBox',
      x: -620,
      y: -80,
      width: 240,
      height: 36,
      zIndex: 3,
      value: 'Guide',
      fontSize: 22,
      color: GREYBOX_COLORS.player,
      align: 'left'
    }),
    createTextEntity({
      id: 'entDialogText',
      scriptId: 'dialogText',
      type: 'ui',
      parentId: 'entDialogBox',
      x: 0,
      y: 0,
      width: 1420,
      height: 120,
      zIndex: 3,
      value: 'Click anywhere to continue.',
      fontSize: 22,
      color: GREYBOX_COLORS.text,
      maxLine: 3,
      align: 'left'
    }),
    createShapeEntity({
      id: 'entChoiceABtn',
      scriptId: 'choiceABtn',
      type: 'ui',
      x: 0,
      y: -100,
      width: 360,
      height: 52,
      zIndex: 3,
      color: GREYBOX_COLORS.uiPanel,
      outlineWidth: 1,
      outlineColor: GREYBOX_COLORS.uiOutline
    }),
    createTextEntity({
      id: 'entChoiceALabel',
      scriptId: 'choiceALabel',
      type: 'ui',
      parentId: 'entChoiceABtn',
      x: 0,
      y: 0,
      width: 340,
      height: 32,
      zIndex: 4,
      value: 'Path A: Explore',
      fontSize: 18,
      color: GREYBOX_COLORS.text,
      align: 'center',
      alignLine: 'middle'
    }),
    createShapeEntity({
      id: 'entChoiceBBtn',
      scriptId: 'choiceBBtn',
      type: 'ui',
      x: 0,
      y: -28,
      width: 360,
      height: 52,
      zIndex: 3,
      color: GREYBOX_COLORS.uiPanel,
      outlineWidth: 1,
      outlineColor: GREYBOX_COLORS.uiOutline
    }),
    createTextEntity({
      id: 'entChoiceBLabel',
      scriptId: 'choiceBLabel',
      type: 'ui',
      parentId: 'entChoiceBBtn',
      x: 0,
      y: 0,
      width: 340,
      height: 32,
      zIndex: 4,
      value: 'Path B: Rest',
      fontSize: 18,
      color: GREYBOX_COLORS.text,
      align: 'center',
      alignLine: 'middle'
    }),
    createShapeEntity({
      id: 'entBtnSave',
      scriptId: 'btnSave',
      type: 'ui',
      x: 780,
      y: -476,
      width: 140,
      height: 44,
      zIndex: 3,
      color: GREYBOX_COLORS.player
    }),
    createTextEntity({
      id: 'entBtnSaveLabel',
      scriptId: 'btnSaveLabel',
      type: 'ui',
      parentId: 'entBtnSave',
      x: 0,
      y: 0,
      width: 120,
      height: 32,
      zIndex: 4,
      value: 'Save',
      fontSize: 18,
      color: GREYBOX_COLORS.textOnAccent,
      align: 'center',
      alignLine: 'middle'
    }),
    createShapeEntity({
      id: 'entVnController',
      scriptId: 'vnController',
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
    tags: ['Untagged', 'UI'],
    scenes: [mainScene],
    prefabs: [],
    scripts: [script],
    folders: []
  });
}
