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

export function buildVirtualAnalogTemplate({ projectId, projectName, description = '' }) {
  const ts = Date.now();
  const sceneId = 'scene_main_' + ts;
  const controllerScriptId = 'script_analogController_' + ts;
  const cameraScriptId = 'script_analogCamera_' + ts;

  const cameraFollow = createNodeFromBlueprint('actionCameraFollow', {
    position: { x: 48, y: 48 },
    rootData: { execInMode: 'onSceneStart' },
    values: { targetEntity: 'player', smoothSpeed: 0.12, offsetX: 0, offsetY: 0 }
  });

  const analog = createNodeFromBlueprint('virtualAnalog', {
    position: { x: 48, y: 240 },
    rootData: { execInMode: 'onTick' },
    values: {
      baseEntity: 'analogBase',
      knobEntity: 'analogKnob',
      maxRadius: 64,
      deadZone: 0.15,
      mode: 'fixed',
      isInteractive: true
    }
  });
  const moveNode = createNodeFromBlueprint('moveAndSlide', {
    position: { x: 336, y: 240 },
    values: { targetEntity: 'self', velocityX: 0, velocityY: 0, oneWayTag: '' }
  });

  const setRotation = createNodeFromBlueprint('setTransform', {
    position: { x: 336, y: 480 },
    addInputs: ['rotation'],
    values: { targetEntity: 'self', rotation: 0 }
  });
  const roundSpeed = createNodeFromBlueprint('mathRound', {
    position: { x: 336, y: 576 },
    values: { value: 0 }
  });
  const setSpeedPct = createNodeFromBlueprint('variableSet', {
    position: { x: 624, y: 480 },
    rootData: {
      scope: 'Local',
      variableId: 'speedPct',
      items: [{ variableId: 'speedPct', value: 0, dataType: 'number' }]
    }
  });
  const updateHud = createNodeFromBlueprint('setText', {
    position: { x: 912, y: 480 },
    addInputs: ['value'],
    values: { targetEntity: 'hudReadout', value: 'Speed: {local(speedPct)}%' }
  });

  const cameraScript = createScriptTemplate({
    id: cameraScriptId,
    projectId,
    scriptId: 'analogCameraScript',
    type: 'component',
    localVariables: [],
    nodes: [cameraFollow],
    edges: [],
    groups: []
  });

  const controllerScript = createScriptTemplate({
    id: controllerScriptId,
    projectId,
    scriptId: 'analogControllerScript',
    type: 'component',
    localVariables: [
      { id: 'speedPct', name: 'speedPct', type: 'number', isExposed: true, defaultValue: 0 }
    ],
    nodes: [
      analog, moveNode,
      setRotation, roundSpeed, setSpeedPct, updateHud
    ],
    edges: [
      createEdge(analog.id, 'execOut', moveNode.id, 'execIn'),
      createEdge(analog.id, 'axisX', moveNode.id, 'velocityX', { type: 'multiply', value: 320 }),
      createEdge(analog.id, 'axisY', moveNode.id, 'velocityY', { type: 'multiply', value: 320 }),

      createEdge(analog.id, 'onChange', setRotation.id, 'execIn'),
      createEdge(analog.id, 'angle', setRotation.id, 'rotation'),
      createEdge(setRotation.id, 'execOut', setSpeedPct.id, 'execIn'),
      createEdge(analog.id, 'magnitude', roundSpeed.id, 'value', { type: 'multiply', value: 100 }),
      createEdge(roundSpeed.id, 'result', setSpeedPct.id, 'value'),
      createEdge(setSpeedPct.id, 'execOut', updateHud.id, 'execIn')
    ],
    groups: [
      createVisualGroup({ title: 'Virtual Analog Movement', nodeIds: [analog.id, moveNode.id], collapsed: true }),
      createVisualGroup({ title: 'Facing & HUD Readout', nodeIds: [setRotation.id, roundSpeed.id, setSpeedPct.id, updateHud.id], collapsed: true })
    ]
  });

  const makeSolidBlock = (id, scriptIdVal, parentId, x, y, width, height) =>
    createShapeEntity({
      id,
      scriptId: scriptIdVal,
      type: 'world',
      layerId: 'layer_world_arena',
      parentId,
      x,
      y,
      width,
      height,
      color: GREYBOX_COLORS.solid,
      tags: ['Solid'],
      components: {
        Collider: { data: [{ type: 'solid', width, height, enabled: true }] }
      }
    });

  const entities = [
    createBackgroundEntity({ type: 'world', layerId: 'layer_world_bg' }),
    createShapeEntity({
      id: 'entCameraRig',
      scriptId: 'cameraRig',
      type: 'world',
      layerId: 'layer_world_actors',
      x: 0,
      y: 0,
      width: 16,
      height: 16,
      visible: false,
      components: {
        ScriptController: { data: [{ assetId: cameraScriptId, active: true }] }
      }
    }),
    createShapeEntity({
      id: 'entPlayer',
      scriptId: 'player',
      type: 'world',
      layerId: 'layer_world_actors',
      shapeType: 'circle',
      x: 960,
      y: 540,
      width: 48,
      height: 48,
      zIndex: 2,
      color: GREYBOX_COLORS.player,
      tags: ['Player'],
      components: {
        Physics: { enabled: true, motionMode: 'topdown', type: 'dynamic', gravityScale: 0, drag: 6 },
        Collider: { data: [{ type: 'solid', width: 48, height: 48, enabled: true }] },
        ScriptController: { data: [{ assetId: controllerScriptId, active: true }] }
      }
    }),
    createShapeEntity({
      id: 'entWallsGroup',
      scriptId: 'wallsGroup',
      type: 'world',
      layerId: 'layer_world_arena',
      x: 0,
      y: 0,
      width: 16,
      height: 16,
      opacity: 0,
      fillOpacity: 0
    }),
    makeSolidBlock('entWallTop', 'wallTop', 'entWallsGroup', 960, 120, 1400, 32),
    makeSolidBlock('entWallBottom', 'wallBottom', 'entWallsGroup', 960, 960, 1400, 32),
    makeSolidBlock('entWallLeft', 'wallLeft', 'entWallsGroup', 260, 540, 32, 840),
    makeSolidBlock('entWallRight', 'wallRight', 'entWallsGroup', 1660, 540, 32, 840),
    createShapeEntity({
      id: 'entObstaclesGroup',
      scriptId: 'obstaclesGroup',
      type: 'world',
      layerId: 'layer_world_arena',
      x: 0,
      y: 0,
      width: 16,
      height: 16,
      opacity: 0,
      fillOpacity: 0
    }),
    makeSolidBlock('entPillar1', 'pillar1', 'entObstaclesGroup', 720, 420, 96, 96),
    makeSolidBlock('entPillar2', 'pillar2', 'entObstaclesGroup', 1220, 640, 96, 96),
    createShapeEntity({
      id: 'entAnalogBase',
      scriptId: 'analogBase',
      type: 'ui',
      layerId: 'layer_ui_controls',
      shapeType: 'circle',
      x: -740,
      y: 320,
      width: 160,
      height: 160,
      zIndex: 1,
      color: GREYBOX_COLORS.uiPanel,
      fillOpacity: 0.85,
      outlineWidth: 2,
      outlineColor: GREYBOX_COLORS.uiOutline
    }),
    createShapeEntity({
      id: 'entAnalogKnob',
      scriptId: 'analogKnob',
      type: 'ui',
      layerId: 'layer_ui_controls',
      parentId: 'entAnalogBase',
      shapeType: 'circle',
      x: 0,
      y: 0,
      width: 64,
      height: 64,
      zIndex: 2,
      color: GREYBOX_COLORS.player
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
      id: 'entHudReadout',
      scriptId: 'hudReadout',
      type: 'ui',
      layerId: 'layer_ui_hud',
      parentId: 'entHudGroup',
      x: -720,
      y: -476,
      width: 260,
      height: 36,
      zIndex: 2,
      value: 'Speed: 0%',
      fontSize: 20,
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
        { id: 'layer_world_arena', scriptId: 'arenaLayer', zIndex: 0, visible: true, locked: false },
        { id: 'layer_world_actors', scriptId: 'actorLayer', zIndex: 1, visible: true, locked: false }
      ],
      layersUI: [
        { id: 'layer_ui_hud', scriptId: 'hudLayer', zIndex: 0, visible: true, locked: false },
        { id: 'layer_ui_controls', scriptId: 'controlsLayer', zIndex: 10, visible: true, locked: false }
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
    tags: ['Untagged', 'Player', 'Solid'],
    scenes: [mainScene],
    prefabs: [],
    scripts: [controllerScript, cameraScript],
    folders: []
  });
}
