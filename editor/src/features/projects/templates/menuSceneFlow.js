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

  const menuSceneScriptId = 'script_menuScene_' + ts;
  const gameplayFlowScriptId = 'script_gameplayFlow_' + ts;
  const gameOverSceneScriptId = 'script_gameOverScene_' + ts;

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

  const mGuardMenu = createNodeFromBlueprint('stateMachineGuard', {
    position: { x: 336, y: 240 },
    rootData: {
      execInMode: 'onTick',
      valueModes: { state: 'variable' },
      variableBindings: { state: 'activeScene' }
    },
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

  const oGetScene = createNodeFromBlueprint('getCurrentScene', { position: { x: 48, y: 48 } });
  const oSetActiveScene = createNodeFromBlueprint('variableSet', {
    position: { x: 336, y: 48 },
    rootData: {
      execInMode: 'onSceneStart',
      scope: 'Local',
      variableId: 'activeScene',
      items: [{ variableId: 'activeScene', value: 'gameOver', dataType: 'string' }]
    }
  });
  const mGuardOver = createNodeFromBlueprint('stateMachineGuard', {
    position: { x: 336, y: 432 },
    rootData: {
      execInMode: 'onTick',
      valueModes: { state: 'variable' },
      variableBindings: { state: 'activeScene' }
    },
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
    position: { x: 624, y: 720 },
    values: { targetEntity: 'btnBackMenu', useRaycast: true, useColliderBounds: false }
  });
  const mBackMenuScene = createNodeFromBlueprint('changeScene', {
    position: { x: 912, y: 720 },
    values: { sceneName: 'mainMenu' }
  });

  const menuSceneScript = createScriptTemplate({
    id: menuSceneScriptId,
    projectId,
    scriptId: 'menuSceneScript',
    type: 'component',
    localVariables: [
      { id: 'activeScene', name: 'activeScene', type: 'string', isExposed: true, defaultValue: '' }
    ],
    nodes: [
      mGetScene, mSetActiveScene, mFadeIn,
      mGuardMenu, mPlayBtn, mFadeOutPlay, mGoGameplay
    ],
    edges: [
      createEdge(mGetScene.id, 'sceneName', mSetActiveScene.id, 'value'),
      createEdge(mSetActiveScene.id, 'execOut', mFadeIn.id, 'execIn'),

      createEdge(mGuardMenu.id, 'onAllowed', mPlayBtn.id, 'execIn'),
      createEdge(mPlayBtn.id, 'onDown', mFadeOutPlay.id, 'execIn'),
      createEdge(mFadeOutPlay.id, 'onComplete', mGoGameplay.id, 'execIn')
    ],
    groups: [
      createVisualGroup({ title: 'Scene Init & Fade In', nodeIds: [mGetScene.id, mSetActiveScene.id, mFadeIn.id], collapsed: true }),
      createVisualGroup({ title: 'Main Menu Actions', nodeIds: [mGuardMenu.id, mPlayBtn.id, mFadeOutPlay.id, mGoGameplay.id], collapsed: true })
    ]
  });

  const gameOverSceneScript = createScriptTemplate({
    id: gameOverSceneScriptId,
    projectId,
    scriptId: 'gameOverSceneScript',
    type: 'component',
    localVariables: [
      { id: 'activeScene', name: 'activeScene', type: 'string', isExposed: true, defaultValue: 'gameOver' }
    ],
    nodes: [
      oGetScene, oSetActiveScene,
      mGuardOver, mRetryBtn, mRetryScene, mBackMenuBtn, mBackMenuScene
    ],
    edges: [
      createEdge(oGetScene.id, 'sceneName', oSetActiveScene.id, 'value'),
      createEdge(mGuardOver.id, 'onAllowed', mRetryBtn.id, 'execIn'),
      createEdge(mRetryBtn.id, 'onDown', mRetryScene.id, 'execIn'),
      createEdge(mGuardOver.id, 'onAllowed', mBackMenuBtn.id, 'execIn'),
      createEdge(mBackMenuBtn.id, 'onDown', mBackMenuScene.id, 'execIn')
    ],
    groups: [
      createVisualGroup({ title: 'Scene Init', nodeIds: [oGetScene.id, oSetActiveScene.id], collapsed: true }),
      createVisualGroup({
        title: 'Game Over Actions',
        nodeIds: [mGuardOver.id, mRetryBtn.id, mRetryScene.id, mBackMenuBtn.id, mBackMenuScene.id],
        collapsed: true
      })
    ]
  });

  const gGetScene = createNodeFromBlueprint('getCurrentScene', { position: { x: 48, y: 48 } });
  const gSetSceneVar = createNodeFromBlueprint('variableSet', {
    position: { x: 336, y: 48 },
    rootData: {
      execInMode: 'onSceneStart',
      scope: 'Local',
      variableId: 'currentScene',
      items: [{ variableId: 'currentScene', value: '', dataType: 'string' }]
    }
  });
  const gSetSceneLabel = createNodeFromBlueprint('setText', {
    position: { x: 624, y: 48 },
    addInputs: ['value'],
    values: { targetEntity: 'sceneLabel', value: 'Scene: {local(currentScene)}' }
  });
  const gSetPlaying = createNodeFromBlueprint('variableSet', {
    position: { x: 912, y: 48 },
    rootData: {
      scope: 'Global',
      variableId: 'gameState',
      items: [{ variableId: 'gameState', value: 'playing', dataType: 'string' }]
    },
    values: { value: 'playing' }
  });
  const gFadeIn = createNodeFromBlueprint('actionFadeScreen', {
    position: { x: 1200, y: 48 },
    values: { mode: 'fade_in', duration: 0.25, color: GREYBOX_COLORS.background }
  });

  const gGuardPlaying = createNodeFromBlueprint('stateMachineGuard', {
    position: { x: 336, y: 288 },
    rootData: {
      execInMode: 'onTick',
      valueModes: { state: 'variable' },
      variableBindings: { state: 'gameState' }
    },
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
    values: { layer: 'gameplayLayer', inputType: 'all', active: true }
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

  const gGuardPaused = createNodeFromBlueprint('stateMachineGuard', {
    position: { x: 336, y: 672 },
    rootData: {
      execInMode: 'onTick',
      valueModes: { state: 'variable' },
      variableBindings: { state: 'gameState' }
    },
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
    values: { layer: 'gameplayLayer', inputType: 'all', active: false }
  });
  const gResumeState = createNodeFromBlueprint('actionSetGameState', {
    position: { x: 1776, y: 672 },
    values: { action: 'resume' }
  });

  const gRestartBtn = createNodeFromBlueprint('mouseEntityInteract', {
    position: { x: 624, y: 960 },
    values: { targetEntity: 'btnRestart', useRaycast: true, useColliderBounds: false }
  });
  const gResumeBeforeRestart = createNodeFromBlueprint('actionSetGameState', {
    position: { x: 912, y: 960 },
    values: { action: 'resume' }
  });
  const gRestartScene = createNodeFromBlueprint('restartScene', { position: { x: 1200, y: 960 } });

  const gMenuBtn = createNodeFromBlueprint('mouseEntityInteract', {
    position: { x: 624, y: 1248 },
    values: { targetEntity: 'btnMenu', useRaycast: true, useColliderBounds: false }
  });
  const gResumeBeforeMenu = createNodeFromBlueprint('actionSetGameState', {
    position: { x: 912, y: 1248 },
    values: { action: 'resume' }
  });
  const gGoMainMenu = createNodeFromBlueprint('changeScene', {
    position: { x: 1200, y: 1248 },
    values: { sceneName: 'mainMenu' }
  });

  const gameplayFlowScript = createScriptTemplate({
    id: gameplayFlowScriptId,
    projectId,
    scriptId: 'gameplayFlowScript',
    type: 'component',
    localVariables: [
      { id: 'currentScene', name: 'currentScene', type: 'string', isExposed: true, defaultValue: '' }
    ],
    nodes: [
      gGetScene, gSetSceneVar, gSetSceneLabel, gSetPlaying, gFadeIn,
      gGuardPlaying, gPauseBtn, gSetPaused, gShowPauseLayer, gFreezeWorld, gPauseState,
      gGameOverBtn, gGoGameOver,
      gGuardPaused, gResumeBtn, gSetPlayingAgain, gHidePauseLayer, gUnfreezeWorld, gResumeState,
      gRestartBtn, gResumeBeforeRestart, gRestartScene,
      gMenuBtn, gResumeBeforeMenu, gGoMainMenu
    ],
    edges: [
      createEdge(gGetScene.id, 'sceneName', gSetSceneVar.id, 'value'),
      createEdge(gSetSceneVar.id, 'execOut', gSetSceneLabel.id, 'execIn'),
      createEdge(gSetSceneLabel.id, 'execOut', gSetPlaying.id, 'execIn'),
      createEdge(gSetPlaying.id, 'execOut', gFadeIn.id, 'execIn'),

      createEdge(gGuardPlaying.id, 'onAllowed', gPauseBtn.id, 'execIn'),
      createEdge(gPauseBtn.id, 'onDown', gSetPaused.id, 'execIn'),
      createEdge(gSetPaused.id, 'execOut', gShowPauseLayer.id, 'execIn'),
      createEdge(gShowPauseLayer.id, 'execOut', gFreezeWorld.id, 'execIn'),
      createEdge(gFreezeWorld.id, 'execOut', gPauseState.id, 'execIn'),

      createEdge(gGameOverBtn.id, 'onDown', gGoGameOver.id, 'execIn'),

      createEdge(gGuardPaused.id, 'onAllowed', gResumeBtn.id, 'execIn'),
      createEdge(gResumeBtn.id, 'onDown', gSetPlayingAgain.id, 'execIn'),
      createEdge(gSetPlayingAgain.id, 'execOut', gHidePauseLayer.id, 'execIn'),
      createEdge(gHidePauseLayer.id, 'execOut', gUnfreezeWorld.id, 'execIn'),
      createEdge(gUnfreezeWorld.id, 'execOut', gResumeState.id, 'execIn'),

      createEdge(gGuardPaused.id, 'onAllowed', gRestartBtn.id, 'execIn'),
      createEdge(gRestartBtn.id, 'onDown', gResumeBeforeRestart.id, 'execIn'),
      createEdge(gResumeBeforeRestart.id, 'execOut', gRestartScene.id, 'execIn'),

      createEdge(gGuardPaused.id, 'onAllowed', gMenuBtn.id, 'execIn'),
      createEdge(gMenuBtn.id, 'onDown', gResumeBeforeMenu.id, 'execIn'),
      createEdge(gResumeBeforeMenu.id, 'execOut', gGoMainMenu.id, 'execIn')
    ],
    groups: [
      createVisualGroup({ title: 'Gameplay Init', nodeIds: [gGetScene.id, gSetSceneVar.id, gSetSceneLabel.id, gSetPlaying.id, gFadeIn.id], collapsed: true }),
      createVisualGroup({
        title: 'Pause Trigger',
        nodeIds: [gGuardPlaying.id, gPauseBtn.id, gSetPaused.id, gShowPauseLayer.id, gFreezeWorld.id, gPauseState.id],
        collapsed: true
      }),
      createVisualGroup({ title: 'Game Over Trigger', nodeIds: [gGameOverBtn.id, gGoGameOver.id], collapsed: true }),
      createVisualGroup({
        title: 'Pause Overlay Actions',
        nodeIds: [
          gGuardPaused.id,
          gResumeBtn.id, gSetPlayingAgain.id, gHidePauseLayer.id, gUnfreezeWorld.id, gResumeState.id,
          gRestartBtn.id, gResumeBeforeRestart.id, gRestartScene.id,
          gMenuBtn.id, gResumeBeforeMenu.id, gGoMainMenu.id
        ],
        collapsed: true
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
      layersWorld: [{ id: 'layer_world_controller', scriptId: 'controllerLayer', zIndex: 0, visible: true, locked: false }],
      layersUI: [
        { id: 'layer_ui_menu_bg', scriptId: 'menuBgLayer', zIndex: -10, visible: true, locked: false },
        { id: 'layer_ui_menu', scriptId: 'menuLayer', zIndex: 0, visible: true, locked: false }
      ],
      entities: [
        createBackgroundEntity({ id: 'entMenuBg', scriptId: 'menuBg', type: 'ui', layerId: 'layer_ui_menu_bg' }),
        createShapeEntity({
          id: 'entMenuPanel',
          scriptId: 'menuPanel',
          type: 'ui',
          layerId: 'layer_ui_menu',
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
          layerId: 'layer_ui_menu',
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
        ...makeButton('btnPlay', 0, 20, 220, 56, GREYBOX_COLORS.player, 'Play', 'entMenuPanel', 'layer_ui_menu'),
        createShapeEntity({
          id: 'entMenuController',
          scriptId: 'menuController',
          type: 'world',
          layerId: 'layer_world_controller',
          x: 0,
          y: 0,
          width: 16,
          height: 16,
          visible: false,
          components: { ScriptController: { data: [{ assetId: menuSceneScriptId, active: true }] } }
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
      layersWorld: [
        { id: 'layer_world_bg', scriptId: 'bgLayer', zIndex: -10, visible: true, locked: false },
        { id: 'layer_world_gameplay', scriptId: 'gameplayLayer', zIndex: 0, visible: true, locked: false }
      ],
      layersUI: [
        { id: 'layer_ui_hud', scriptId: 'hudLayer', zIndex: 0, visible: true, locked: false },
        { id: 'layer_pause_overlay', scriptId: 'pauseLayer', zIndex: 10, active: false, visible: false, locked: false }
      ],
      entities: [
        createBackgroundEntity({ id: 'entGameplayBg', scriptId: 'gameplayBg', type: 'world', layerId: 'layer_world_bg' }),
        createShapeEntity({
          id: 'entPlayerBox',
          scriptId: 'playerBox',
          type: 'world',
          layerId: 'layer_world_gameplay',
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
          type: 'ui',
          layerId: 'layer_ui_hud',
          x: 0,
          y: 0,
          width: 16,
          height: 16,
          visible: false,
          components: { ScriptController: { data: [{ assetId: gameplayFlowScriptId, active: true }] } }
        }),
        createShapeEntity({
          id: 'entTopHudGroup',
          scriptId: 'topHudGroup',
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
          id: 'entSceneLabel',
          scriptId: 'sceneLabel',
          type: 'ui',
          layerId: 'layer_ui_hud',
          parentId: 'entTopHudGroup',
          x: -760,
          y: -476,
          width: 320,
          height: 36,
          value: 'Scene: gameplay',
          fontSize: 22,
          color: GREYBOX_COLORS.text,
          align: 'left'
        }),
        ...makeButton('btnPause', 680, -468, 140, 44, GREYBOX_COLORS.solid, 'Pause', 'entTopHudGroup', 'layer_ui_hud'),
        ...makeButton('btnGameOver', 840, -468, 140, 44, GREYBOX_COLORS.hazard, 'Game Over', 'entTopHudGroup', 'layer_ui_hud'),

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
      layersWorld: [{ id: 'layer_world_controller', scriptId: 'controllerLayer', zIndex: 0, visible: true, locked: false }],
      layersUI: [
        { id: 'layer_ui_gameover_bg', scriptId: 'gameOverBgLayer', zIndex: -10, visible: true, locked: false },
        { id: 'layer_ui_gameover', scriptId: 'gameOverLayer', zIndex: 0, visible: true, locked: false }
      ],
      entities: [
        createBackgroundEntity({ id: 'entGameOverBg', scriptId: 'gameOverBg', type: 'ui', layerId: 'layer_ui_gameover_bg' }),
        createShapeEntity({
          id: 'entGameOverPanel',
          scriptId: 'gameOverPanel',
          type: 'ui',
          layerId: 'layer_ui_gameover',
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
          layerId: 'layer_ui_gameover',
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
        ...makeButton('btnRetry', 0, 0, 220, 52, GREYBOX_COLORS.player, 'Retry', 'entGameOverPanel', 'layer_ui_gameover'),
        ...makeButton('btnBackMenu', 0, 72, 220, 52, GREYBOX_COLORS.solid, 'Main Menu', 'entGameOverPanel', 'layer_ui_gameover'),
        createShapeEntity({
          id: 'entGameOverController',
          scriptId: 'gameOverController',
          type: 'world',
          layerId: 'layer_world_controller',
          x: 0,
          y: 0,
          width: 16,
          height: 16,
          visible: false,
          components: { ScriptController: { data: [{ assetId: gameOverSceneScriptId, active: true }] } }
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
    scripts: [menuSceneScript, gameplayFlowScript, gameOverSceneScript],
    folders: []
  });
}
