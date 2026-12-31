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
  const ts = Date.now();
  const sceneId = 'scene_main_' + ts;
  const movementScriptId = 'script_playerMovement_' + ts;
  const cameraScriptId = 'script_cameraControl_' + ts;

  const camFollowInit = createNodeFromBlueprint('actionCameraFollow', {
    position: { x: 48, y: 48 },
    rootData: { execInMode: 'onSceneStart' },
    values: { targetEntity: 'player', smoothSpeed: 0.12, offsetX: 0, offsetY: 0 }
  });

  const axis = createNodeFromBlueprint('calculateAxis2d', {
    position: { x: 48, y: 240 },
    rootData: { execInMode: 'onTick' },
    values: { upKey: 'w', downKey: 's', rightKey: 'd', leftKey: 'a' }
  });
  const moveNode = createNodeFromBlueprint('moveAndSlide', {
    position: { x: 336, y: 240 },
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
    position: { x: 48, y: 672 },
    values: { key: 'q', mode: 'justPressed' }
  });
  const branchZoomOut = createNodeFromBlueprint('logicBranch', {
    position: { x: 336, y: 672 },
    rootData: { execInMode: 'onTick' }
  });
  const camInfoZoomOut = createNodeFromBlueprint('queryCameraInfo', { position: { x: 336, y: 816 } });
  const setZoomOut = createNodeFromBlueprint('actionCameraSetTransform', {
    position: { x: 624, y: 672 },
    values: { x: 960, y: 540, scale: 0.8, smoothSpeed: 0.12 }
  });

  const keyZoomIn = createNodeFromBlueprint('getKeyState', {
    position: { x: 912, y: 672 },
    values: { key: 'e', mode: 'justPressed' }
  });
  const branchZoomIn = createNodeFromBlueprint('logicBranch', {
    position: { x: 1200, y: 672 },
    rootData: { execInMode: 'onTick' }
  });
  const camInfoZoomIn = createNodeFromBlueprint('queryCameraInfo', { position: { x: 1200, y: 816 } });
  const setZoomIn = createNodeFromBlueprint('actionCameraSetTransform', {
    position: { x: 1488, y: 672 },
    values: { x: 960, y: 540, scale: 1.25, smoothSpeed: 0.12 }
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
  const setCamVars = createNodeFromBlueprint('variableSet', {
    position: { x: 624, y: 912 },
    rootData: {
      execInMode: 'onTick',
      scope: 'Local',
      variableId: 'camX',
      items: [
        { variableId: 'camX', value: 960, dataType: 'number' },
        { variableId: 'camY', value: 540, dataType: 'number' }
      ]
    }
  });
  const setCamHud = createNodeFromBlueprint('setText', {
    position: { x: 912, y: 912 },
    addInputs: ['value'],
    values: { targetEntity: 'hudCamInfo', value: 'Camera: ({local(camX)}, {local(camY)})' }
  });

  const movementScript = createScriptTemplate({
    id: movementScriptId,
    projectId,
    scriptId: 'playerMovementScript',
    type: 'component',
    localVariables: [],
    nodes: [axis, moveNode],
    edges: [
      createEdge(axis.id, 'execOut', moveNode.id, 'execIn'),
      createEdge(axis.id, 'axisX', moveNode.id, 'velocityX', { type: 'multiply', value: 320 }),
      createEdge(axis.id, 'axisY', moveNode.id, 'velocityY', { type: 'multiply', value: 320 })
    ],
    groups: [
      createVisualGroup({ title: 'Keyboard Movement', nodeIds: [axis.id, moveNode.id], collapsed: true })
    ]
  });

  const cameraScript = createScriptTemplate({
    id: cameraScriptId,
    projectId,
    scriptId: 'cameraControlScript',
    type: 'component',
    localVariables: [
      { id: 'camX', name: 'camX', type: 'number', isExposed: true, defaultValue: 960 },
      { id: 'camY', name: 'camY', type: 'number', isExposed: true, defaultValue: 540 }
    ],
    nodes: [
      camFollowInit,
      keySpace, branchShake, shakeNode,
      keyZoomOut, branchZoomOut, camInfoZoomOut, setZoomOut,
      keyZoomIn, branchZoomIn, camInfoZoomIn, setZoomIn,
      keyStop, branchStop, stopFollow,
      camInfoHud, roundCamX, roundCamY, setCamVars, setCamHud
    ],
    edges: [
      createEdge(keySpace.id, 'isDown', branchShake.id, 'condition'),
      createEdge(branchShake.id, 'onTrue', shakeNode.id, 'execIn'),

      createEdge(keyZoomOut.id, 'isDown', branchZoomOut.id, 'condition'),
      createEdge(branchZoomOut.id, 'onTrue', setZoomOut.id, 'execIn'),
      createEdge(camInfoZoomOut.id, 'x', setZoomOut.id, 'x'),
      createEdge(camInfoZoomOut.id, 'y', setZoomOut.id, 'y'),

      createEdge(keyZoomIn.id, 'isDown', branchZoomIn.id, 'condition'),
      createEdge(branchZoomIn.id, 'onTrue', setZoomIn.id, 'execIn'),
      createEdge(camInfoZoomIn.id, 'x', setZoomIn.id, 'x'),
      createEdge(camInfoZoomIn.id, 'y', setZoomIn.id, 'y'),

      createEdge(keyStop.id, 'isDown', branchStop.id, 'condition'),
      createEdge(branchStop.id, 'onTrue', stopFollow.id, 'execIn'),

      createEdge(camInfoHud.id, 'x', roundCamX.id, 'value'),
      createEdge(camInfoHud.id, 'y', roundCamY.id, 'value'),
      createEdge(roundCamX.id, 'result', setCamVars.id, 'value'),
      createEdge(roundCamY.id, 'result', setCamVars.id, 'value1'),
      createEdge(setCamVars.id, 'execOut', setCamHud.id, 'execIn')
    ],
    groups: [
      createVisualGroup({
        title: 'Camera Zoom & Shake',
        nodeIds: [
          keySpace.id, branchShake.id, shakeNode.id,
          keyZoomOut.id, branchZoomOut.id, camInfoZoomOut.id, setZoomOut.id,
          keyZoomIn.id, branchZoomIn.id, camInfoZoomIn.id, setZoomIn.id,
          keyStop.id, branchStop.id, stopFollow.id
        ],
        collapsed: true
      }),
      createVisualGroup({ title: 'Camera HUD Readout', nodeIds: [camInfoHud.id, roundCamX.id, roundCamY.id, setCamVars.id, setCamHud.id], collapsed: true })
    ]
  });

  const makeSolid = (id, sId, parentId, x, y, width, height) =>
    createShapeEntity({
      id,
      scriptId: sId,
      type: 'world',
      layerId: 'layer_world_arena',
      parentId,
      x,
      y,
      width,
      height,
      color: GREYBOX_COLORS.solid,
      tags: ['Solid'],
      components: { Collider: { data: [{ type: 'solid', width, height, enabled: true }] } }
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
      opacity: 0,
      fillOpacity: 0,
      visible: true,
      components: { ScriptController: { data: [{ assetId: cameraScriptId, active: true }] } }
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
        ScriptController: { data: [{ assetId: movementScriptId, active: true }] }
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
    makeSolid('entWallTop', 'wallTop', 'entWallsGroup', 960, 80, 1800, 32),
    makeSolid('entWallBottom', 'wallBottom', 'entWallsGroup', 960, 1000, 1800, 32),
    makeSolid('entWallLeft', 'wallLeft', 'entWallsGroup', 80, 540, 32, 920),
    makeSolid('entWallRight', 'wallRight', 'entWallsGroup', 1840, 540, 32, 920),
    createShapeEntity({
      id: 'entPropsGroup',
      scriptId: 'propsGroup',
      type: 'world',
      layerId: 'layer_world_arena',
      x: 0,
      y: 0,
      width: 16,
      height: 16,
      opacity: 0,
      fillOpacity: 0
    }),
    makeSolid('entPillar1', 'pillar1', 'entPropsGroup', 640, 380, 96, 96),
    makeSolid('entPillar2', 'pillar2', 'entPropsGroup', 1280, 680, 96, 96),
    createShapeEntity({
      id: 'entLandmark1',
      scriptId: 'landmark1',
      type: 'world',
      layerId: 'layer_world_arena',
      parentId: 'entPropsGroup',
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
      layerId: 'layer_world_arena',
      parentId: 'entPropsGroup',
      x: 1520,
      y: 300,
      width: 64,
      height: 64,
      color: GREYBOX_COLORS.goal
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
      id: 'entHudControls',
      scriptId: 'hudControls',
      type: 'ui',
      layerId: 'layer_ui_hud',
      parentId: 'entHudGroup',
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
      layerId: 'layer_ui_hud',
      parentId: 'entHudGroup',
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
      layersWorld: [
        { id: 'layer_world_bg', scriptId: 'bgLayer', zIndex: -10, visible: true, locked: false },
        { id: 'layer_world_arena', scriptId: 'arenaLayer', zIndex: 0, visible: true, locked: false },
        { id: 'layer_world_actors', scriptId: 'actorLayer', zIndex: 1, visible: true, locked: false }
      ],
      layersUI: [
        { id: 'layer_ui_hud', scriptId: 'hudLayer', zIndex: 0, visible: true, locked: false }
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
    scripts: [movementScript, cameraScript],
    folders: []
  });
}
