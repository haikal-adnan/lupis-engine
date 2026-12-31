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
  const ts = Date.now();
  const sceneId = 'scene_main_' + ts;
  const progressScriptId = 'script_uiProgress_' + ts;
  const widgetsScriptId = 'script_uiWidgets_' + ts;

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
  const initCounterText = createNodeFromBlueprint('setText', {
    position: { x: 912, y: 48 },
    addInputs: ['value'],
    values: { targetEntity: 'counterText', value: 'Progress: {local(progress)} / 100' }
  });

  const btnEffect = createNodeFromBlueprint('uiButtonScaleEffect', {
    position: { x: 48, y: 288 },
    rootData: { execInMode: 'onTick' },
    values: { targetEntity: 'actionBtn', useRaycast: true, scaleNormal: 1, scaleHover: 1.05, scalePressed: 0.95, lerpSpeed: 0.25 }
  });
  const clampProgress = createNodeFromBlueprint('mathClamp', {
    position: { x: 336, y: 384 },
    rootData: {
      valueModes: { value: 'variable' },
      variableBindings: { value: 'progress' },
      variableModifiers: { value: { type: 'add', value: 10 } }
    },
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
  const updateCounterText = createNodeFromBlueprint('setText', {
    position: { x: 1488, y: 288 },
    addInputs: ['value'],
    values: { targetEntity: 'counterText', value: 'Progress: {local(progress)} / 100' }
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
  const setSliderVal = createNodeFromBlueprint('variableSet', {
    position: { x: 336, y: 936 },
    rootData: {
      scope: 'Local',
      variableId: 'sliderValue',
      items: [{ variableId: 'sliderValue', value: 50, dataType: 'number' }]
    }
  });
  const sliderTextUpdate = createNodeFromBlueprint('setText', {
    position: { x: 624, y: 936 },
    addInputs: ['value'],
    values: { targetEntity: 'sliderText', value: 'Slider: {local(sliderValue)}' }
  });

  const progressScript = createScriptTemplate({
    id: progressScriptId,
    projectId,
    scriptId: 'uiProgressScript',
    type: 'component',
    localVariables: [
      { id: 'progress', name: 'progress', type: 'number', isExposed: true, defaultValue: 0 }
    ],
    nodes: [
      loadStorage, initProgressVar, initBarFill, initCounterText,
      btnEffect, clampProgress, setProgressVar, updateBarFill,
      saveProgress, emitUpdated, updateCounterText,
      onProgressSignal, notifyUpdated
    ],
    edges: [
      createEdge(loadStorage.id, 'value', initProgressVar.id, 'value'),
      createEdge(initProgressVar.id, 'execOut', initBarFill.id, 'execIn'),
      createEdge(initProgressVar.id, 'valueOut', initBarFill.id, 'value'),
      createEdge(initBarFill.id, 'execOut', initCounterText.id, 'execIn'),

      createEdge(clampProgress.id, 'result', setProgressVar.id, 'value'),
      createEdge(btnEffect.id, 'onClick', setProgressVar.id, 'execIn'),
      createEdge(setProgressVar.id, 'execOut', updateBarFill.id, 'execIn'),
      createEdge(setProgressVar.id, 'valueOut', updateBarFill.id, 'value'),
      createEdge(updateBarFill.id, 'execOut', saveProgress.id, 'execIn'),
      createEdge(setProgressVar.id, 'valueOut', saveProgress.id, 'value'),
      createEdge(saveProgress.id, 'execOut', emitUpdated.id, 'execIn'),
      createEdge(setProgressVar.id, 'valueOut', emitUpdated.id, 'value'),
      createEdge(emitUpdated.id, 'execOut', updateCounterText.id, 'execIn'),

      createEdge(onProgressSignal.id, 'execOut', notifyUpdated.id, 'execIn')
    ],
    groups: [
      createVisualGroup({
        title: 'Load Saved Progress',
        nodeIds: [loadStorage.id, initProgressVar.id, initBarFill.id, initCounterText.id],
        collapsed: true
      }),
      createVisualGroup({
        title: 'Button Press & Progress',
        nodeIds: [
          btnEffect.id, clampProgress.id,
          setProgressVar.id, updateBarFill.id, saveProgress.id,
          emitUpdated.id, updateCounterText.id
        ],
        collapsed: true
      }),
      createVisualGroup({
        title: 'Signal Notification',
        nodeIds: [onProgressSignal.id, notifyUpdated.id],
        collapsed: true
      })
    ]
  });

  const widgetsScript = createScriptTemplate({
    id: widgetsScriptId,
    projectId,
    scriptId: 'uiWidgetsScript',
    type: 'component',
    localVariables: [
      { id: 'sliderValue', name: 'sliderValue', type: 'number', isExposed: true, defaultValue: 50 }
    ],
    nodes: [
      toggleSwitch, panelColorOn, panelColorOff,
      sliderNode, setSliderVal, sliderTextUpdate
    ],
    edges: [
      createEdge(toggleSwitch.id, 'onOn', panelColorOn.id, 'execIn'),
      createEdge(toggleSwitch.id, 'onOff', panelColorOff.id, 'execIn'),

      createEdge(sliderNode.id, 'onChanged', setSliderVal.id, 'execIn'),
      createEdge(sliderNode.id, 'value', setSliderVal.id, 'value'),
      createEdge(setSliderVal.id, 'execOut', sliderTextUpdate.id, 'execIn')
    ],
    groups: [
      createVisualGroup({
        title: 'Toggle Switch',
        nodeIds: [toggleSwitch.id, panelColorOn.id, panelColorOff.id],
        collapsed: true
      }),
      createVisualGroup({
        title: 'Slider Control',
        nodeIds: [sliderNode.id, setSliderVal.id, sliderTextUpdate.id],
        collapsed: true
      })
    ]
  });

  const entities = [
    createBackgroundEntity({ type: 'ui', layerId: 'layer_ui_bg' }),
    createShapeEntity({
      id: 'entPanelBg',
      scriptId: 'panelBg',
      type: 'ui',
      layerId: 'layer_ui_widgets',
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
      layerId: 'layer_ui_widgets',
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
      layerId: 'layer_ui_widgets',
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
      layerId: 'layer_ui_widgets',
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
      id: 'entProgressGroup',
      scriptId: 'progressGroup',
      type: 'ui',
      layerId: 'layer_ui_widgets',
      parentId: 'entPanelBg',
      x: 0,
      y: 0,
      width: 16,
      height: 16,
      opacity: 0,
      fillOpacity: 0
    }),
    createShapeEntity({
      id: 'entProgressBg',
      scriptId: 'progressBg',
      type: 'ui',
      layerId: 'layer_ui_widgets',
      parentId: 'entProgressGroup',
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
      layerId: 'layer_ui_widgets',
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
      layerId: 'layer_ui_widgets',
      parentId: 'entProgressGroup',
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
      layerId: 'layer_ui_widgets',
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
      layerId: 'layer_ui_widgets',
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
      layerId: 'layer_ui_widgets',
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
      id: 'entSliderGroup',
      scriptId: 'sliderGroup',
      type: 'ui',
      layerId: 'layer_ui_widgets',
      parentId: 'entPanelBg',
      x: 0,
      y: 0,
      width: 16,
      height: 16,
      opacity: 0,
      fillOpacity: 0
    }),
    createShapeEntity({
      id: 'entSliderBar',
      scriptId: 'sliderBar',
      type: 'ui',
      layerId: 'layer_ui_widgets',
      parentId: 'entSliderGroup',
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
      layerId: 'layer_ui_widgets',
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
      layerId: 'layer_ui_widgets',
      parentId: 'entSliderGroup',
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
      layerId: 'layer_world_controller',
      x: 0,
      y: 0,
      width: 16,
      height: 16,
      visible: false,
      components: {
        ScriptController: {
          data: [
            { assetId: progressScriptId, active: true },
            { assetId: widgetsScriptId, active: true }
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
    tags: ['Untagged', 'UI'],
    scenes: [mainScene],
    prefabs: [],
    scripts: [progressScript, widgetsScript],
    folders: []
  });
}
