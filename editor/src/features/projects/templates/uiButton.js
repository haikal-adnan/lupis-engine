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

export function buildUIButtonTemplate({ projectId, projectName, description = '' }) {
  const sceneId = 'scene_main_' + Date.now();
  const scriptId = 'script_uiControls_' + Date.now();

  const loadStorage = createNodeFromBlueprint('storageGet', {
    position: { x: 48, y: 48 },
    values: { key: 'ui_starter_progress', type: 'number', defaultValue: 0 }
  });
  const initProgressVar = createNodeFromBlueprint('variableSet', {
    position: { x: 336, y: 48 },
    rootData: {
      execInMode: 'onSceneStart',
      scope: 'Local',
      variableId: 'progress',
      items: [{ variableId: 'progress', value: null, dataType: 'number' }]
    }
  });
  const initBarFill = createNodeFromBlueprint('uiBarSetFill', {
    position: { x: 624, y: 48 },
    values: { targetEntity: 'progressFill', value: 0, maxValue: 100, maxWidth: 400 }
  });
  const initCounterFmt = createNodeFromBlueprint('stringFormat', {
    position: { x: 624, y: 144 },
    values: { format: 'Progress: {v0} / 100' }
  });
  const initCounterText = createNodeFromBlueprint('setText', {
    position: { x: 912, y: 48 },
    addInputs: ['value'],
    values: { targetEntity: 'counterText' }
  });

  const btnEffect = createNodeFromBlueprint('uiButtonScaleEffect', {
    position: { x: 48, y: 288 },
    rootData: { execInMode: 'onTick' },
    values: { targetEntity: 'actionBtn', useRaycast: true, scaleNormal: 1, scaleHover: 1.05, scalePressed: 0.95, lerpSpeed: 0.25 }
  });
  const getProgress = createNodeFromBlueprint('variableGet', {
    position: { x: 48, y: 384 },
    rootData: {
      scope: 'Local',
      variableId: 'progress',
      items: [{ variableId: 'progress', value: null, dataType: 'number' }]
    }
  });
  const addStep = createNodeFromBlueprint('mathAdd', {
    position: { x: 336, y: 384 },
    values: { v0: 0, v1: 10 }
  });
  const clampProgress = createNodeFromBlueprint('mathClamp', {
    position: { x: 624, y: 384 },
    values: { value: 0, min: 0, max: 100 }
  });
  const setProgressVar = createNodeFromBlueprint('variableSet', {
    position: { x: 336, y: 288 },
    rootData: {
      scope: 'Local',
      variableId: 'progress',
      items: [{ variableId: 'progress', value: null, dataType: 'number' }]
    }
  });
  const updateBarFill = createNodeFromBlueprint('uiBarSetFill', {
    position: { x: 624, y: 288 },
    values: { targetEntity: 'progressFill', value: 0, maxValue: 100, maxWidth: 400 }
  });
  const saveProgress = createNodeFromBlueprint('storageSet', {
    position: { x: 912, y: 288 },
    values: { key: 'ui_starter_progress', value: 0 }
  });
  const emitUpdated = createNodeFromBlueprint('actionEmitSignal', {
    position: { x: 1200, y: 288 },
    values: { signalName: 'progressUpdated', value: 0 }
  });
  const counterFmt = createNodeFromBlueprint('stringFormat', {
    position: { x: 1200, y: 384 },
    values: { format: 'Progress: {v0} / 100' }
  });
  const updateCounterText = createNodeFromBlueprint('setText', {
    position: { x: 1488, y: 288 },
    addInputs: ['value'],
    values: { targetEntity: 'counterText' }
  });

  const onProgressSignal = createNodeFromBlueprint('eventOnSignal', {
    position: { x: 48, y: 528 },
    values: { signalName: 'progressUpdated' }
  });
  const notifyUpdated = createNodeFromBlueprint('uiNotification', {
    position: { x: 336, y: 528 },
    values: { source: 'UI Starter', message: 'Progress updated' }
  });

  const toggleSwitch = createNodeFromBlueprint('switchButtonShape', {
    position: { x: 48, y: 696 },
    rootData: { execInMode: 'onTick' },
    values: {
      knobEntity: 'switchKnob',
      trackEntity: 'switchTrack',
      textEntity: 'switchLabel',
      isOn: false,
      duration: 0.15,
      slideDist: 44,
      knobOnColor: '#ffffff',
      knobOffColor: '#ffffff',
      trackOnColor: GREYBOX_COLORS.goal,
      trackOffColor: GREYBOX_COLORS.uiOutline,
      onText: 'ON',
      offText: 'OFF',
      onTextColor: GREYBOX_COLORS.goal,
      offTextColor: GREYBOX_COLORS.text
    }
  });
  const panelColorOn = createNodeFromBlueprint('setShape', {
    position: { x: 336, y: 696 },
    addInputs: ['color'],
    values: { targetEntity: 'panelBg', color: '#e0f2fe' }
  });
  const panelColorOff = createNodeFromBlueprint('setShape', {
    position: { x: 336, y: 792 },
    addInputs: ['color'],
    values: { targetEntity: 'panelBg', color: GREYBOX_COLORS.uiPanel }
  });

  const sliderNode = createNodeFromBlueprint('atomicSlider', {
    position: { x: 48, y: 936 },
    rootData: { execInMode: 'onTick' },
    values: {
      barEntity: 'sliderBar',
      handlerEntity: 'sliderHandle',
      value: 50,
      min: 0,
      max: 100,
      step: 1,
      isInteractive: true,
      reverse: false
    }
  });
  const sliderFmt = createNodeFromBlueprint('stringFormat', {
    position: { x: 336, y: 1032 },
    values: { format: 'Slider: {v0}' }
  });
  const sliderTextUpdate = createNodeFromBlueprint('setText', {
    position: { x: 624, y: 936 },
    addInputs: ['value'],
    values: { targetEntity: 'sliderText' }
  });

  const script = createScriptTemplate({
    id: scriptId,
    projectId,
    scriptId: 'uiControlsScript',
    type: 'component',
    localVariables: [
      { id: 'progress', name: 'progress', type: 'number', isExposed: false, defaultValue: 0 }
    ],
    nodes: [
      loadStorage, initProgressVar, initBarFill, initCounterFmt, initCounterText,
      btnEffect, getProgress, addStep, clampProgress, setProgressVar, updateBarFill,
      saveProgress, emitUpdated, counterFmt, updateCounterText,
      onProgressSignal, notifyUpdated,
      toggleSwitch, panelColorOn, panelColorOff,
      sliderNode, sliderFmt, sliderTextUpdate
    ],
    edges: [
      createEdge(loadStorage.id, 'value', initProgressVar.id, 'value'),
      createEdge(initProgressVar.id, 'execOut', initBarFill.id, 'execIn'),
      createEdge(initProgressVar.id, 'valueOut', initBarFill.id, 'value'),
      createEdge(initBarFill.id, 'execOut', initCounterText.id, 'execIn'),
      createEdge(initProgressVar.id, 'valueOut', initCounterFmt.id, 'v0'),
      createEdge(initCounterFmt.id, 'result', initCounterText.id, 'value'),

      createEdge(getProgress.id, 'value', addStep.id, 'v0'),
      createEdge(addStep.id, 'result', clampProgress.id, 'value'),
      createEdge(clampProgress.id, 'result', setProgressVar.id, 'value'),
      createEdge(btnEffect.id, 'onClick', setProgressVar.id, 'execIn'),
      createEdge(setProgressVar.id, 'execOut', updateBarFill.id, 'execIn'),
      createEdge(setProgressVar.id, 'valueOut', updateBarFill.id, 'value'),
      createEdge(updateBarFill.id, 'execOut', saveProgress.id, 'execIn'),
      createEdge(setProgressVar.id, 'valueOut', saveProgress.id, 'value'),
      createEdge(saveProgress.id, 'execOut', emitUpdated.id, 'execIn'),
      createEdge(setProgressVar.id, 'valueOut', emitUpdated.id, 'value'),
      createEdge(emitUpdated.id, 'execOut', updateCounterText.id, 'execIn'),
      createEdge(setProgressVar.id, 'valueOut', counterFmt.id, 'v0'),
      createEdge(counterFmt.id, 'result', updateCounterText.id, 'value'),

      createEdge(onProgressSignal.id, 'execOut', notifyUpdated.id, 'execIn'),

      createEdge(toggleSwitch.id, 'onOn', panelColorOn.id, 'execIn'),
      createEdge(toggleSwitch.id, 'onOff', panelColorOff.id, 'execIn'),

      createEdge(sliderNode.id, 'onChanged', sliderTextUpdate.id, 'execIn'),
      createEdge(sliderNode.id, 'value', sliderFmt.id, 'v0'),
      createEdge(sliderFmt.id, 'result', sliderTextUpdate.id, 'value')
    ],
    groups: [
      createVisualGroup({
        title: 'Load Saved Progress',
        nodeIds: [loadStorage.id, initProgressVar.id, initBarFill.id, initCounterFmt.id, initCounterText.id],
        collapsed: false
      }),
      createVisualGroup({
        title: 'Button Press & Progress',
        nodeIds: [
          btnEffect.id, getProgress.id, addStep.id, clampProgress.id,
          setProgressVar.id, updateBarFill.id, saveProgress.id,
          emitUpdated.id, counterFmt.id, updateCounterText.id
        ],
        collapsed: false
      }),
      createVisualGroup({
        title: 'Signal Notification',
        nodeIds: [onProgressSignal.id, notifyUpdated.id],
        collapsed: false
      }),
      createVisualGroup({
        title: 'Toggle Switch',
        nodeIds: [toggleSwitch.id, panelColorOn.id, panelColorOff.id],
        collapsed: false
      }),
      createVisualGroup({
        title: 'Slider Control',
        nodeIds: [sliderNode.id, sliderFmt.id, sliderTextUpdate.id],
        collapsed: false
      })
    ]
  });

  const entities = [
    createBackgroundEntity({ type: 'ui' }),
    createShapeEntity({
      id: 'entPanelBg',
      scriptId: 'panelBg',
      type: 'ui',
      x: 0,
      y: 0,
      width: 760,
      height: 520,
      zIndex: 0,
      color: GREYBOX_COLORS.uiPanel,
      outlineWidth: 2,
      outlineColor: GREYBOX_COLORS.uiOutline
    }),
    createTextEntity({
      id: 'entTitleText',
      scriptId: 'titleText',
      type: 'ui',
      parentId: 'entPanelBg',
      x: 0,
      y: -210,
      width: 520,
      height: 44,
      zIndex: 1,
      value: 'UI Controls Starter',
      fontSize: 28,
      color: GREYBOX_COLORS.text,
      align: 'center'
    }),
    createShapeEntity({
      id: 'entActionBtn',
      scriptId: 'actionBtn',
      type: 'ui',
      parentId: 'entPanelBg',
      x: 0,
      y: -120,
      width: 240,
      height: 56,
      zIndex: 1,
      color: GREYBOX_COLORS.player
    }),
    createTextEntity({
      id: 'entActionBtnLabel',
      scriptId: 'actionBtnLabel',
      type: 'ui',
      parentId: 'entActionBtn',
      x: 0,
      y: 0,
      width: 220,
      height: 32,
      zIndex: 2,
      value: 'Add Progress (+10)',
      fontSize: 18,
      color: GREYBOX_COLORS.textOnAccent,
      align: 'center',
      alignLine: 'middle'
    }),
    createShapeEntity({
      id: 'entProgressBg',
      scriptId: 'progressBg',
      type: 'ui',
      parentId: 'entPanelBg',
      x: 0,
      y: -50,
      width: 400,
      height: 24,
      zIndex: 1,
      color: GREYBOX_COLORS.uiTrack
    }),
    createShapeEntity({
      id: 'entProgressFill',
      scriptId: 'progressFill',
      type: 'ui',
      parentId: 'entProgressBg',
      x: 0,
      y: 0,
      anchorX: 0,
      pivotX: 0,
      width: 40,
      height: 24,
      zIndex: 2,
      color: GREYBOX_COLORS.goal
    }),
    createTextEntity({
      id: 'entCounterText',
      scriptId: 'counterText',
      type: 'ui',
      parentId: 'entPanelBg',
      x: 0,
      y: -10,
      width: 360,
      height: 32,
      zIndex: 1,
      value: 'Progress: 0 / 100',
      fontSize: 18,
      color: GREYBOX_COLORS.text,
      align: 'center'
    }),
    createShapeEntity({
      id: 'entSwitchTrack',
      scriptId: 'switchTrack',
      type: 'ui',
      parentId: 'entPanelBg',
      x: 0,
      y: 60,
      width: 84,
      height: 36,
      zIndex: 1,
      color: GREYBOX_COLORS.uiOutline
    }),
    createShapeEntity({
      id: 'entSwitchKnob',
      scriptId: 'switchKnob',
      type: 'ui',
      parentId: 'entSwitchTrack',
      shapeType: 'circle',
      x: -24,
      y: 0,
      width: 28,
      height: 28,
      zIndex: 2,
      color: '#ffffff'
    }),
    createTextEntity({
      id: 'entSwitchLabel',
      scriptId: 'switchLabel',
      type: 'ui',
      parentId: 'entSwitchTrack',
      x: 92,
      y: 0,
      width: 80,
      height: 28,
      zIndex: 2,
      value: 'OFF',
      fontSize: 16,
      color: GREYBOX_COLORS.text,
      align: 'left',
      alignLine: 'middle'
    }),
    createShapeEntity({
      id: 'entSliderBar',
      scriptId: 'sliderBar',
      type: 'ui',
      parentId: 'entPanelBg',
      x: 0,
      y: 140,
      width: 320,
      height: 12,
      zIndex: 1,
      color: GREYBOX_COLORS.uiOutline
    }),
    createShapeEntity({
      id: 'entSliderHandle',
      scriptId: 'sliderHandle',
      type: 'ui',
      parentId: 'entSliderBar',
      shapeType: 'circle',
      x: 0,
      y: 0,
      width: 24,
      height: 24,
      zIndex: 2,
      color: GREYBOX_COLORS.player
    }),
    createTextEntity({
      id: 'entSliderText',
      scriptId: 'sliderText',
      type: 'ui',
      parentId: 'entPanelBg',
      x: 0,
      y: 180,
      width: 240,
      height: 32,
      zIndex: 1,
      value: 'Slider: 50',
      fontSize: 18,
      color: GREYBOX_COLORS.text,
      align: 'center'
    }),
    createShapeEntity({
      id: 'entUiController',
      scriptId: 'uiController',
      type: 'world',
      x: 0,
      y: 0,
      width: 16,
      height: 16,
      visible: false,
      components: {
        ScriptController: {
          data: [{ assetId: scriptId, active: true }]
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
        { id: 'layer_world_default', scriptId: 'worldLayer', visible: true, locked: false }
      ],
      layersUI: [
        { id: 'layer_ui_default', scriptId: 'uiLayer', visible: true, locked: false }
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
    tags: ['Untagged', 'UI'],
    scenes: [mainScene],
    prefabs: [],
    scripts: [script],
    folders: []
  });
}
