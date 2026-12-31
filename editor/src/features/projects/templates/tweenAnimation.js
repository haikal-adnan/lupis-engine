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

export function buildTweenAnimationTemplate({ projectId, projectName, description = '' }) {
  const ts = Date.now();
  const sceneId = 'scene_main_' + ts;
  const animScriptId = 'script_tweenDemo_' + ts;

  const btnMove = createNodeFromBlueprint('uiButtonScaleEffect', { position: { x: 48, y: 48 }, rootData: { execInMode: 'onTick' }, values: { targetEntity: 'btnMove', useRaycast: true, scaleNormal: 1, scaleHover: 1.05, scalePressed: 0.95, lerpSpeed: 0.25 } });
  const moveOut = createNodeFromBlueprint('tweenMoveTo', { position: { x: 336, y: 48 }, values: { targetEntity: 'demoBox', x: 1180, y: 480, duration: 0.35 } });
  const moveBack = createNodeFromBlueprint('tweenMoveTo', { position: { x: 624, y: 48 }, values: { targetEntity: 'demoBox', x: 960, y: 480, duration: 0.35 } });

  const btnScale = createNodeFromBlueprint('uiButtonScaleEffect', { position: { x: 48, y: 312 }, rootData: { execInMode: 'onTick' }, values: { targetEntity: 'btnScale', useRaycast: true, scaleNormal: 1, scaleHover: 1.05, scalePressed: 0.95, lerpSpeed: 0.25 } });
  const scaleUp = createNodeFromBlueprint('tweenScaleTo', { position: { x: 336, y: 312 }, values: { targetEntity: 'demoBox', scaleX: 1.5, scaleY: 1.5, duration: 0.25 } });
  const scaleBack = createNodeFromBlueprint('tweenScaleTo', { position: { x: 624, y: 312 }, values: { targetEntity: 'demoBox', scaleX: 1, scaleY: 1, duration: 0.25 } });

  const btnRotate = createNodeFromBlueprint('uiButtonScaleEffect', { position: { x: 48, y: 576 }, rootData: { execInMode: 'onTick' }, values: { targetEntity: 'btnRotate', useRaycast: true, scaleNormal: 1, scaleHover: 1.05, scalePressed: 0.95, lerpSpeed: 0.25 } });
  const rotOut = createNodeFromBlueprint('tweenRotateTo', { position: { x: 336, y: 576 }, values: { targetEntity: 'demoBox', rotation: 180, duration: 0.35 } });
  const rotBack = createNodeFromBlueprint('tweenRotateTo', { position: { x: 624, y: 576 }, values: { targetEntity: 'demoBox', rotation: 0, duration: 0.35 } });

  const btnFade = createNodeFromBlueprint('uiButtonScaleEffect', { position: { x: 48, y: 840 }, rootData: { execInMode: 'onTick' }, values: { targetEntity: 'btnFade', useRaycast: true, scaleNormal: 1, scaleHover: 1.05, scalePressed: 0.95, lerpSpeed: 0.25 } });
  const fadeOut = createNodeFromBlueprint('tweenFadeTo', { position: { x: 336, y: 840 }, values: { targetEntity: 'demoBox', opacity: 0.2, duration: 0.3 } });
  const fadeIn = createNodeFromBlueprint('tweenFadeTo', { position: { x: 624, y: 840 }, values: { targetEntity: 'demoBox', opacity: 1, duration: 0.3 } });

  const btnShake = createNodeFromBlueprint('uiButtonScaleEffect', { position: { x: 48, y: 1104 }, rootData: { execInMode: 'onTick' }, values: { targetEntity: 'btnShake', useRaycast: true, scaleNormal: 1, scaleHover: 1.05, scalePressed: 0.95, lerpSpeed: 0.25 } });
  const shakeBox = createNodeFromBlueprint('actionShakeTransform', { position: { x: 336, y: 1104 }, values: { targetEntity: 'demoBox', intensity: 12, duration: 0.25 } });
  const tintBox = createNodeFromBlueprint('shapeSetTint', { position: { x: 624, y: 1104 }, values: { targetEntity: 'demoBox', color: GREYBOX_COLORS.collectible, overrideElements: true } });

  const btnCount = createNodeFromBlueprint('uiButtonScaleEffect', { position: { x: 48, y: 1368 }, rootData: { execInMode: 'onTick' }, values: { targetEntity: 'btnCount', useRaycast: true, scaleNormal: 1, scaleHover: 1.05, scalePressed: 0.95, lerpSpeed: 0.25 } });
  const tweenNum = createNodeFromBlueprint('logicTweenValue', { position: { x: 336, y: 1368 }, values: { startValue: 0, endValue: 100, duration: 0.8 } });
  const roundNum = createNodeFromBlueprint('mathRound', { position: { x: 624, y: 1512 }, values: { value: 0 } });
  const saveNum = createNodeFromBlueprint('variableSet', {
    position: { x: 912, y: 1368 },
    rootData: { scope: 'Global', variableId: 'tweenVal', items: [{ variableId: 'tweenVal', value: 0, dataType: 'number' }] }
  });
  const hudNum = createNodeFromBlueprint('setText', {
    position: { x: 1200, y: 1368 },
    addInputs: ['value'],
    values: { targetEntity: 'hudValue', value: 'Tween Value: {global(tweenVal)}' }
  });

  const animScript = createScriptTemplate({
    id: animScriptId,
    projectId,
    scriptId: 'tweenDemoScript',
    type: 'component',
    localVariables: [],
    nodes: [
      btnMove, moveOut, moveBack,
      btnScale, scaleUp, scaleBack,
      btnRotate, rotOut, rotBack,
      btnFade, fadeOut, fadeIn,
      btnShake, shakeBox, tintBox,
      btnCount, tweenNum, roundNum, saveNum, hudNum
    ],
    edges: [
      createEdge(btnMove.id, 'onClick', moveOut.id, 'execIn'),
      createEdge(moveOut.id, 'onComplete', moveBack.id, 'execIn'),
      createEdge(btnScale.id, 'onClick', scaleUp.id, 'execIn'),
      createEdge(scaleUp.id, 'onComplete', scaleBack.id, 'execIn'),
      createEdge(btnRotate.id, 'onClick', rotOut.id, 'execIn'),
      createEdge(rotOut.id, 'onComplete', rotBack.id, 'execIn'),
      createEdge(btnFade.id, 'onClick', fadeOut.id, 'execIn'),
      createEdge(fadeOut.id, 'onComplete', fadeIn.id, 'execIn'),
      createEdge(btnShake.id, 'onClick', shakeBox.id, 'execIn'),
      createEdge(shakeBox.id, 'execOut', tintBox.id, 'execIn'),
      createEdge(btnCount.id, 'onClick', tweenNum.id, 'execIn'),
      createEdge(tweenNum.id, 'value', roundNum.id, 'value'),
      createEdge(tweenNum.id, 'onUpdate', saveNum.id, 'execIn'),
      createEdge(roundNum.id, 'result', saveNum.id, 'value'),
      createEdge(saveNum.id, 'execOut', hudNum.id, 'execIn')
    ],
    groups: [
      createVisualGroup({ title: 'Move & Scale Tweens', nodeIds: [btnMove.id, moveOut.id, moveBack.id, btnScale.id, scaleUp.id, scaleBack.id], collapsed: true }),
      createVisualGroup({ title: 'Rotate & Fade Tweens', nodeIds: [btnRotate.id, rotOut.id, rotBack.id, btnFade.id, fadeOut.id, fadeIn.id], collapsed: true }),
      createVisualGroup({ title: 'Shake, Tint & Tween Value', nodeIds: [btnShake.id, shakeBox.id, tintBox.id, btnCount.id, tweenNum.id, roundNum.id, saveNum.id, hudNum.id], collapsed: true })
    ]
  });

  const makeBtn = (id, sId, x, y, color, label) => [
    createShapeEntity({ id, scriptId: sId, type: 'ui', layerId: 'layer_ui_hud', x, y, width: 148, height: 46, zIndex: 1, color }),
    createTextEntity({ id: `${id}Label`, scriptId: `${sId}Label`, type: 'ui', layerId: 'layer_ui_hud', parentId: id, x: 0, y: 0, width: 132, height: 32, zIndex: 2, value: label, fontSize: 18, color: GREYBOX_COLORS.textOnAccent, align: 'center', alignLine: 'middle' })
  ];

  const entities = [
    createBackgroundEntity({ type: 'world', layerId: 'layer_world_bg' }),
    createShapeEntity({ id: 'entDemoBox', scriptId: 'demoBox', type: 'world', layerId: 'layer_world_actors', x: 960, y: 480, width: 120, height: 120, zIndex: 1, color: GREYBOX_COLORS.player }),
    createShapeEntity({ id: 'entAnimController', scriptId: 'animController', type: 'world', layerId: 'layer_world_actors', x: 0, y: 0, width: 16, height: 16, opacity: 0, fillOpacity: 0, visible: true, components: { ScriptController: { data: [{ assetId: animScriptId, active: true }] } } }),
    createShapeEntity({ id: 'entHudGroup', scriptId: 'hudGroup', type: 'ui', layerId: 'layer_ui_hud', x: 0, y: 0, width: 16, height: 16, opacity: 0, fillOpacity: 0 }),
    createTextEntity({ id: 'entTitle', scriptId: 'hudTitle', type: 'ui', layerId: 'layer_ui_hud', parentId: 'entHudGroup', x: 0, y: -440, width: 640, height: 40, value: 'Procedural Tween & Feedback', fontSize: 26, color: GREYBOX_COLORS.text, align: 'center' }),
    createTextEntity({ id: 'entHudValue', scriptId: 'hudValue', type: 'ui', layerId: 'layer_ui_hud', parentId: 'entHudGroup', x: 0, y: -396, width: 320, height: 32, value: 'Tween Value: 0', fontSize: 20, color: GREYBOX_COLORS.solid, align: 'center' }),
    ...makeBtn('entBtnMove', 'btnMove', -420, 260, GREYBOX_COLORS.player, 'Move'),
    ...makeBtn('entBtnScale', 'btnScale', -252, 260, GREYBOX_COLORS.player, 'Scale'),
    ...makeBtn('entBtnRotate', 'btnRotate', -84, 260, GREYBOX_COLORS.player, 'Rotate'),
    ...makeBtn('entBtnFade', 'btnFade', 84, 260, GREYBOX_COLORS.solid, 'Fade'),
    ...makeBtn('entBtnShake', 'btnShake', 252, 260, GREYBOX_COLORS.collectible, 'Shake'),
    ...makeBtn('entBtnCount', 'btnCount', 420, 260, GREYBOX_COLORS.goal, 'Count 0-100')
  ];

  const mainScene = createSceneTemplate(
    {
      id: sceneId,
      scriptId: 'mainScene',
      settings: { backgroundColor: GREYBOX_COLORS.background },
      layersWorld: [
        { id: 'layer_world_bg', scriptId: 'bgLayer', zIndex: -10, visible: true, locked: false },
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
    globalVariables: [
      { id: 'tweenVal', name: 'tweenVal', type: 'number', defaultValue: 0 }
    ],
    tags: ['Untagged', 'UI'],
    scenes: [mainScene],
    prefabs: [],
    scripts: [animScript],
    folders: []
  });
}
