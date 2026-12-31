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

const STORY_MAP = {
  d_01: {
    speaker: 'Guide',
    text: 'Welcome to the ruins. Click the box or press Space to continue.',
    next: 'd_02',
    activeSide: 'left',
    bg: '#f1f5f9',
    kind: 'dialog',
    choiceALabel: '',
    choiceATarget: '',
    choiceBLabel: '',
    choiceBTarget: ''
  },
  d_02: {
    speaker: 'Partner',
    text: 'Two stone passages open ahead. Use Back to rewind or Save for Slot 1.',
    next: 'd_03',
    activeSide: 'right',
    bg: '#e2e8f0',
    kind: 'dialog',
    choiceALabel: '',
    choiceATarget: '',
    choiceBLabel: '',
    choiceBTarget: ''
  },
  d_03: {
    speaker: 'Guide',
    text: 'Which passage should we enter first?',
    next: '',
    activeSide: 'left',
    bg: '#e2e8f0',
    kind: 'choice',
    choiceALabel: 'Left: Archive Hall',
    choiceATarget: 'd_04',
    choiceBLabel: 'Right: Courtyard',
    choiceBTarget: 'd_05'
  },
  d_04: {
    speaker: 'Guide',
    text: 'Dusty tablets line the Archive Hall with faint blue markings.',
    next: 'd_06',
    activeSide: 'left',
    bg: '#dbeafe',
    kind: 'dialog',
    choiceALabel: '',
    choiceATarget: '',
    choiceBLabel: '',
    choiceBTarget: ''
  },
  d_05: {
    speaker: 'Partner',
    text: 'Lanterns still flicker across the quiet Courtyard wall.',
    next: 'd_06',
    activeSide: 'right',
    bg: '#fef3c7',
    kind: 'dialog',
    choiceALabel: '',
    choiceATarget: '',
    choiceBLabel: '',
    choiceBTarget: ''
  },
  d_06: {
    speaker: 'Guide',
    text: 'Both routes converge at the central bridge.',
    next: 'd_07',
    activeSide: 'left',
    bg: '#e2e8f0',
    kind: 'dialog',
    choiceALabel: '',
    choiceATarget: '',
    choiceBLabel: '',
    choiceBTarget: ''
  },
  d_07: {
    speaker: 'Partner',
    text: 'A brass dial sits beside the gate, ready to turn.',
    next: 'd_08',
    activeSide: 'right',
    bg: '#e2e8f0',
    kind: 'dialog',
    choiceALabel: '',
    choiceATarget: '',
    choiceBLabel: '',
    choiceBTarget: ''
  },
  d_08: {
    speaker: 'Partner',
    text: 'How should we open the gate?',
    next: '',
    activeSide: 'right',
    bg: '#e2e8f0',
    kind: 'choice',
    choiceALabel: 'Turn the Dial',
    choiceATarget: 'd_09',
    choiceBLabel: 'Wait for Dawn',
    choiceBTarget: 'd_10'
  },
  d_09: {
    speaker: 'Guide',
    text: 'The dial clicks open and reveals the inner chamber. Use Title to replay.',
    next: '',
    activeSide: 'left',
    bg: '#dbeafe',
    kind: 'dialog',
    choiceALabel: '',
    choiceATarget: '',
    choiceBLabel: '',
    choiceBTarget: ''
  },
  d_10: {
    speaker: 'Partner',
    text: 'Morning light breaks through the gate on its own. Use Title to replay.',
    next: '',
    activeSide: 'right',
    bg: '#fef3c7',
    kind: 'dialog',
    choiceALabel: '',
    choiceATarget: '',
    choiceBLabel: '',
    choiceBTarget: ''
  }
};

export function buildVisualNovelTemplate({ projectId, projectName, description = '' }) {
  const ts = Date.now();
  const sceneId = 'scene_main_' + ts;
  const directorScriptId = 'script_vnDirector_' + ts;
  const toolsScriptId = 'script_vnTools_' + ts;
  const controlsScriptId = 'script_vnControls_' + ts;

  const makeBtnClick = (id, targetEntity, signalName, x, y) => {
    const click = createNodeFromBlueprint('mouseEntityInteract', {
      position: { x, y },
      rootData: { execInMode: 'onTick' },
      values: { targetEntity, useRaycast: true, useColliderBounds: false }
    });
    const emit = createNodeFromBlueprint('actionEmitSignal', {
      position: { x: x + 288, y },
      values: { signalName, value: true }
    });
    return { click, emit };
  };

  // --- Controls Script (maps UI clicks & Space key to VN signals) ---
  const cAdvanceArea = makeBtnClick('adv', 'advanceArea', 'advanceDialog', 48, 48);
  const cSpace = createNodeFromBlueprint('eventOnKey', {
    position: { x: 48, y: 312 }
  });
  const cSpaceEmit = createNodeFromBlueprint('actionEmitSignal', {
    position: { x: 336, y: 312 },
    values: { signalName: 'advanceDialog', value: true }
  });
  const cChoiceA = makeBtnClick('ca', 'choiceABtn', 'pickChoiceA', 48, 456);
  const cChoiceB = makeBtnClick('cb', 'choiceBBtn', 'pickChoiceB', 48, 720);

  const cStart = makeBtnClick('st', 'btnStart', 'startNewGame', 48, 984);
  const cTitleLoad = makeBtnClick('tl', 'btnTitleLoad', 'loadSlot1', 48, 1248);
  const cBack = makeBtnClick('bk', 'btnBack', 'rollbackDialog', 48, 1512);
  const cAuto = makeBtnClick('au', 'btnAuto', 'toggleAuto', 48, 1776);
  const cSave = makeBtnClick('sv', 'btnSave', 'saveSlot1', 48, 2040);
  const cLoad = makeBtnClick('ld', 'btnLoad', 'loadSlot1', 48, 2304);
  const cMenu = makeBtnClick('mn', 'btnMenu', 'backToTitle', 48, 2568);

  const controlsScript = createScriptTemplate({
    id: controlsScriptId,
    projectId,
    scriptId: 'vnControlsScript',
    type: 'component',
    localVariables: [],
    nodes: [
      cAdvanceArea.click, cAdvanceArea.emit, cSpace, cSpaceEmit,
      cChoiceA.click, cChoiceA.emit, cChoiceB.click, cChoiceB.emit,
      cStart.click, cStart.emit, cTitleLoad.click, cTitleLoad.emit,
      cBack.click, cBack.emit, cAuto.click, cAuto.emit,
      cSave.click, cSave.emit, cLoad.click, cLoad.emit,
      cMenu.click, cMenu.emit
    ],
    edges: [
      createEdge(cAdvanceArea.click.id, 'onDown', cAdvanceArea.emit.id, 'execIn'),
      createEdge(cSpace.id, 'onKey1', cSpaceEmit.id, 'execIn'),
      createEdge(cChoiceA.click.id, 'onDown', cChoiceA.emit.id, 'execIn'),
      createEdge(cChoiceB.click.id, 'onDown', cChoiceB.emit.id, 'execIn'),
      createEdge(cStart.click.id, 'onDown', cStart.emit.id, 'execIn'),
      createEdge(cTitleLoad.click.id, 'onDown', cTitleLoad.emit.id, 'execIn'),
      createEdge(cBack.click.id, 'onDown', cBack.emit.id, 'execIn'),
      createEdge(cAuto.click.id, 'onDown', cAuto.emit.id, 'execIn'),
      createEdge(cSave.click.id, 'onDown', cSave.emit.id, 'execIn'),
      createEdge(cLoad.click.id, 'onDown', cLoad.emit.id, 'execIn'),
      createEdge(cMenu.click.id, 'onDown', cMenu.emit.id, 'execIn')
    ],
    groups: [
      createVisualGroup({
        title: 'Dialog & Choice Inputs',
        nodeIds: [cAdvanceArea.click.id, cAdvanceArea.emit.id, cSpace.id, cSpaceEmit.id, cChoiceA.click.id, cChoiceA.emit.id, cChoiceB.click.id, cChoiceB.emit.id],
        collapsed: true
      }),
      createVisualGroup({
        title: 'Menu & Tool Inputs',
        nodeIds: [
          cStart.click.id, cStart.emit.id, cTitleLoad.click.id, cTitleLoad.emit.id,
          cBack.click.id, cBack.emit.id, cAuto.click.id, cAuto.emit.id,
          cSave.click.id, cSave.emit.id, cLoad.click.id, cLoad.emit.id,
          cMenu.click.id, cMenu.emit.id
        ],
        collapsed: true
      })
    ]
  });

  // --- Director Script (story graph, start, advance, choice, rollback, auto) ---
  // Group 1: Start New Game
  const onStart = createNodeFromBlueprint('eventOnSignal', { position: { x: 48, y: 48 }, values: { signalName: 'startNewGame' } });
  const resetStartVars = createNodeFromBlueprint('variableSet', {
    position: { x: 336, y: 48 },
    rootData: {
      scope: 'Global',
      variableId: 'currentId',
      items: [
        { variableId: 'currentId', value: 'd_01', dataType: 'string' },
        { variableId: 'gameState', value: 'playing', dataType: 'string' },
        { variableId: 'isAuto', value: false, dataType: 'boolean' },
        { variableId: 'history', value: [], dataType: 'list' }
      ]
    },
    values: { value: 'd_01', value1: 'playing', value2: false, value3: [] }
  });
  const startHideTitle = createNodeFromBlueprint('setLayer', { position: { x: 624, y: 48 }, addInputs: ['visible', 'active'], values: { targetLayer: 'titleLayer', visible: false, active: false } });
  const startHideChoice = createNodeFromBlueprint('setLayer', { position: { x: 912, y: 48 }, addInputs: ['visible', 'active'], values: { targetLayer: 'choiceLayer', visible: false, active: false } });
  const startShowDialog = createNodeFromBlueprint('setLayer', { position: { x: 1200, y: 48 }, addInputs: ['visible', 'active'], values: { targetLayer: 'dialogLayer', visible: true, active: true } });
  const startEmitEnter = createNodeFromBlueprint('actionEmitSignal', { position: { x: 1488, y: 48 }, values: { signalName: 'enterNode', value: true } });

  // Group 2: Enter Dialog Node (reads STORY_MAP by currentId)
  const onEnterNode = createNodeFromBlueprint('eventOnSignal', { position: { x: 48, y: 288 }, values: { signalName: 'enterNode' } });
  const mapGetStory = createNodeFromBlueprint('mapGet', {
    position: { x: 48, y: 432 },
    rootData: { valueModes: { map: 'variable', key: 'variable' }, variableBindings: { map: 'dialogData', key: 'currentId' } },
    values: { key: 'd_01' }
  });
  const setCurNodeMap = createNodeFromBlueprint('variableSet', {
    position: { x: 336, y: 288 },
    rootData: { scope: 'Local', variableId: 'curNode', items: [{ variableId: 'curNode', value: {}, dataType: 'map' }] }
  });
  const makePathRead = (pathKey, y) =>
    createNodeFromBlueprint('getFromPath', {
      position: { x: 336, y },
      rootData: { valueModes: { collection: 'variable' }, variableBindings: { collection: 'curNode' } },
      values: { path: pathKey }
    });
  const pSpeaker = makePathRead('speaker', 432);
  const pText = makePathRead('text', 552);
  const pNext = makePathRead('next', 672);
  const pSide = makePathRead('activeSide', 792);
  const pBg = makePathRead('bg', 912);
  const pKind = makePathRead('kind', 1032);
  const pChALbl = makePathRead('choiceALabel', 1152);
  const pChATgt = makePathRead('choiceATarget', 1272);
  const pChBLbl = makePathRead('choiceBLabel', 1392);
  const pChBTgt = makePathRead('choiceBTarget', 1512);

  const saveNodeFields1 = createNodeFromBlueprint('variableSet', {
    position: { x: 624, y: 288 },
    rootData: {
      scope: 'Global',
      variableId: 'speaker',
      items: [
        { variableId: 'speaker', value: '', dataType: 'any' },
        { variableId: 'dialogLine', value: '', dataType: 'any' },
        { variableId: 'nextId', value: '', dataType: 'any' },
        { variableId: 'activeSide', value: 'left', dataType: 'any' },
        { variableId: 'stageColor', value: '#f1f5f9', dataType: 'any' }
      ]
    }
  });
  const saveNodeFields2 = createNodeFromBlueprint('variableSet', {
    position: { x: 912, y: 288 },
    rootData: {
      scope: 'Global',
      variableId: 'nodeKind',
      items: [
        { variableId: 'nodeKind', value: 'dialog', dataType: 'any' },
        { variableId: 'choiceALabel', value: '', dataType: 'any' },
        { variableId: 'choiceATarget', value: '', dataType: 'any' },
        { variableId: 'choiceBLabel', value: '', dataType: 'any' },
        { variableId: 'choiceBTarget', value: '', dataType: 'any' }
      ]
    }
  });
  const setBgTint = createNodeFromBlueprint('setShape', {
    position: { x: 1200, y: 288 },
    addInputs: ['color'],
    rootData: { valueModes: { color: 'variable' }, variableBindings: { color: 'stageColor' } },
    values: { targetEntity: 'bgStage', color: '#f1f5f9' }
  });
  const setSpeakerUi = createNodeFromBlueprint('setText', {
    position: { x: 1488, y: 288 },
    addInputs: ['value'],
    rootData: { valueModes: { value: 'variable' }, variableBindings: { value: 'speaker' } },
    values: { targetEntity: 'speakerText', value: '' }
  });
  const typeDialog = createNodeFromBlueprint('logicTypewriter', {
    position: { x: 1776, y: 288 },
    rootData: { valueModes: { text: 'variable' }, variableBindings: { text: 'dialogLine' } },
    values: { targetEntity: 'dialogText', text: '', speed: 45 }
  });
  const cmpLeft = createNodeFromBlueprint('logicCompare', {
    position: { x: 1776, y: 504 },
    rootData: { valueModes: { a: 'variable' }, variableBindings: { a: 'activeSide' } },
    values: { a: '', b: 'left', compare: 'equal' }
  });
  const branchSide = createNodeFromBlueprint('logicBranch', { position: { x: 2064, y: 288 } });
  const focusL = createNodeFromBlueprint('tweenFadeTo', { position: { x: 2352, y: 288 }, values: { targetEntity: 'charLeft', opacity: 1, duration: 0.2 } });
  const dimR = createNodeFromBlueprint('tweenFadeTo', { position: { x: 2640, y: 288 }, values: { targetEntity: 'charRight', opacity: 0.35, duration: 0.2 } });
  const focusR = createNodeFromBlueprint('tweenFadeTo', { position: { x: 2352, y: 456 }, values: { targetEntity: 'charRight', opacity: 1, duration: 0.2 } });
  const dimL = createNodeFromBlueprint('tweenFadeTo', { position: { x: 2640, y: 456 }, values: { targetEntity: 'charLeft', opacity: 0.35, duration: 0.2 } });
  const emitCheckKind = createNodeFromBlueprint('actionEmitSignal', { position: { x: 2928, y: 288 }, values: { signalName: 'applyNodeKind', value: true } });

  // Group 3: Apply Node Kind (choice overlay)
  const onApplyKind = createNodeFromBlueprint('eventOnSignal', { position: { x: 48, y: 1800 }, values: { signalName: 'applyNodeKind' } });
  const cmpChoice = createNodeFromBlueprint('logicCompare', {
    position: { x: 48, y: 1944 },
    rootData: { valueModes: { a: 'variable' }, variableBindings: { a: 'nodeKind' } },
    values: { a: '', b: 'choice', compare: 'equal' }
  });
  const branchChoice = createNodeFromBlueprint('logicBranch', { position: { x: 336, y: 1800 } });
  const setChoiceState = createNodeFromBlueprint('variableSet', {
    position: { x: 624, y: 1800 },
    rootData: { scope: 'Global', variableId: 'gameState', items: [{ variableId: 'gameState', value: 'choice', dataType: 'string' }] },
    values: { value: 'choice' }
  });
  const setChoiceAText = createNodeFromBlueprint('setText', {
    position: { x: 912, y: 1800 },
    addInputs: ['value'],
    rootData: { valueModes: { value: 'variable' }, variableBindings: { value: 'choiceALabel' } },
    values: { targetEntity: 'choiceABtnLabel', value: '' }
  });
  const setChoiceBText = createNodeFromBlueprint('setText', {
    position: { x: 1200, y: 1800 },
    addInputs: ['value'],
    rootData: { valueModes: { value: 'variable' }, variableBindings: { value: 'choiceBLabel' } },
    values: { targetEntity: 'choiceBBtnLabel', value: '' }
  });
  const showChoiceLayer = createNodeFromBlueprint('setLayer', { position: { x: 1488, y: 1800 }, addInputs: ['visible', 'active'], values: { targetLayer: 'choiceLayer', visible: true, active: true } });
  const hideChoiceOnNormal = createNodeFromBlueprint('setLayer', { position: { x: 624, y: 1992 }, addInputs: ['visible', 'active'], values: { targetLayer: 'choiceLayer', visible: false, active: false } });

  // Group 4: Advance, Choices, Rollback & Auto
  const onAdvance = createNodeFromBlueprint('eventOnSignal', { position: { x: 48, y: 2376 }, values: { signalName: 'advanceDialog' } });
  const cmpPlaying = createNodeFromBlueprint('logicCompare', {
    position: { x: 48, y: 2520 },
    rootData: { valueModes: { a: 'variable' }, variableBindings: { a: 'gameState' } },
    values: { a: '', b: 'playing', compare: 'equal' }
  });
  const cmpHasNext = createNodeFromBlueprint('logicCompare', {
    position: { x: 48, y: 2688 },
    rootData: { valueModes: { a: 'variable' }, variableBindings: { a: 'nextId' } },
    values: { a: '', b: '', compare: 'not_equal' }
  });
  const andCanAdvance = createNodeFromBlueprint('logicAnd', { position: { x: 336, y: 2568 } });
  const branchAdvance = createNodeFromBlueprint('logicBranch', { position: { x: 624, y: 2376 } });
  const pushHistoryAdv = createNodeFromBlueprint('listPush', {
    position: { x: 912, y: 2376 },
    rootData: { valueModes: { list: 'variable', value: 'variable' }, variableBindings: { list: 'history', value: 'currentId' } }
  });
  const saveHistoryAndNext = createNodeFromBlueprint('variableSet', {
    position: { x: 1200, y: 2376 },
    rootData: {
      scope: 'Global',
      variableId: 'history',
      valueModes: { value1: 'variable' },
      variableBindings: { value1: 'nextId' },
      items: [
        { variableId: 'history', value: [], dataType: 'list' },
        { variableId: 'currentId', value: '', dataType: 'string' }
      ]
    }
  });
  const emitEnterAdv = createNodeFromBlueprint('actionEmitSignal', { position: { x: 1488, y: 2376 }, values: { signalName: 'enterNode', value: true } });

  const makeChoiceFlow = (sigName, tgtVar, y) => {
    const onSig = createNodeFromBlueprint('eventOnSignal', { position: { x: 48, y }, values: { signalName: sigName } });
    const push = createNodeFromBlueprint('listPush', {
      position: { x: 336, y },
      rootData: { valueModes: { list: 'variable', value: 'variable' }, variableBindings: { list: 'history', value: 'currentId' } }
    });
    const setVars = createNodeFromBlueprint('variableSet', {
      position: { x: 624, y },
      rootData: {
        scope: 'Global',
        variableId: 'history',
        valueModes: { value1: 'variable' },
        variableBindings: { value1: tgtVar },
        items: [
          { variableId: 'history', value: [], dataType: 'list' },
          { variableId: 'currentId', value: '', dataType: 'string' },
          { variableId: 'gameState', value: 'playing', dataType: 'string' }
        ]
      },
      values: { value2: 'playing' }
    });
    const hideCh = createNodeFromBlueprint('setLayer', { position: { x: 912, y }, addInputs: ['visible', 'active'], values: { targetLayer: 'choiceLayer', visible: false, active: false } });
    const emit = createNodeFromBlueprint('actionEmitSignal', { position: { x: 1200, y }, values: { signalName: 'enterNode', value: true } });
    return { onSig, push, setVars, hideCh, emit };
  };
  const flowChA = makeChoiceFlow('pickChoiceA', 'choiceATarget', 2856);
  const flowChB = makeChoiceFlow('pickChoiceB', 'choiceBTarget', 3072);

  // Rollback
  const onRollback = createNodeFromBlueprint('eventOnSignal', { position: { x: 48, y: 3312 }, values: { signalName: 'rollbackDialog' } });
  const histLen = createNodeFromBlueprint('listLength', { position: { x: 48, y: 3456 }, rootData: { valueModes: { list: 'variable' }, variableBindings: { list: 'history' } } });
  const saveHistIdx = createNodeFromBlueprint('variableSet', {
    position: { x: 336, y: 3312 },
    rootData: {
      scope: 'Local',
      variableId: 'histCount',
      items: [
        { variableId: 'histCount', value: 0, dataType: 'number' },
        { variableId: 'lastIdx', value: 0, dataType: 'number' }
      ]
    }
  });
  const cmpHasHist = createNodeFromBlueprint('logicCompare', {
    position: { x: 336, y: 3480 },
    rootData: { valueModes: { a: 'variable' }, variableBindings: { a: 'histCount' } },
    values: { a: 0, b: 0, compare: 'greater' }
  });
  const branchHasHist = createNodeFromBlueprint('logicBranch', { position: { x: 624, y: 3312 } });
  const getLastHist = createNodeFromBlueprint('listGet', {
    position: { x: 624, y: 3480 },
    rootData: { valueModes: { list: 'variable', index: 'variable' }, variableBindings: { list: 'history', index: 'lastIdx' } },
    values: { index: 0 }
  });
  const savePrevId = createNodeFromBlueprint('variableSet', {
    position: { x: 912, y: 3480 },
    rootData: {
      scope: 'Local',
      variableId: 'prevHistId',
      items: [{ variableId: 'prevHistId', value: '', dataType: 'any' }]
    }
  });
  const popHist = createNodeFromBlueprint('listRemoveAt', {
    position: { x: 1200, y: 3312 },
    rootData: { valueModes: { list: 'variable', index: 'variable' }, variableBindings: { list: 'history', index: 'lastIdx' } },
    values: { index: 0 }
  });
  const saveRollback = createNodeFromBlueprint('variableSet', {
    position: { x: 1488, y: 3312 },
    rootData: {
      scope: 'Global',
      variableId: 'history',
      valueModes: { value1: 'variable' },
      variableBindings: { value1: 'prevHistId' },
      items: [
        { variableId: 'history', value: [], dataType: 'list' },
        { variableId: 'currentId', value: '', dataType: 'string' },
        { variableId: 'gameState', value: 'playing', dataType: 'string' }
      ]
    },
    values: { value2: 'playing' }
  });
  const hideChRb = createNodeFromBlueprint('setLayer', { position: { x: 1776, y: 3312 }, addInputs: ['visible', 'active'], values: { targetLayer: 'choiceLayer', visible: false, active: false } });
  const emitEnterRb = createNodeFromBlueprint('actionEmitSignal', { position: { x: 2064, y: 3312 }, values: { signalName: 'enterNode', value: true } });

  // Auto mode
  const onToggleAuto = createNodeFromBlueprint('eventOnSignal', { position: { x: 48, y: 3648 }, values: { signalName: 'toggleAuto' } });
  const notAuto = createNodeFromBlueprint('logicNot', { position: { x: 48, y: 3792 }, rootData: { valueModes: { value: 'variable' }, variableBindings: { value: 'isAuto' } } });
  const setAuto = createNodeFromBlueprint('variableSet', {
    position: { x: 336, y: 3648 },
    rootData: { scope: 'Global', variableId: 'isAuto', items: [{ variableId: 'isAuto', value: false, dataType: 'boolean' }] }
  });
  const notifyAuto = createNodeFromBlueprint('uiNotification', { position: { x: 624, y: 3648 }, values: { source: 'Visual Novel', message: 'Auto: {global(isAuto)}' } });

  const autoTimer = createNodeFromBlueprint('logicTimer', {
    position: { x: 48, y: 3936 },
    rootData: { execInMode: 'onSceneStart' },
    values: { duration: 3.0, isLooping: true, reset: false }
  });
  const branchAutoOn = createNodeFromBlueprint('logicBranch', {
    position: { x: 336, y: 3936 },
    rootData: { valueModes: { condition: 'variable' }, variableBindings: { condition: 'isAuto' } }
  });
  const emitAutoAdv = createNodeFromBlueprint('actionEmitSignal', { position: { x: 624, y: 3936 }, values: { signalName: 'advanceDialog', value: true } });

  const directorScript = createScriptTemplate({
    id: directorScriptId,
    projectId,
    scriptId: 'vnDirectorScript',
    type: 'component',
    localVariables: [
      { id: 'curNode', name: 'curNode', type: 'map', isExposed: true, defaultValue: {} },
      { id: 'histCount', name: 'histCount', type: 'number', isExposed: true, defaultValue: 0 },
      { id: 'lastIdx', name: 'lastIdx', type: 'number', isExposed: true, defaultValue: 0 },
      { id: 'prevHistId', name: 'prevHistId', type: 'any', isExposed: true, defaultValue: '' }
    ],
    nodes: [
      onStart, resetStartVars, startHideTitle, startHideChoice, startShowDialog, startEmitEnter,
      onEnterNode, mapGetStory, setCurNodeMap,
      pSpeaker, pText, pNext, pSide, pBg, pKind, pChALbl, pChATgt, pChBLbl, pChBTgt,
      saveNodeFields1, saveNodeFields2, setBgTint, setSpeakerUi, typeDialog, cmpLeft, branchSide, focusL, dimR, focusR, dimL, emitCheckKind,
      onApplyKind, cmpChoice, branchChoice, setChoiceState, setChoiceAText, setChoiceBText, showChoiceLayer, hideChoiceOnNormal,
      onAdvance, cmpPlaying, cmpHasNext, andCanAdvance, branchAdvance, pushHistoryAdv, saveHistoryAndNext, emitEnterAdv,
      flowChA.onSig, flowChA.push, flowChA.setVars, flowChA.hideCh, flowChA.emit,
      flowChB.onSig, flowChB.push, flowChB.setVars, flowChB.hideCh, flowChB.emit,
      onRollback, histLen, saveHistIdx, cmpHasHist, branchHasHist, getLastHist, savePrevId, popHist, saveRollback, hideChRb, emitEnterRb,
      onToggleAuto, notAuto, setAuto, notifyAuto, autoTimer, branchAutoOn, emitAutoAdv
    ],
    edges: [
      createEdge(onStart.id, 'execOut', resetStartVars.id, 'execIn'),
      createEdge(resetStartVars.id, 'execOut', startHideTitle.id, 'execIn'),
      createEdge(startHideTitle.id, 'execOut', startHideChoice.id, 'execIn'),
      createEdge(startHideChoice.id, 'execOut', startShowDialog.id, 'execIn'),
      createEdge(startShowDialog.id, 'execOut', startEmitEnter.id, 'execIn'),

      createEdge(onEnterNode.id, 'execOut', setCurNodeMap.id, 'execIn'),
      createEdge(mapGetStory.id, 'value', setCurNodeMap.id, 'value'),
      createEdge(setCurNodeMap.id, 'execOut', saveNodeFields1.id, 'execIn'),
      createEdge(pSpeaker.id, 'value', saveNodeFields1.id, 'value'),
      createEdge(pText.id, 'value', saveNodeFields1.id, 'value1'),
      createEdge(pNext.id, 'value', saveNodeFields1.id, 'value2'),
      createEdge(pSide.id, 'value', saveNodeFields1.id, 'value3'),
      createEdge(pBg.id, 'value', saveNodeFields1.id, 'value4'),
      createEdge(saveNodeFields1.id, 'execOut', saveNodeFields2.id, 'execIn'),
      createEdge(pKind.id, 'value', saveNodeFields2.id, 'value'),
      createEdge(pChALbl.id, 'value', saveNodeFields2.id, 'value1'),
      createEdge(pChATgt.id, 'value', saveNodeFields2.id, 'value2'),
      createEdge(pChBLbl.id, 'value', saveNodeFields2.id, 'value3'),
      createEdge(pChBTgt.id, 'value', saveNodeFields2.id, 'value4'),
      createEdge(saveNodeFields2.id, 'execOut', setBgTint.id, 'execIn'),
      createEdge(setBgTint.id, 'execOut', setSpeakerUi.id, 'execIn'),
      createEdge(setSpeakerUi.id, 'execOut', typeDialog.id, 'execIn'),
      createEdge(typeDialog.id, 'execOut', branchSide.id, 'execIn'),
      createEdge(cmpLeft.id, 'result', branchSide.id, 'condition'),
      createEdge(branchSide.id, 'onTrue', focusL.id, 'execIn'),
      createEdge(focusL.id, 'execOut', dimR.id, 'execIn'),
      createEdge(dimR.id, 'execOut', emitCheckKind.id, 'execIn'),
      createEdge(branchSide.id, 'onFalse', focusR.id, 'execIn'),
      createEdge(focusR.id, 'execOut', dimL.id, 'execIn'),
      createEdge(dimL.id, 'execOut', emitCheckKind.id, 'execIn'),

      createEdge(onApplyKind.id, 'execOut', branchChoice.id, 'execIn'),
      createEdge(cmpChoice.id, 'result', branchChoice.id, 'condition'),
      createEdge(branchChoice.id, 'onTrue', setChoiceState.id, 'execIn'),
      createEdge(setChoiceState.id, 'execOut', setChoiceAText.id, 'execIn'),
      createEdge(setChoiceAText.id, 'execOut', setChoiceBText.id, 'execIn'),
      createEdge(setChoiceBText.id, 'execOut', showChoiceLayer.id, 'execIn'),
      createEdge(branchChoice.id, 'onFalse', hideChoiceOnNormal.id, 'execIn'),

      createEdge(onAdvance.id, 'execOut', branchAdvance.id, 'execIn'),
      createEdge(cmpPlaying.id, 'result', andCanAdvance.id, 'v0'),
      createEdge(cmpHasNext.id, 'result', andCanAdvance.id, 'v1'),
      createEdge(andCanAdvance.id, 'result', branchAdvance.id, 'condition'),
      createEdge(branchAdvance.id, 'onTrue', pushHistoryAdv.id, 'execIn'),
      createEdge(pushHistoryAdv.id, 'execOut', saveHistoryAndNext.id, 'execIn'),
      createEdge(pushHistoryAdv.id, 'listOut', saveHistoryAndNext.id, 'value'),
      createEdge(saveHistoryAndNext.id, 'execOut', emitEnterAdv.id, 'execIn'),

      createEdge(flowChA.onSig.id, 'execOut', flowChA.push.id, 'execIn'),
      createEdge(flowChA.push.id, 'execOut', flowChA.setVars.id, 'execIn'),
      createEdge(flowChA.push.id, 'listOut', flowChA.setVars.id, 'value'),
      createEdge(flowChA.setVars.id, 'execOut', flowChA.hideCh.id, 'execIn'),
      createEdge(flowChA.hideCh.id, 'execOut', flowChA.emit.id, 'execIn'),

      createEdge(flowChB.onSig.id, 'execOut', flowChB.push.id, 'execIn'),
      createEdge(flowChB.push.id, 'execOut', flowChB.setVars.id, 'execIn'),
      createEdge(flowChB.push.id, 'listOut', flowChB.setVars.id, 'value'),
      createEdge(flowChB.setVars.id, 'execOut', flowChB.hideCh.id, 'execIn'),
      createEdge(flowChB.hideCh.id, 'execOut', flowChB.emit.id, 'execIn'),

      createEdge(onRollback.id, 'execOut', saveHistIdx.id, 'execIn'),
      createEdge(histLen.id, 'length', saveHistIdx.id, 'value'),
      createEdge(histLen.id, 'length', saveHistIdx.id, 'value1', { type: 'subtract', value: 1 }),
      createEdge(saveHistIdx.id, 'execOut', branchHasHist.id, 'execIn'),
      createEdge(cmpHasHist.id, 'result', branchHasHist.id, 'condition'),
      createEdge(branchHasHist.id, 'onTrue', savePrevId.id, 'execIn'),
      createEdge(getLastHist.id, 'item', savePrevId.id, 'value'),
      createEdge(savePrevId.id, 'execOut', popHist.id, 'execIn'),
      createEdge(popHist.id, 'execOut', saveRollback.id, 'execIn'),
      createEdge(popHist.id, 'listOut', saveRollback.id, 'value'),
      createEdge(saveRollback.id, 'execOut', hideChRb.id, 'execIn'),
      createEdge(hideChRb.id, 'execOut', emitEnterRb.id, 'execIn'),

      createEdge(onToggleAuto.id, 'execOut', setAuto.id, 'execIn'),
      createEdge(notAuto.id, 'result', setAuto.id, 'value'),
      createEdge(setAuto.id, 'execOut', notifyAuto.id, 'execIn'),
      createEdge(autoTimer.id, 'onComplete', branchAutoOn.id, 'execIn'),
      createEdge(branchAutoOn.id, 'onTrue', emitAutoAdv.id, 'execIn')
    ],
    groups: [
      createVisualGroup({ title: 'Start New Game', nodeIds: [onStart.id, resetStartVars.id, startHideTitle.id, startHideChoice.id, startShowDialog.id, startEmitEnter.id], collapsed: true }),
      createVisualGroup({
        title: 'Enter Dialog Node',
        nodeIds: [
          onEnterNode.id, mapGetStory.id, setCurNodeMap.id,
          pSpeaker.id, pText.id, pNext.id, pSide.id, pBg.id, pKind.id, pChALbl.id, pChATgt.id, pChBLbl.id, pChBTgt.id,
          saveNodeFields1.id, saveNodeFields2.id, setBgTint.id, setSpeakerUi.id, typeDialog.id, cmpLeft.id, branchSide.id, focusL.id, dimR.id, focusR.id, dimL.id, emitCheckKind.id
        ],
        collapsed: true
      }),
      createVisualGroup({
        title: 'Choice Overlay',
        nodeIds: [
          onApplyKind.id, cmpChoice.id, branchChoice.id, setChoiceState.id, setChoiceAText.id, setChoiceBText.id, showChoiceLayer.id, hideChoiceOnNormal.id
        ],
        collapsed: true
      }),
      createVisualGroup({
        title: 'Advance, Choices & Auto',
        nodeIds: [
          onAdvance.id, cmpPlaying.id, cmpHasNext.id, andCanAdvance.id, branchAdvance.id, pushHistoryAdv.id, saveHistoryAndNext.id, emitEnterAdv.id,
          flowChA.onSig.id, flowChA.push.id, flowChA.setVars.id, flowChA.hideCh.id, flowChA.emit.id,
          flowChB.onSig.id, flowChB.push.id, flowChB.setVars.id, flowChB.hideCh.id, flowChB.emit.id,
          onToggleAuto.id, notAuto.id, setAuto.id, notifyAuto.id, autoTimer.id, branchAutoOn.id, emitAutoAdv.id
        ],
        collapsed: true
      }),
      createVisualGroup({
        title: 'Rollback History',
        nodeIds: [onRollback.id, histLen.id, saveHistIdx.id, cmpHasHist.id, branchHasHist.id, getLastHist.id, savePrevId.id, popHist.id, saveRollback.id, hideChRb.id, emitEnterRb.id],
        collapsed: true
      })
    ]
  });

  // --- Tools Script (Persisted Save/Load Slot 1 + Return to Title) ---
  const onSave = createNodeFromBlueprint('eventOnSignal', { position: { x: 48, y: 48 }, values: { signalName: 'saveSlot1' } });
  const mapSetSlot = createNodeFromBlueprint('mapSet', {
    position: { x: 336, y: 48 },
    rootData: { valueModes: { map: 'variable', value: 'variable' }, variableBindings: { map: 'saveSlots', value: 'currentId' } },
    values: { key: '1' }
  });
  const saveSlotsVar = createNodeFromBlueprint('variableSet', {
    position: { x: 624, y: 48 },
    rootData: { scope: 'Global', variableId: 'saveSlots', items: [{ variableId: 'saveSlots', value: {}, dataType: 'map' }] }
  });
  const notifySaved = createNodeFromBlueprint('uiNotification', { position: { x: 912, y: 48 }, values: { source: 'Visual Novel', message: 'Saved to Slot 1' } });

  const onLoad = createNodeFromBlueprint('eventOnSignal', { position: { x: 48, y: 288 }, values: { signalName: 'loadSlot1' } });
  const mapGetSlot = createNodeFromBlueprint('mapGet', {
    position: { x: 48, y: 432 },
    rootData: { valueModes: { map: 'variable' }, variableBindings: { map: 'saveSlots' } },
    values: { key: '1' }
  });
  const saveLoadedId = createNodeFromBlueprint('variableSet', {
    position: { x: 336, y: 288 },
    rootData: { scope: 'Local', variableId: 'loadedId', items: [{ variableId: 'loadedId', value: '', dataType: 'any' }] }
  });
  const cmpLoadedOk = createNodeFromBlueprint('logicCompare', {
    position: { x: 336, y: 432 },
    rootData: { valueModes: { a: 'variable' }, variableBindings: { a: 'loadedId' } },
    values: { a: '', b: '', compare: 'not_equal' }
  });
  const branchLoaded = createNodeFromBlueprint('logicBranch', { position: { x: 624, y: 288 } });
  const applyLoaded = createNodeFromBlueprint('variableSet', {
    position: { x: 912, y: 288 },
    rootData: {
      scope: 'Global',
      variableId: 'currentId',
      valueModes: { value: 'variable' },
      variableBindings: { value: 'loadedId' },
      items: [
        { variableId: 'currentId', value: 'd_01', dataType: 'any' },
        { variableId: 'gameState', value: 'playing', dataType: 'string' },
        { variableId: 'isAuto', value: false, dataType: 'boolean' },
        { variableId: 'history', value: [], dataType: 'list' }
      ]
    },
    values: { value1: 'playing', value2: false, value3: [] }
  });
  const ldHideTitle = createNodeFromBlueprint('setLayer', { position: { x: 1200, y: 288 }, addInputs: ['visible', 'active'], values: { targetLayer: 'titleLayer', visible: false, active: false } });
  const ldHideChoice = createNodeFromBlueprint('setLayer', { position: { x: 1488, y: 288 }, addInputs: ['visible', 'active'], values: { targetLayer: 'choiceLayer', visible: false, active: false } });
  const ldShowDialog = createNodeFromBlueprint('setLayer', { position: { x: 1776, y: 288 }, addInputs: ['visible', 'active'], values: { targetLayer: 'dialogLayer', visible: true, active: true } });
  const ldEmitEnter = createNodeFromBlueprint('actionEmitSignal', { position: { x: 2064, y: 288 }, values: { signalName: 'enterNode', value: true } });
  const notifyEmpty = createNodeFromBlueprint('uiNotification', { position: { x: 912, y: 480 }, values: { source: 'Visual Novel', message: 'Slot 1 is empty' } });

  const onBackTitle = createNodeFromBlueprint('eventOnSignal', { position: { x: 48, y: 696 }, values: { signalName: 'backToTitle' } });
  const setTitleVars = createNodeFromBlueprint('variableSet', {
    position: { x: 336, y: 696 },
    rootData: {
      scope: 'Global',
      variableId: 'gameState',
      items: [
        { variableId: 'gameState', value: 'title', dataType: 'string' },
        { variableId: 'isAuto', value: false, dataType: 'boolean' }
      ]
    },
    values: { value: 'title', value1: false }
  });
  const ttHideDlg = createNodeFromBlueprint('setLayer', { position: { x: 624, y: 696 }, addInputs: ['visible', 'active'], values: { targetLayer: 'dialogLayer', visible: false, active: false } });
  const ttHideCh = createNodeFromBlueprint('setLayer', { position: { x: 912, y: 696 }, addInputs: ['visible', 'active'], values: { targetLayer: 'choiceLayer', visible: false, active: false } });
  const ttShowTitle = createNodeFromBlueprint('setLayer', { position: { x: 1200, y: 696 }, addInputs: ['visible', 'active'], values: { targetLayer: 'titleLayer', visible: true, active: true } });

  const toolsScript = createScriptTemplate({
    id: toolsScriptId,
    projectId,
    scriptId: 'vnToolsScript',
    type: 'component',
    localVariables: [
      { id: 'loadedId', name: 'loadedId', type: 'any', isExposed: true, defaultValue: '' }
    ],
    nodes: [
      onSave, mapSetSlot, saveSlotsVar, notifySaved,
      onLoad, mapGetSlot, saveLoadedId, cmpLoadedOk, branchLoaded, applyLoaded, ldHideTitle, ldHideChoice, ldShowDialog, ldEmitEnter, notifyEmpty,
      onBackTitle, setTitleVars, ttHideDlg, ttHideCh, ttShowTitle
    ],
    edges: [
      createEdge(onSave.id, 'execOut', mapSetSlot.id, 'execIn'),
      createEdge(mapSetSlot.id, 'execOut', saveSlotsVar.id, 'execIn'),
      createEdge(mapSetSlot.id, 'mapOut', saveSlotsVar.id, 'value'),
      createEdge(saveSlotsVar.id, 'execOut', notifySaved.id, 'execIn'),

      createEdge(onLoad.id, 'execOut', saveLoadedId.id, 'execIn'),
      createEdge(mapGetSlot.id, 'value', saveLoadedId.id, 'value'),
      createEdge(saveLoadedId.id, 'execOut', branchLoaded.id, 'execIn'),
      createEdge(cmpLoadedOk.id, 'result', branchLoaded.id, 'condition'),
      createEdge(branchLoaded.id, 'onTrue', applyLoaded.id, 'execIn'),
      createEdge(applyLoaded.id, 'execOut', ldHideTitle.id, 'execIn'),
      createEdge(ldHideTitle.id, 'execOut', ldHideChoice.id, 'execIn'),
      createEdge(ldHideChoice.id, 'execOut', ldShowDialog.id, 'execIn'),
      createEdge(ldShowDialog.id, 'execOut', ldEmitEnter.id, 'execIn'),
      createEdge(branchLoaded.id, 'onFalse', notifyEmpty.id, 'execIn'),

      createEdge(onBackTitle.id, 'execOut', setTitleVars.id, 'execIn'),
      createEdge(setTitleVars.id, 'execOut', ttHideDlg.id, 'execIn'),
      createEdge(ttHideDlg.id, 'execOut', ttHideCh.id, 'execIn'),
      createEdge(ttHideCh.id, 'execOut', ttShowTitle.id, 'execIn')
    ],
    groups: [
      createVisualGroup({ title: 'Save & Load Slot 1 (Persist)', nodeIds: [onSave.id, mapSetSlot.id, saveSlotsVar.id, notifySaved.id, onLoad.id, mapGetSlot.id, saveLoadedId.id, cmpLoadedOk.id, branchLoaded.id, applyLoaded.id, ldHideTitle.id, ldHideChoice.id, ldShowDialog.id, ldEmitEnter.id, notifyEmpty.id], collapsed: true }),
      createVisualGroup({ title: 'Return to Title', nodeIds: [onBackTitle.id, setTitleVars.id, ttHideDlg.id, ttHideCh.id, ttShowTitle.id], collapsed: true })
    ]
  });

  const makeButton = (id, sId, layerId, parentId, x, y, w, h, color, label, textColor = GREYBOX_COLORS.textOnAccent, zIndex = 3) => [
    createShapeEntity({ id, scriptId: sId, type: 'ui', layerId, parentId, x, y, width: w, height: h, zIndex, color, outlineWidth: color === GREYBOX_COLORS.uiPanel ? 1 : 0, outlineColor: GREYBOX_COLORS.uiOutline }),
    createTextEntity({ id: `${id}Label`, scriptId: `${sId}Label`, type: 'ui', layerId, parentId: id, x: 0, y: 0, width: w - 16, height: h - 8, zIndex: zIndex + 1, value: label, fontSize: 18, color: textColor, align: 'center', alignLine: 'middle' })
  ];

  const makeCharacter = (id, sId, x, bodyColor, opacity) => [
    createShapeEntity({ id, scriptId: sId, type: 'ui', layerId: 'layer_ui_characters', x, y: 96, width: 168, height: 300, zIndex: 1, color: bodyColor, opacity }),
    createShapeEntity({ id: `${id}Head`, scriptId: `${sId}Head`, type: 'ui', layerId: 'layer_ui_characters', parentId: id, shapeType: 'circle', x: 0, y: -196, width: 108, height: 108, zIndex: 1, color: bodyColor, opacity: 1 })
  ];

  const entities = [
    // Background stage shapes (zero-asset backdrop)
    createShapeEntity({ id: 'entBgStage', scriptId: 'bgStage', type: 'ui', layerId: 'layer_ui_bg', x: 0, y: 0, width: 1920, height: 1080, zIndex: -10, color: '#f1f5f9' }),
    createShapeEntity({ id: 'entPillarLeft', scriptId: 'pillarLeft', type: 'ui', layerId: 'layer_ui_bg', x: -720, y: -60, width: 120, height: 760, zIndex: -5, color: '#cbd5e1', opacity: 0.45 }),
    createShapeEntity({ id: 'entPillarRight', scriptId: 'pillarRight', type: 'ui', layerId: 'layer_ui_bg', x: 720, y: -60, width: 120, height: 760, zIndex: -5, color: '#cbd5e1', opacity: 0.45 }),

    // Shape-based characters
    ...makeCharacter('entCharLeft', 'charLeft', -420, GREYBOX_COLORS.player, 1),
    ...makeCharacter('entCharRight', 'charRight', 420, GREYBOX_COLORS.collectible, 0.35),

    // Dialog layer
    createShapeEntity({ id: 'entAdvanceArea', scriptId: 'advanceArea', type: 'ui', layerId: 'layer_ui_dialog', x: 0, y: 0, width: 1920, height: 1080, zIndex: 1, opacity: 0, fillOpacity: 0, visible: true }),
    createShapeEntity({ id: 'entDialogBox', scriptId: 'dialogBox', type: 'ui', layerId: 'layer_ui_dialog', parentId: 'entAdvanceArea', x: 0, y: 320, width: 1520, height: 220, zIndex: 2, color: GREYBOX_COLORS.uiPanel, outlineWidth: 2, outlineColor: GREYBOX_COLORS.uiOutline }),
    createTextEntity({ id: 'entSpeakerText', scriptId: 'speakerText', type: 'ui', layerId: 'layer_ui_dialog', parentId: 'entDialogBox', x: -580, y: -72, width: 280, height: 34, zIndex: 3, value: 'Guide', fontSize: 22, color: GREYBOX_COLORS.player, align: 'left' }),
    createTextEntity({ id: 'entDialogText', scriptId: 'dialogText', type: 'ui', layerId: 'layer_ui_dialog', parentId: 'entDialogBox', x: 0, y: 6, width: 1420, height: 108, zIndex: 3, value: '', fontSize: 22, color: GREYBOX_COLORS.text, maxLine: 3, align: 'left' }),
    createTextEntity({ id: 'entDialogHint', scriptId: 'dialogHint', type: 'ui', layerId: 'layer_ui_dialog', parentId: 'entDialogBox', x: 560, y: 74, width: 320, height: 24, zIndex: 3, value: 'Click / Space: Next', fontSize: 16, color: GREYBOX_COLORS.solid, align: 'right' }),
    ...makeButton('entBtnBack', 'btnBack', 'layer_ui_dialog', null, 280, -476, 112, 42, GREYBOX_COLORS.solid, 'Back'),
    ...makeButton('entBtnAuto', 'btnAuto', 'layer_ui_dialog', null, 408, -476, 112, 42, GREYBOX_COLORS.solid, 'Auto'),
    ...makeButton('entBtnSave', 'btnSave', 'layer_ui_dialog', null, 536, -476, 112, 42, GREYBOX_COLORS.player, 'Save'),
    ...makeButton('entBtnLoad', 'btnLoad', 'layer_ui_dialog', null, 664, -476, 112, 42, GREYBOX_COLORS.goal, 'Load'),
    ...makeButton('entBtnMenu', 'btnMenu', 'layer_ui_dialog', null, 792, -476, 112, 42, GREYBOX_COLORS.solid, 'Title'),

    // Choice overlay layer
    createShapeEntity({ id: 'entChoicesGroup', scriptId: 'choicesGroup', type: 'ui', layerId: 'layer_ui_choices', x: 0, y: 0, width: 16, height: 16, opacity: 0, fillOpacity: 0 }),
    ...makeButton('entChoiceABtn', 'choiceABtn', 'layer_ui_choices', 'entChoicesGroup', 0, -96, 420, 56, GREYBOX_COLORS.uiPanel, 'Path A', GREYBOX_COLORS.text),
    ...makeButton('entChoiceBBtn', 'choiceBBtn', 'layer_ui_choices', 'entChoicesGroup', 0, -24, 420, 56, GREYBOX_COLORS.uiPanel, 'Path B', GREYBOX_COLORS.text),

    // Title overlay layer
    createShapeEntity({ id: 'entTitlePanel', scriptId: 'titlePanel', type: 'ui', layerId: 'layer_ui_title', x: 0, y: 0, width: 620, height: 340, zIndex: 5, color: GREYBOX_COLORS.uiPanel, outlineWidth: 2, outlineColor: GREYBOX_COLORS.uiOutline }),
    createTextEntity({ id: 'entTitleHeading', scriptId: 'titleHeading', type: 'ui', layerId: 'layer_ui_title', parentId: 'entTitlePanel', x: 0, y: -92, width: 520, height: 48, zIndex: 6, value: 'Visual Novel', fontSize: 34, color: GREYBOX_COLORS.text, align: 'center' }),
    ...makeButton('entBtnStart', 'btnStart', 'layer_ui_title', 'entTitlePanel', 0, 8, 280, 52, GREYBOX_COLORS.player, 'Start Game', GREYBOX_COLORS.textOnAccent, 7),
    ...makeButton('entBtnTitleLoad', 'btnTitleLoad', 'layer_ui_title', 'entTitlePanel', 0, 80, 280, 52, GREYBOX_COLORS.solid, 'Continue (Slot 1)', GREYBOX_COLORS.textOnAccent, 7),

    // Controller (visible: true so eventOnKey works)
    createShapeEntity({
      id: 'entVnController',
      scriptId: 'vnController',
      type: 'world',
      layerId: 'layer_world_controller',
      x: 0,
      y: 0,
      width: 16,
      height: 16,
      opacity: 0,
      fillOpacity: 0,
      visible: true,
      components: {
        ScriptController: {
          data: [
            { assetId: directorScriptId, active: true },
            { assetId: toolsScriptId, active: true },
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
        { id: 'layer_ui_characters', scriptId: 'characterLayer', zIndex: 0, visible: true, locked: false },
        { id: 'layer_ui_dialog', scriptId: 'dialogLayer', zIndex: 5, active: false, visible: false, locked: false },
        { id: 'layer_ui_choices', scriptId: 'choiceLayer', zIndex: 10, active: false, visible: false, locked: false },
        { id: 'layer_ui_title', scriptId: 'titleLayer', zIndex: 20, active: true, visible: true, locked: false }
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
      { id: 'gameState', name: 'gameState', type: 'string', defaultValue: 'title' },
      { id: 'currentId', name: 'currentId', type: 'string', defaultValue: 'd_01' },
      { id: 'nextId', name: 'nextId', type: 'string', defaultValue: '' },
      { id: 'speaker', name: 'speaker', type: 'string', defaultValue: '' },
      { id: 'dialogLine', name: 'dialogLine', type: 'string', defaultValue: '' },
      { id: 'activeSide', name: 'activeSide', type: 'string', defaultValue: 'left' },
      { id: 'stageColor', name: 'stageColor', type: 'string', defaultValue: '#f1f5f9' },
      { id: 'nodeKind', name: 'nodeKind', type: 'string', defaultValue: 'dialog' },
      { id: 'isAuto', name: 'isAuto', type: 'boolean', defaultValue: false },
      { id: 'history', name: 'history', type: 'list', defaultValue: [] },
      { id: 'choiceALabel', name: 'choiceALabel', type: 'string', defaultValue: '' },
      { id: 'choiceATarget', name: 'choiceATarget', type: 'string', defaultValue: '' },
      { id: 'choiceBLabel', name: 'choiceBLabel', type: 'string', defaultValue: '' },
      { id: 'choiceBTarget', name: 'choiceBTarget', type: 'string', defaultValue: '' },
      { id: 'saveSlots', name: 'saveSlots', type: 'map', defaultValue: {}, persist: true },
      { id: 'dialogData', name: 'dialogData', type: 'map', defaultValue: STORY_MAP }
    ],
    tags: ['Untagged', 'UI'],
    scenes: [mainScene],
    prefabs: [],
    scripts: [directorScript, toolsScript, controlsScript],
    folders: []
  });
}
