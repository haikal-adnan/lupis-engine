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

export function buildMenuSceneFlowTemplate({ projectId, projectName, description = '' }) {
  const ts = Date.now();
  const mainMenuSceneId = 'scene_mainMenu_' + ts;
  const gameplaySceneId = 'scene_gameplay_' + ts;
  const gameOverSceneId = 'scene_gameOver_' + ts;

  const menuFlowScriptId = 'script_menuFlow_' + ts;
  const gameplayFlowScriptId = 'script_gameplayFlow_' + ts;

  const mGetScene = createNodeFromBlueprint('getCurrentScene', { position: { x: 48, y: 48 } });
  const mSetActiveScene = createNodeFromBlueprint('variableSet', {
    position: { x: 336, y: 48 },
    rootData: {
      execInMode: 'onSceneStart',
      scope: 'Local',
      variableId: 'activeScene',
      items: [{ variableId: 'activeScene', value: '', dataType: 'string' }]
    }
  });
  const mFadeIn = createNodeFromBlueprint('actionFadeScreen', {
    position: { x: 624, y: 48 },
    values: { mode: 'fade_in', duration: 0.25, color: GREYBOX_COLORS.background }
  });

  const mGetActiveForMenu = createNodeFromBlueprint('variableGet', {
    position: { x: 48, y: 240 },
    rootData: {
      scope: 'Local',
      variableId: 'activeScene',
      items: [{ variableId: 'activeScene', value: '', dataType: 'string' }]
    }
  });
  const mGuardMenu = createNodeFromBlueprint('stateMachineGuard', {
    position: { x: 336, y: 240 },
    rootData: { execInMode: 'onTick' },
    values: { state: '', allowedStates: 'mainMenu' }
  });
  const mPlayBtn = createNodeFromBlueprint('mouseEntityInteract', {
    position: { x: 624, y: 240 },
    values: { targetEntity: 'btnPlay', useRaycast: true, useColliderBounds: false }
  });
  const mFadeOutPlay = createNodeFromBlueprint('actionFadeScreen', {
    position: { x: 912, y: 240 },
    values: { mode: 'fade_out', duration: 0.2, color: GREYBOX_COLORS.background }
  });
  const mGoGameplay = createNodeFromBlueprint('changeScene', {
    position: { x: 1200, y: 240 },
    values: { sceneName: 'gameplay' }
  });

  const mGetActiveForOver = createNodeFromBlueprint('variableGet', {
    position: { x: 48, y: 432 },
    rootData: {
      scope: 'Local',
      variableId: 'activeScene',
      items: [{ variableId: 'activeScene', value: '', dataType: 'string' }]
    }
  });
  const mGuardOver = createNodeFromBlueprint('stateMachineGuard', {
    position: { x: 336, y: 432 },
    rootData: { execInMode: 'onTick' },
    values: { state: '', allowedStates: 'gameOver' }
  });
  const mRetryBtn = createNodeFromBlueprint('mouseEntityInteract', {
    position: { x: 624, y: 432 },
    values: { targetEntity: 'btnRetry', useRaycast: true, useColliderBounds: false }
  });
  const mRetryScene = createNodeFromBlueprint('changeScene', {
    position: { x: 912, y: 432 },
    values: { sceneName: 'gameplay' }
  });
  const mBackMenuBtn = createNodeFromBlueprint('mouseEntityInteract', {
    position: { x: 624, y: 528 },
    values: { targetEntity: 'btnBackMenu', useRaycast: true, useColliderBounds: false }
  });
  const mBackMenuScene = createNodeFromBlueprint('changeScene', {
    position: { x: 912, y: 528 },
    values: { sceneName: 'mainMenu' }
  });

  const menuFlowScript = createScriptTemplate({
    id: menuFlowScriptId,
    projectId,
    scriptId: 'menuFlowScript',
    type: 'component',
    localVariables: [
      { id: 'activeScene', name: 'activeScene', type: 'string', isExposed: false, defaultValue: '' }
    ],
    nodes: [
      mGetScene, mSetActiveScene, mFadeIn,
      mGetActiveForMenu, mGuardMenu, mPlayBtn, mFadeOutPlay, mGoGameplay,
      mGetActiveForOver, mGuardOver, mRetryBtn, mRetryScene, mBackMenuBtn, mBackMenuScene
    ],
    edges: [
      createEdge(mGetScene.id, 'sceneName', mSetActiveScene.id, 'value'),
      createEdge(mSetActiveScene.id, 'execOut', mFadeIn.id, 'execIn'),

      createEdge(mGetActiveForMenu.id, 'value', mGuardMenu.id, 'state'),
      createEdge(mGuardMenu.id, 'onAllowed', mPlayBtn.id, 'execIn'),
      createEdge(mPlayBtn.id, 'onDown', mFadeOutPlay.id, 'execIn'),
      createEdge(mFadeOutPlay.id, 'onComplete', mGoGameplay.id, 'execIn'),

      createEdge(mGetActiveForOver.id, 'value', mGuardOver.id, 'state'),
      createEdge(mGuardOver.id, 'onAllowed', mRetryBtn.id, 'execIn'),
      createEdge(mRetryBtn.id, 'onDown', mRetryScene.id, 'execIn'),
      createEdge(mRetryBtn.id, 'execOut', mBackMenuBtn.id, 'execIn'),
      createEdge(mBackMenuBtn.id, 'onDown', mBackMenuScene.id, 'execIn')
    ],
    groups: [
      createVisualGroup({ title: 'Scene Init & Fade In', nodeIds: [mGetScene.id, mSetActiveScene.id, mFadeIn.id], collapsed: false }),
      createVisualGroup({ title: 'Main Menu Actions', nodeIds: [mGetActiveForMenu.id, mGuardMenu.id, mPlayBtn.id, mFadeOutPlay.id, mGoGameplay.id], collapsed: false }),
      createVisualGroup({
        title: 'Game Over Actions',
        nodeIds: [mGetActiveForOver.id, mGuardOver.id, mRetryBtn.id, mRetryScene.id, mBackMenuBtn.id, mBackMenuScene.id],
        collapsed: false
      })
    ]
  });

  const gGetScene = createNodeFromBlueprint('getCurrentScene', { position: { x: 48, y: 48 } });
  const gFormatScene = createNodeFromBlueprint('stringFormat', {
    position: { x: 48, y: 144 },
    values: { format: 'Scene: {v0}' }
  });
  const gSetSceneLabel = createNodeFromBlueprint('setText', {
    position: { x: 336, y: 48 },
    addInputs: ['value'],
    rootData: { execInMode: 'onSceneStart' },
    values: { targetEntity: 'sceneLabel' }
  });
  const gSetPlaying = createNodeFromBlueprint('variableSet', {
    position: { x: 624, y: 48 },
    rootData: {
      scope: 'Global',
      variableId: 'gameState',
      items: [{ variableId: 'gameState', value: 'playing', dataType: 'string' }]
    },
    values: { value: 'playing' }
  });
  const gFadeIn = createNodeFromBlueprint('actionFadeScreen', {
    position: { x: 912, y: 48 },
    values: { mode: 'fade_in', duration: 0.25, color: GREYBOX_COLORS.background }
  });

  const gGetStatePlaying = createNodeFromBlueprint('variableGet', {
    position: { x: 48, y: 288 },
    rootData: {
      scope: 'Global',
      variableId: 'gameState',
      items: [{ variableId: 'gameState', value: null, dataType: 'string' }]
    }
  });
  const gGuardPlaying = createNodeFromBlueprint('stateMachineGuard', {
    position: { x: 336, y: 288 },
    rootData: { execInMode: 'onTick' },
    values: { state: '', allowedStates: 'playing' }
  });
  const gPauseBtn = createNodeFromBlueprint('mouseEntityInteract', {
    position: { x: 624, y: 288 },
    values: { targetEntity: 'btnPause', useRaycast: true, useColliderBounds: false }
  });
  const gSetPaused = createNodeFromBlueprint('variableSet', {
    position: { x: 912, y: 288 },
    rootData: {
      scope: 'Global',
      variableId: 'gameState',
      items: [{ variableId: 'gameState', value: 'paused', dataType: 'string' }]
    },
    values: { value: 'paused' }
  });
  const gShowPauseLayer = createNodeFromBlueprint('setLayer', {
    position: { x: 1200, y: 288 },
    addInputs: ['visible', 'active'],
    values: { targetLayer: 'pauseLayer', visible: true, active: true }
  });
  const gFreezeWorld = createNodeFromBlueprint('freezeLayerInput', {
    position: { x: 1488, y: 288 },
    values: { layer: 'worldLayer', inputType: 'all', active: true }
  });
  const gPauseState = createNodeFromBlueprint('actionSetGameState', {
    position: { x: 1776, y: 288 },
    values: { action: 'pause' }
  });

  const gGameOverBtn = createNodeFromBlueprint('mouseEntityInteract', {
    position: { x: 48, y: 480 },
    rootData: { execInMode: 'onTick' },
    values: { targetEntity: 'btnGameOver', useRaycast: true, useColliderBounds: false }
  });
  const gGoGameOver = createNodeFromBlueprint('changeScene', {
    position: { x: 336, y: 480 },
    values: { sceneName: 'gameOver' }
  });

  const gGetStatePaused = createNodeFromBlueprint('variableGet', {
    position: { x: 48, y: 672 },
    rootData: {
      scope: 'Global',
      variableId: 'gameState',
      items: [{ variableId: 'gameState', value: null, dataType: 'string' }]
    }
  });
  const gGuardPaused = createNodeFromBlueprint('stateMachineGuard', {
    position: { x: 336, y: 672 },
    rootData: { execInMode: 'onTick' },
    values: { state: '', allowedStates: 'paused' }
  });
  const gResumeBtn = createNodeFromBlueprint('mouseEntityInteract', {
    position: { x: 624, y: 672 },
    values: { targetEntity: 'btnResume', useRaycast: true, useColliderBounds: false }
  });
  const gSetPlayingAgain = createNodeFromBlueprint('variableSet', {
    position: { x: 912, y: 672 },
    rootData: {
      scope: 'Global',
      variableId: 'gameState',
      items: [{ variableId: 'gameState', value: 'playing', dataType: 'string' }]
    },
    values: { value: 'playing' }
  });
  const gHidePauseLayer = createNodeFromBlueprint('setLayer', {
    position: { x: 1200, y: 672 },
    addInputs: ['visible', 'active'],
    values: { targetLayer: 'pauseLayer', visible: false, active: false }
  });
  const gUnfreezeWorld = createNodeFromBlueprint('freezeLayerInput', {
    position: { x: 1488, y: 672 },
    values: { layer: 'worldLayer', inputType: 'all', active: false }
  });
  const gResumeState = createNodeFromBlueprint('actionSetGameState', {
    position: { x: 1776, y: 672 },
    values: { action: 'resume' }
  });

  const gRestartBtn = createNodeFromBlueprint('mouseEntityInteract', {
    position: { x: 624, y: 768 },
    values: { targetEntity: 'btnRestart', useRaycast: true, useColliderBounds: false }
  });
  const gResumeBeforeRestart = createNodeFromBlueprint('actionSetGameState', {
    position: { x: 912, y: 768 },
    values: { action: 'resume' }
  });
  const gRestartScene = createNodeFromBlueprint('restartScene', { position: { x: 1200, y: 768 } });

  const gMenuBtn = createNodeFromBlueprint('mouseEntityInteract', {
    position: { x: 624, y: 864 },
    values: { targetEntity: 'btnMenu', useRaycast: true, useColliderBounds: false }
  });
  const gResumeBeforeMenu = createNodeFromBlueprint('actionSetGameState', {
    position: { x: 912, y: 864 },
    values: { action: 'resume' }
  });
  const gGoMainMenu = createNodeFromBlueprint('changeScene', {
    position: { x: 1200, y: 864 },
    values: { sceneName: 'mainMenu' }
  });

  const gameplayFlowScript = createScriptTemplate({
    id: gameplayFlowScriptId,
    projectId,
    scriptId: 'gameplayFlowScript',
    type: 'component',
    localVariables: [],
    nodes: [
      gGetScene, gFormatScene, gSetSceneLabel, gSetPlaying, gFadeIn,
      gGetStatePlaying, gGuardPlaying, gPauseBtn, gSetPaused, gShowPauseLayer, gFreezeWorld, gPauseState,
      gGameOverBtn, gGoGameOver,
      gGetStatePaused, gGuardPaused, gResumeBtn, gSetPlayingAgain, gHidePauseLayer, gUnfreezeWorld, gResumeState,
      gRestartBtn, gResumeBeforeRestart, gRestartScene,
      gMenuBtn, gResumeBeforeMenu, gGoMainMenu
    ],
    edges: [
      createEdge(gGetScene.id, 'sceneName', gFormatScene.id, 'v0'),
      createEdge(gFormatScene.id, 'result', gSetSceneLabel.id, 'value'),
      createEdge(gSetSceneLabel.id, 'execOut', gSetPlaying.id, 'execIn'),
      createEdge(gSetPlaying.id, 'execOut', gFadeIn.id, 'execIn'),

      createEdge(gGetStatePlaying.id, 'value', gGuardPlaying.id, 'state'),
      createEdge(gGuardPlaying.id, 'onAllowed', gPauseBtn.id, 'execIn'),
      createEdge(gPauseBtn.id, 'onDown', gSetPaused.id, 'execIn'),
      createEdge(gSetPaused.id, 'execOut', gShowPauseLayer.id, 'execIn'),
      createEdge(gShowPauseLayer.id, 'execOut', gFreezeWorld.id, 'execIn'),
      createEdge(gFreezeWorld.id, 'execOut', gPauseState.id, 'execIn'),

      createEdge(gGameOverBtn.id, 'onDown', gGoGameOver.id, 'execIn'),

      createEdge(gGetStatePaused.id, 'value', gGuardPaused.id, 'state'),
      createEdge(gGuardPaused.id, 'onAllowed', gResumeBtn.id, 'execIn'),
      createEdge(gResumeBtn.id, 'onDown', gSetPlayingAgain.id, 'execIn'),
      createEdge(gSetPlayingAgain.id, 'execOut', gHidePauseLayer.id, 'execIn'),
      createEdge(gHidePauseLayer.id, 'execOut', gUnfreezeWorld.id, 'execIn'),
      createEdge(gUnfreezeWorld.id, 'execOut', gResumeState.id, 'execIn'),

      createEdge(gResumeBtn.id, 'execOut', gRestartBtn.id, 'execIn'),
      createEdge(gRestartBtn.id, 'onDown', gResumeBeforeRestart.id, 'execIn'),
      createEdge(gResumeBeforeRestart.id, 'execOut', gRestartScene.id, 'execIn'),

      createEdge(gRestartBtn.id, 'execOut', gMenuBtn.id, 'execIn'),
      createEdge(gMenuBtn.id, 'onDown', gResumeBeforeMenu.id, 'execIn'),
      createEdge(gResumeBeforeMenu.id, 'execOut', gGoMainMenu.id, 'execIn')
    ],
    groups: [
      createVisualGroup({ title: 'Gameplay Init', nodeIds: [gGetScene.id, gFormatScene.id, gSetSceneLabel.id, gSetPlaying.id, gFadeIn.id], collapsed: false }),
      createVisualGroup({
        title: 'Pause Trigger',
        nodeIds: [gGetStatePlaying.id, gGuardPlaying.id, gPauseBtn.id, gSetPaused.id, gShowPauseLayer.id, gFreezeWorld.id, gPauseState.id],
        collapsed: false
      }),
      createVisualGroup({ title: 'Game Over Trigger', nodeIds: [gGameOverBtn.id, gGoGameOver.id], collapsed: false }),
      createVisualGroup({
        title: 'Pause Overlay Actions',
        nodeIds: [
          gGetStatePaused.id, gGuardPaused.id,
          gResumeBtn.id, gSetPlayingAgain.id, gHidePauseLayer.id, gUnfreezeWorld.id, gResumeState.id,
          gRestartBtn.id, gResumeBeforeRestart.id, gRestartScene.id,
          gMenuBtn.id, gResumeBeforeMenu.id, gGoMainMenu.id
        ],
        collapsed: false
      })
    ]
  });

  const makeButton = (scriptIdName, x, y, width, height, color, label, parentId = null, layerId = 'layer_ui_default', zIndex = 1) => {
    const btnId = `ent${scriptIdName[0].toUpperCase()}${scriptIdName.slice(1)}`;
    return [
      createShapeEntity({
        id: btnId,
        scriptId: scriptIdName,
        type: 'ui',
        layerId,
        parentId,
        x,
        y,
        width,
        height,
        zIndex,
        color
      }),
      createTextEntity({
        id: `${btnId}Label`,
        scriptId: `${scriptIdName}Label`,
        type: 'ui',
        layerId,
        parentId: btnId,
        x: 0,
        y: 0,
        width: width - 16,
        height: height - 8,
        zIndex: zIndex + 1,
        value: label,
        fontSize: 18,
        color: GREYBOX_COLORS.textOnAccent,
        align: 'center',
        alignLine: 'middle'
      })
    ];
  };

  const mainMenuScene = createSceneTemplate(
    {
      id: mainMenuSceneId,
      scriptId: 'mainMenu',
      settings: { backgroundColor: GREYBOX_COLORS.background },
      layersWorld: [{ id: 'layer_world_default', scriptId: 'worldLayer', visible: true, locked: false }],
      layersUI: [{ id: 'layer_ui_default', scriptId: 'uiLayer', visible: true, locked: false }],
      entities: [
        createBackgroundEntity({ id: 'entMenuBg', scriptId: 'menuBg', type: 'ui' }),
        createShapeEntity({
          id: 'entMenuPanel',
          scriptId: 'menuPanel',
          type: 'ui',
          x: 0,
          y: 0,
          width: 560,
          height: 360,
          zIndex: 0,
          color: GREYBOX_COLORS.uiPanel,
          outlineWidth: 2,
          outlineColor: GREYBOX_COLORS.uiOutline
        }),
        createTextEntity({
          id: 'entMenuTitle',
          scriptId: 'menuTitle',
          type: 'ui',
          parentId: 'entMenuPanel',
          x: 0,
          y: -100,
          width: 460,
          height: 48,
          zIndex: 1,
          value: 'Menu & Scene Flow',
          fontSize: 30,
          color: GREYBOX_COLORS.text,
          align: 'center'
        }),
        ...makeButton('btnPlay', 0, 20, 220, 56, GREYBOX_COLORS.player, 'Play', 'entMenuPanel'),
        createShapeEntity({
          id: 'entMenuController',
          scriptId: 'menuController',
          type: 'world',
          x: 0,
          y: 0,
          width: 16,
          height: 16,
          visible: false,
          components: { ScriptController: { data: [{ assetId: menuFlowScriptId, active: true }] } }
        })
      ]
    },
    projectId
  );

  const gameplayScene = createSceneTemplate(
    {
      id: gameplaySceneId,
      scriptId: 'gameplay',
      settings: { backgroundColor: GREYBOX_COLORS.background },
      layersWorld: [{ id: 'layer_world_default', scriptId: 'worldLayer', visible: true, locked: false }],
      layersUI: [
        { id: 'layer_ui_default', scriptId: 'uiLayer', zIndex: 0, visible: true, locked: false },
        { id: 'layer_pause_overlay', scriptId: 'pauseLayer', zIndex: 10, active: false, visible: false, locked: false }
      ],
      entities: [
        createBackgroundEntity({ id: 'entGameplayBg', scriptId: 'gameplayBg', type: 'world' }),
        createShapeEntity({
          id: 'entPlayerBox',
          scriptId: 'playerBox',
          type: 'world',
          x: 960,
          y: 540,
          width: 80,
          height: 80,
          color: GREYBOX_COLORS.player,
          tags: ['Player']
        }),
        createShapeEntity({
          id: 'entGameplayController',
          scriptId: 'gameplayController',
          type: 'world',
          x: 0,
          y: 0,
          width: 16,
          height: 16,
          visible: false,
          components: { ScriptController: { data: [{ assetId: gameplayFlowScriptId, active: true }] } }
        }),
        createTextEntity({
          id: 'entSceneLabel',
          scriptId: 'sceneLabel',
          type: 'ui',
          x: -760,
          y: -476,
          width: 320,
          height: 36,
          value: 'Scene: gameplay',
          fontSize: 22,
          color: GREYBOX_COLORS.text,
          align: 'left'
        }),
        ...makeButton('btnPause', 680, -468, 140, 44, GREYBOX_COLORS.solid, 'Pause'),
        ...makeButton('btnGameOver', 840, -468, 140, 44, GREYBOX_COLORS.hazard, 'Game Over'),

        createShapeEntity({
          id: 'entPauseBackdrop',
          scriptId: 'pauseBackdrop',
          type: 'ui',
          layerId: 'layer_pause_overlay',
          x: 0,
          y: 0,
          width: 1920,
          height: 1080,
          zIndex: 0,
          color: GREYBOX_COLORS.uiTrack,
          fillOpacity: 0.75
        }),
        createShapeEntity({
          id: 'entPauseBox',
          scriptId: 'pauseBox',
          type: 'ui',
          layerId: 'layer_pause_overlay',
          parentId: 'entPauseBackdrop',
          x: 0,
          y: 0,
          width: 420,
          height: 360,
          zIndex: 1,
          color: GREYBOX_COLORS.uiPanel,
          outlineWidth: 2,
          outlineColor: GREYBOX_COLORS.uiOutline
        }),
        createTextEntity({
          id: 'entPauseTitle',
          scriptId: 'pauseTitle',
          type: 'ui',
          layerId: 'layer_pause_overlay',
          parentId: 'entPauseBox',
          x: 0,
          y: -120,
          width: 300,
          height: 40,
          zIndex: 2,
          value: 'Paused',
          fontSize: 26,
          color: GREYBOX_COLORS.text,
          align: 'center'
        }),
        ...makeButton('btnResume', 0, -40, 220, 48, GREYBOX_COLORS.goal, 'Resume', 'entPauseBox', 'layer_pause_overlay', 2),
        ...makeButton('btnRestart', 0, 24, 220, 48, GREYBOX_COLORS.player, 'Restart', 'entPauseBox', 'layer_pause_overlay', 2),
        ...makeButton('btnMenu', 0, 88, 220, 48, GREYBOX_COLORS.solid, 'Main Menu', 'entPauseBox', 'layer_pause_overlay', 2)
      ]
    },
    projectId
  );

  const gameOverScene = createSceneTemplate(
    {
      id: gameOverSceneId,
      scriptId: 'gameOver',
      settings: { backgroundColor: GREYBOX_COLORS.background },
      layersWorld: [{ id: 'layer_world_default', scriptId: 'worldLayer', visible: true, locked: false }],
      layersUI: [{ id: 'layer_ui_default', scriptId: 'uiLayer', visible: true, locked: false }],
      entities: [
        createBackgroundEntity({ id: 'entGameOverBg', scriptId: 'gameOverBg', type: 'ui' }),
        createShapeEntity({
          id: 'entGameOverPanel',
          scriptId: 'gameOverPanel',
          type: 'ui',
          x: 0,
          y: 0,
          width: 520,
          height: 360,
          zIndex: 0,
          color: GREYBOX_COLORS.uiPanel,
          outlineWidth: 2,
          outlineColor: GREYBOX_COLORS.hazard
        }),
        createTextEntity({
          id: 'entGameOverTitle',
          scriptId: 'gameOverTitle',
          type: 'ui',
          parentId: 'entGameOverPanel',
          x: 0,
          y: -100,
          width: 400,
          height: 48,
          zIndex: 1,
          value: 'Game Over',
          fontSize: 30,
          color: GREYBOX_COLORS.hazard,
          align: 'center'
        }),
        ...makeButton('btnRetry', 0, 0, 220, 52, GREYBOX_COLORS.player, 'Retry', 'entGameOverPanel'),
        ...makeButton('btnBackMenu', 0, 72, 220, 52, GREYBOX_COLORS.solid, 'Main Menu', 'entGameOverPanel'),
        createShapeEntity({
          id: 'entGameOverController',
          scriptId: 'gameOverController',
          type: 'world',
          x: 0,
          y: 0,
          width: 16,
          height: 16,
          visible: false,
          components: { ScriptController: { data: [{ assetId: menuFlowScriptId, active: true }] } }
        })
      ]
    },
    projectId
  );

  return createProjectPayload({
    projectId,
    projectName,
    description,
    settings: { initialSceneId: mainMenuSceneId },
    globalVariables: [{ id: 'gameState', name: 'gameState', type: 'string', defaultValue: 'menu' }],
    tags: ['Untagged', 'Player'],
    scenes: [mainMenuScene, gameplayScene, gameOverScene],
    prefabs: [],
    scripts: [menuFlowScript, gameplayFlowScript],
    folders: []
  });
}
