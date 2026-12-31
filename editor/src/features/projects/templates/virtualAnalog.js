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
  const sceneId = 'scene_main_' + Date.now();
  const scriptId = 'script_analogController_' + Date.now();

  const cameraFollow = createNodeFromBlueprint('actionCameraFollow', {
    position: { x: 48, y: 48 },
    rootData: { execInMode: 'onSceneStart' },
    values: { targetEntity: 'player', smoothSpeed: 8, offsetX: 0, offsetY: 0 }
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
  const mulX = createNodeFromBlueprint('mathMultiply', {
    position: { x: 336, y: 240 },
    values: { v0: 0, v1: 320 }
  });
  const mulY = createNodeFromBlueprint('mathMultiply', {
    position: { x: 336, y: 336 },
    values: { v0: 0, v1: 320 }
  });
  const moveNode = createNodeFromBlueprint('moveAndSlide', {
    position: { x: 624, y: 240 },
    values: { targetEntity: 'self', velocityX: 0, velocityY: 0, oneWayTag: '' }
  });

  const setRotation = createNodeFromBlueprint('setTransform', {
    position: { x: 336, y: 480 },
    addInputs: ['rotation'],
    values: { targetEntity: 'self', rotation: 0 }
  });
  const mulSpeed = createNodeFromBlueprint('mathMultiply', {
    position: { x: 336, y: 576 },
    values: { v0: 0, v1: 100 }
  });
  const roundSpeed = createNodeFromBlueprint('mathRound', {
    position: { x: 624, y: 576 },
    values: { value: 0 }
  });
  const fmtSpeed = createNodeFromBlueprint('stringFormat', {
    position: { x: 912, y: 576 },
    values: { format: 'Speed: {v0}%' }
  });
  const updateHud = createNodeFromBlueprint('setText', {
    position: { x: 912, y: 480 },
    addInputs: ['value'],
    values: { targetEntity: 'hudReadout' }
  });

  const script = createScriptTemplate({
    id: scriptId,
    projectId,
    scriptId: 'analogControllerScript',
    type: 'component',
    localVariables: [],
    nodes: [
      cameraFollow,
      analog, mulX, mulY, moveNode,
      setRotation, mulSpeed, roundSpeed, fmtSpeed, updateHud
    ],
    edges: [
      createEdge(analog.id, 'execOut', moveNode.id, 'execIn'),
      createEdge(analog.id, 'axisX', mulX.id, 'v0'),
      createEdge(analog.id, 'axisY', mulY.id, 'v0'),
      createEdge(mulX.id, 'result', moveNode.id, 'velocityX'),
      createEdge(mulY.id, 'result', moveNode.id, 'velocityY'),

      createEdge(analog.id, 'onChange', setRotation.id, 'execIn'),
      createEdge(analog.id, 'angle', setRotation.id, 'rotation'),
      createEdge(setRotation.id, 'execOut', updateHud.id, 'execIn'),
      createEdge(analog.id, 'magnitude', mulSpeed.id, 'v0'),
      createEdge(mulSpeed.id, 'result', roundSpeed.id, 'value'),
      createEdge(roundSpeed.id, 'result', fmtSpeed.id, 'v0'),
      createEdge(fmtSpeed.id, 'result', updateHud.id, 'value')
    ],
    groups: [
      createVisualGroup({ title: 'Camera Follow', nodeIds: [cameraFollow.id], collapsed: false }),
      createVisualGroup({ title: 'Virtual Analog Movement', nodeIds: [analog.id, mulX.id, mulY.id, moveNode.id], collapsed: false }),
      createVisualGroup({ title: 'Facing & HUD Readout', nodeIds: [setRotation.id, mulSpeed.id, roundSpeed.id, fmtSpeed.id, updateHud.id], collapsed: false })
    ]
  });

  const makeSolidBlock = (id, scriptIdVal, x, y, width, height) =>
    createShapeEntity({
      id,
      scriptId: scriptIdVal,
      type: 'world',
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
    createBackgroundEntity({ type: 'world' }),
    createShapeEntity({
      id: 'entPlayer',
      scriptId: 'player',
      type: 'world',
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
        ScriptController: { data: [{ assetId: scriptId, active: true }] }
      }
    }),
    makeSolidBlock('entWallTop', 'wallTop', 960, 120, 1400, 32),
    makeSolidBlock('entWallBottom', 'wallBottom', 960, 960, 1400, 32),
    makeSolidBlock('entWallLeft', 'wallLeft', 260, 540, 32, 840),
    makeSolidBlock('entWallRight', 'wallRight', 1660, 540, 32, 840),
    makeSolidBlock('entPillar1', 'pillar1', 720, 420, 96, 96),
    makeSolidBlock('entPillar2', 'pillar2', 1220, 640, 96, 96),
    createShapeEntity({
      id: 'entAnalogBase',
      scriptId: 'analogBase',
      type: 'ui',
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
      parentId: 'entAnalogBase',
      shapeType: 'circle',
      x: 0,
      y: 0,
      width: 64,
      height: 64,
      zIndex: 2,
      color: GREYBOX_COLORS.player
    }),
    createTextEntity({
      id: 'entHudReadout',
      scriptId: 'hudReadout',
      type: 'ui',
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
    tags: ['Untagged', 'Player', 'Solid'],
    scenes: [mainScene],
    prefabs: [],
    scripts: [script],
    folders: []
  });
}
