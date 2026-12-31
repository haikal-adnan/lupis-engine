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

export function buildKeyboardCameraTemplate({ projectId, projectName, description = '' }) {
  const sceneId = 'scene_main_' + Date.now();
  const scriptId = 'script_keyboardCamera_' + Date.now();

  const camFollowInit = createNodeFromBlueprint('actionCameraFollow', {
    position: { x: 48, y: 48 },
    rootData: { execInMode: 'onSceneStart' },
    values: { targetEntity: 'player', smoothSpeed: 8, offsetX: 0, offsetY: 0 }
  });

  const axis = createNodeFromBlueprint('calculateAxis2d', {
    position: { x: 48, y: 240 },
    rootData: { execInMode: 'onTick' },
    values: { upKey: 'w', downKey: 's', rightKey: 'd', leftKey: 'a' }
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

  const keySpace = createNodeFromBlueprint('getKeyState', {
    position: { x: 48, y: 480 },
    values: { key: 'space', mode: 'justPressed' }
  });
  const branchShake = createNodeFromBlueprint('logicBranch', {
    position: { x: 336, y: 480 },
    rootData: { execInMode: 'onTick' }
  });
  const shakeNode = createNodeFromBlueprint('actionShakeTransform', {
    position: { x: 624, y: 480 },
    values: { targetEntity: 'player', intensity: 12, duration: 0.25 }
  });

  const keyZoomOut = createNodeFromBlueprint('getKeyState', {
    position: { x: 48, y: 600 },
    values: { key: 'q', mode: 'justPressed' }
  });
  const branchZoomOut = createNodeFromBlueprint('logicBranch', {
    position: { x: 336, y: 600 },
    rootData: { execInMode: 'onTick' }
  });
  const camInfoZoom = createNodeFromBlueprint('queryCameraInfo', { position: { x: 336, y: 744 } });
  const setZoomOut = createNodeFromBlueprint('actionCameraSetTransform', {
    position: { x: 624, y: 600 },
    values: { x: 960, y: 540, scale: 0.8, smoothSpeed: 0.15 }
  });

  const keyZoomIn = createNodeFromBlueprint('getKeyState', {
    position: { x: 912, y: 600 },
    values: { key: 'e', mode: 'justPressed' }
  });
  const branchZoomIn = createNodeFromBlueprint('logicBranch', {
    position: { x: 1200, y: 600 },
    rootData: { execInMode: 'onTick' }
  });
  const setZoomIn = createNodeFromBlueprint('actionCameraSetTransform', {
    position: { x: 1488, y: 600 },
    values: { x: 960, y: 540, scale: 1.25, smoothSpeed: 0.15 }
  });

  const keyStop = createNodeFromBlueprint('getKeyState', {
    position: { x: 912, y: 480 },
    values: { key: 'f', mode: 'justPressed' }
  });
  const branchStop = createNodeFromBlueprint('logicBranch', {
    position: { x: 1200, y: 480 },
    rootData: { execInMode: 'onTick' }
  });
  const stopFollow = createNodeFromBlueprint('actionCameraStopFollow', { position: { x: 1488, y: 480 } });

  const camInfoHud = createNodeFromBlueprint('queryCameraInfo', { position: { x: 48, y: 912 } });
  const roundCamX = createNodeFromBlueprint('mathRound', { position: { x: 336, y: 912 }, values: { value: 0 } });
  const roundCamY = createNodeFromBlueprint('mathRound', { position: { x: 336, y: 1008 }, values: { value: 0 } });
  const fmtCam = createNodeFromBlueprint('stringFormat', { position: { x: 624, y: 912 }, values: { format: 'Camera: ({v0}, {v1})' } });
  const setCamHud = createNodeFromBlueprint('setText', {
    position: { x: 912, y: 912 },
    addInputs: ['value'],
    rootData: { execInMode: 'onTick' },
    values: { targetEntity: 'hudCamInfo' }
  });

  const script = createScriptTemplate({
    id: scriptId,
    projectId,
    scriptId: 'keyboardCameraScript',
    type: 'component',
    localVariables: [],
    nodes: [
      camFollowInit,
      axis, mulX, mulY, moveNode,
      keySpace, branchShake, shakeNode,
      keyZoomOut, branchZoomOut, camInfoZoom, setZoomOut,
      keyZoomIn, branchZoomIn, setZoomIn,
      keyStop, branchStop, stopFollow,
      camInfoHud, roundCamX, roundCamY, fmtCam, setCamHud
    ],
    edges: [
      createEdge(axis.id, 'execOut', moveNode.id, 'execIn'),
      createEdge(axis.id, 'axisX', mulX.id, 'v0'),
      createEdge(axis.id, 'axisY', mulY.id, 'v0'),
      createEdge(mulX.id, 'result', moveNode.id, 'velocityX'),
      createEdge(mulY.id, 'result', moveNode.id, 'velocityY'),

      createEdge(keySpace.id, 'isDown', branchShake.id, 'condition'),
      createEdge(branchShake.id, 'onTrue', shakeNode.id, 'execIn'),

      createEdge(keyZoomOut.id, 'isDown', branchZoomOut.id, 'condition'),
      createEdge(branchZoomOut.id, 'onTrue', setZoomOut.id, 'execIn'),
      createEdge(camInfoZoom.id, 'x', setZoomOut.id, 'x'),
      createEdge(camInfoZoom.id, 'y', setZoomOut.id, 'y'),

      createEdge(keyZoomIn.id, 'isDown', branchZoomIn.id, 'condition'),
      createEdge(branchZoomIn.id, 'onTrue', setZoomIn.id, 'execIn'),
      createEdge(camInfoZoom.id, 'x', setZoomIn.id, 'x'),
      createEdge(camInfoZoom.id, 'y', setZoomIn.id, 'y'),

      createEdge(keyStop.id, 'isDown', branchStop.id, 'condition'),
      createEdge(branchStop.id, 'onTrue', stopFollow.id, 'execIn'),

      createEdge(camInfoHud.id, 'x', roundCamX.id, 'value'),
      createEdge(camInfoHud.id, 'y', roundCamY.id, 'value'),
      createEdge(roundCamX.id, 'result', fmtCam.id, 'v0'),
      createEdge(roundCamY.id, 'result', fmtCam.id, 'v1'),
      createEdge(fmtCam.id, 'result', setCamHud.id, 'value')
    ],
    groups: [
      createVisualGroup({ title: 'Camera Init', nodeIds: [camFollowInit.id], collapsed: false }),
      createVisualGroup({ title: 'Keyboard Movement', nodeIds: [axis.id, mulX.id, mulY.id, moveNode.id], collapsed: false }),
      createVisualGroup({
        title: 'Camera Zoom & Shake',
        nodeIds: [
          keySpace.id, branchShake.id, shakeNode.id,
          keyZoomOut.id, branchZoomOut.id, camInfoZoom.id, setZoomOut.id,
          keyZoomIn.id, branchZoomIn.id, setZoomIn.id,
          keyStop.id, branchStop.id, stopFollow.id
        ],
        collapsed: false
      }),
      createVisualGroup({ title: 'Camera HUD Readout', nodeIds: [camInfoHud.id, roundCamX.id, roundCamY.id, fmtCam.id, setCamHud.id], collapsed: false })
    ]
  });

  const makeSolid = (id, sId, x, y, width, height) =>
    createShapeEntity({
      id,
      scriptId: sId,
      type: 'world',
      x,
      y,
      width,
      height,
      color: GREYBOX_COLORS.solid,
      tags: ['Solid'],
      components: { Collider: { data: [{ type: 'solid', width, height, enabled: true }] } }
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
    makeSolid('entWallTop', 'wallTop', 960, 80, 1800, 32),
    makeSolid('entWallBottom', 'wallBottom', 960, 1000, 1800, 32),
    makeSolid('entWallLeft', 'wallLeft', 80, 540, 32, 920),
    makeSolid('entWallRight', 'wallRight', 1840, 540, 32, 920),
    makeSolid('entPillar1', 'pillar1', 640, 380, 96, 96),
    makeSolid('entPillar2', 'pillar2', 1280, 680, 96, 96),
    createShapeEntity({
      id: 'entLandmark1',
      scriptId: 'landmark1',
      type: 'world',
      shapeType: 'circle',
      x: 420,
      y: 780,
      width: 56,
      height: 56,
      color: GREYBOX_COLORS.collectible
    }),
    createShapeEntity({
      id: 'entLandmark2',
      scriptId: 'landmark2',
      type: 'world',
      x: 1520,
      y: 300,
      width: 64,
      height: 64,
      color: GREYBOX_COLORS.goal
    }),
    createTextEntity({
      id: 'entHudControls',
      scriptId: 'hudControls',
      type: 'ui',
      x: 0,
      y: -492,
      width: 720,
      height: 32,
      value: 'WASD: Move | Q/E: Zoom | Space: Shake | F: Stop Follow',
      fontSize: 18,
      color: GREYBOX_COLORS.text,
      align: 'center'
    }),
    createTextEntity({
      id: 'entHudCamInfo',
      scriptId: 'hudCamInfo',
      type: 'ui',
      x: -760,
      y: -444,
      width: 320,
      height: 32,
      value: 'Camera: (960, 540)',
      fontSize: 18,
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
