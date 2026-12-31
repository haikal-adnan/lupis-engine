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

export function buildTopDownTemplate({ projectId, projectName, description = '' }) {
  const ts = Date.now();
  const townSceneId = 'scene_town_' + ts;
  const roomSceneId = 'scene_room_' + ts;
  const playerScriptId = 'script_topDownPlayer_' + ts;
  const townScriptId = 'script_townInteract_' + ts;
  const roomScriptId = 'script_roomInteract_' + ts;

  // --- Shared Player Script (attached in both town and room) ---
  const notDialogOpen = createNodeFromBlueprint('logicNot', {
    position: { x: 48, y: 48 },
    rootData: {
      valueModes: { value: 'variable' },
      variableBindings: { value: 'dialogOpen' }
    }
  });
  const branchCanMove = createNodeFromBlueprint('logicBranch', {
    position: { x: 336, y: 48 },
    rootData: { execInMode: 'onTick' }
  });
  const axis = createNodeFromBlueprint('calculateAxis2d', {
    position: { x: 624, y: 48 },
    values: { upKey: 'w', downKey: 's', rightKey: 'd', leftKey: 'a' }
  });
  const norm = createNodeFromBlueprint('vectorNormalize', {
    position: { x: 912, y: 192 },
    values: { x: 0, y: 0 }
  });
  const moveNode = createNodeFromBlueprint('moveAndSlide', {
    position: { x: 1200, y: 48 },
    values: { targetEntity: 'self', velocityX: 0, velocityY: 0, oneWayTag: '' }
  });

  const camInit = createNodeFromBlueprint('actionCameraFollow', {
    position: { x: 48, y: 432 },
    rootData: { execInMode: 'onSceneStart' },
    values: { targetEntity: 'player', smoothSpeed: 0.12, offsetX: 0, offsetY: 0 }
  });
  const fadeInInit = createNodeFromBlueprint('actionFadeScreen', {
    position: { x: 336, y: 432 },
    values: { mode: 'fade_in', duration: 0.25, color: GREYBOX_COLORS.background }
  });

  const playerScript = createScriptTemplate({
    id: playerScriptId,
    projectId,
    scriptId: 'topDownPlayerScript',
    type: 'component',
    localVariables: [],
    nodes: [axis, notDialogOpen, branchCanMove, norm, moveNode, camInit, fadeInInit],
    edges: [
      createEdge(notDialogOpen.id, 'result', branchCanMove.id, 'condition'),
      createEdge(branchCanMove.id, 'onTrue', axis.id, 'execIn'),
      createEdge(axis.id, 'execOut', moveNode.id, 'execIn'),
      createEdge(axis.id, 'axisX', norm.id, 'x'),
      createEdge(axis.id, 'axisY', norm.id, 'y'),
      createEdge(norm.id, 'x', moveNode.id, 'velocityX', { type: 'multiply', value: 260 }),
      createEdge(norm.id, 'y', moveNode.id, 'velocityY', { type: 'multiply', value: 260 }),
      createEdge(camInit.id, 'execOut', fadeInInit.id, 'execIn')
    ],
    groups: [
      createVisualGroup({ title: '8-Way Movement', nodeIds: [axis.id, notDialogOpen.id, branchCanMove.id, norm.id, moveNode.id], collapsed: true }),
      createVisualGroup({ title: 'Camera & Fade In', nodeIds: [camInit.id, fadeInInit.id], collapsed: true })
    ]
  });

  // --- Town Interaction Script (NPC dialog, chest key, locked door) ---
  const npcTrigger = createNodeFromBlueprint('triggerZone', {
    position: { x: 48, y: 48 },
    rootData: { execInMode: 'onTick' },
    values: { targetEntity: 'player', tag: 'Npc' }
  });
  const setNearNpc = createNodeFromBlueprint('variableSet', {
    position: { x: 336, y: 48 },
    rootData: {
      scope: 'Global',
      variableId: 'nearTarget',
      items: [{ variableId: 'nearTarget', value: 'npc', dataType: 'string' }]
    },
    values: { value: 'npc' }
  });
  const showNpcPrompt = createNodeFromBlueprint('setText', {
    position: { x: 624, y: 48 },
    addInputs: ['value'],
    values: { targetEntity: 'promptText', value: '[E] Talk' }
  });
  const clearNearNpc = createNodeFromBlueprint('variableSet', {
    position: { x: 336, y: 216 },
    rootData: {
      scope: 'Global',
      variableId: 'nearTarget',
      items: [{ variableId: 'nearTarget', value: '', dataType: 'string' }]
    },
    values: { value: '' }
  });
  const hideNpcPrompt = createNodeFromBlueprint('setText', {
    position: { x: 624, y: 216 },
    addInputs: ['value'],
    values: { targetEntity: 'promptText', value: '' }
  });

  const keyTalk = createNodeFromBlueprint('getKeyState', { position: { x: 48, y: 384 }, values: { key: 'e', mode: 'justPressed' } });
  const cmpNearNpc = createNodeFromBlueprint('logicCompare', {
    position: { x: 48, y: 528 },
    rootData: { valueModes: { a: 'variable' }, variableBindings: { a: 'nearTarget' } },
    values: { a: '', b: 'npc', compare: 'equal' }
  });
  const andTalk = createNodeFromBlueprint('logicAnd', { position: { x: 336, y: 504 } });
  const branchTalk = createNodeFromBlueprint('logicBranch', { position: { x: 624, y: 384 }, rootData: { execInMode: 'onTick' } });
  const branchToggleDialog = createNodeFromBlueprint('logicBranch', {
    position: { x: 912, y: 384 },
    rootData: { valueModes: { condition: 'variable' }, variableBindings: { condition: 'dialogOpen' } }
  });
  const setDialogClosed = createNodeFromBlueprint('variableSet', {
    position: { x: 1200, y: 384 },
    rootData: {
      scope: 'Global',
      variableId: 'dialogOpen',
      items: [{ variableId: 'dialogOpen', value: false, dataType: 'boolean' }]
    },
    values: { value: false }
  });
  const hideDialogLayer = createNodeFromBlueprint('setLayer', {
    position: { x: 1488, y: 384 },
    addInputs: ['visible', 'active'],
    values: { targetLayer: 'dialogLayer', visible: false, active: false }
  });
  const setDialogOpen = createNodeFromBlueprint('variableSet', {
    position: { x: 1200, y: 576 },
    rootData: {
      scope: 'Global',
      variableId: 'dialogOpen',
      items: [{ variableId: 'dialogOpen', value: true, dataType: 'boolean' }]
    },
    values: { value: true }
  });
  const showDialogLayer = createNodeFromBlueprint('setLayer', {
    position: { x: 1488, y: 576 },
    addInputs: ['visible', 'active'],
    values: { targetLayer: 'dialogLayer', visible: true, active: true }
  });
  const setSpeakerElder = createNodeFromBlueprint('setText', {
    position: { x: 1776, y: 576 },
    addInputs: ['value'],
    values: { targetEntity: 'speakerText', value: 'Elder' }
  });
  const branchNpcLine = createNodeFromBlueprint('logicBranch', {
    position: { x: 2064, y: 576 },
    rootData: { valueModes: { condition: 'variable' }, variableBindings: { condition: 'hasKey' } }
  });
  const typeAfterKey = createNodeFromBlueprint('logicTypewriter', {
    position: { x: 2352, y: 576 },
    values: { targetEntity: 'dialogText', text: 'You found the key! Enter the north door.', speed: 45 }
  });
  const typeBeforeKey = createNodeFromBlueprint('logicTypewriter', {
    position: { x: 2352, y: 792 },
    values: { targetEntity: 'dialogText', text: 'Open the chest to get the key for the north door.', speed: 45 }
  });

  // Chest interaction
  const chestTrigger = createNodeFromBlueprint('triggerZone', {
    position: { x: 48, y: 1008 },
    rootData: { execInMode: 'onTick' },
    values: { targetEntity: 'player', tag: 'Chest' }
  });
  const setNearChest = createNodeFromBlueprint('variableSet', {
    position: { x: 336, y: 1008 },
    rootData: {
      scope: 'Global',
      variableId: 'nearTarget',
      items: [{ variableId: 'nearTarget', value: 'chest', dataType: 'string' }]
    },
    values: { value: 'chest' }
  });
  const branchChestPrompt = createNodeFromBlueprint('logicBranch', {
    position: { x: 624, y: 1008 },
    rootData: { valueModes: { condition: 'variable' }, variableBindings: { condition: 'hasKey' } }
  });
  const hideChestOpenedPrompt = createNodeFromBlueprint('setText', {
    position: { x: 912, y: 1008 },
    addInputs: ['value'],
    values: { targetEntity: 'promptText', value: '' }
  });
  const showChestPrompt = createNodeFromBlueprint('setText', {
    position: { x: 912, y: 1176 },
    addInputs: ['value'],
    values: { targetEntity: 'promptText', value: '[E] Open Chest' }
  });
  const clearNearChest = createNodeFromBlueprint('variableSet', {
    position: { x: 336, y: 1344 },
    rootData: {
      scope: 'Global',
      variableId: 'nearTarget',
      items: [{ variableId: 'nearTarget', value: '', dataType: 'string' }]
    },
    values: { value: '' }
  });
  const hideChestPrompt = createNodeFromBlueprint('setText', {
    position: { x: 624, y: 1344 },
    addInputs: ['value'],
    values: { targetEntity: 'promptText', value: '' }
  });

  const keyOpen = createNodeFromBlueprint('getKeyState', { position: { x: 48, y: 1512 }, values: { key: 'e', mode: 'justPressed' } });
  const cmpNearChest = createNodeFromBlueprint('logicCompare', {
    position: { x: 48, y: 1656 },
    rootData: { valueModes: { a: 'variable' }, variableBindings: { a: 'nearTarget' } },
    values: { a: '', b: 'chest', compare: 'equal' }
  });
  const notHasKey = createNodeFromBlueprint('logicNot', {
    position: { x: 48, y: 1824 },
    rootData: { valueModes: { value: 'variable' }, variableBindings: { value: 'hasKey' } }
  });
  const andChest1 = createNodeFromBlueprint('logicAnd', { position: { x: 336, y: 1608 } });
  const andChest2 = createNodeFromBlueprint('logicAnd', { position: { x: 624, y: 1704 } });
  const branchChest = createNodeFromBlueprint('logicBranch', { position: { x: 912, y: 1512 }, rootData: { execInMode: 'onTick' } });
  const setHasKey = createNodeFromBlueprint('variableSet', {
    position: { x: 1200, y: 1512 },
    rootData: {
      scope: 'Global',
      variableId: 'hasKey',
      items: [{ variableId: 'hasKey', value: true, dataType: 'boolean' }]
    },
    values: { value: true }
  });
  const tintChest = createNodeFromBlueprint('setShape', {
    position: { x: 1488, y: 1512 },
    addInputs: ['color'],
    values: { targetEntity: 'chestKey', color: '#94a3b8' }
  });
  const tintDoor = createNodeFromBlueprint('setShape', {
    position: { x: 1776, y: 1512 },
    addInputs: ['color'],
    values: { targetEntity: 'doorToRoom', color: GREYBOX_COLORS.goal }
  });
  const updateObjKey = createNodeFromBlueprint('setText', {
    position: { x: 2064, y: 1512 },
    addInputs: ['value'],
    values: { targetEntity: 'objectiveText', value: 'Objective: Enter the north door' }
  });
  const clearChestPrompt = createNodeFromBlueprint('setText', {
    position: { x: 2352, y: 1512 },
    addInputs: ['value'],
    values: { targetEntity: 'promptText', value: '' }
  });
  const notifyKey = createNodeFromBlueprint('uiNotification', {
    position: { x: 2640, y: 1512 },
    values: { source: 'RPG', message: 'Key found! North door unlocked' }
  });

  // Door transition
  const doorTrigger = createNodeFromBlueprint('triggerZone', {
    position: { x: 48, y: 1992 },
    rootData: { execInMode: 'onTick' },
    values: { targetEntity: 'player', tag: 'Door' }
  });
  const setNearDoor = createNodeFromBlueprint('variableSet', {
    position: { x: 336, y: 1992 },
    rootData: {
      scope: 'Global',
      variableId: 'nearTarget',
      items: [{ variableId: 'nearTarget', value: 'door', dataType: 'string' }]
    },
    values: { value: 'door' }
  });
  const branchDoorPrompt = createNodeFromBlueprint('logicBranch', {
    position: { x: 624, y: 1992 },
    rootData: { valueModes: { condition: 'variable' }, variableBindings: { condition: 'hasKey' } }
  });
  const showEnterPrompt = createNodeFromBlueprint('setText', {
    position: { x: 912, y: 1992 },
    addInputs: ['value'],
    values: { targetEntity: 'promptText', value: '[E] Enter Room' }
  });
  const showLockedPrompt = createNodeFromBlueprint('setText', {
    position: { x: 912, y: 2160 },
    addInputs: ['value'],
    values: { targetEntity: 'promptText', value: 'Locked: Need Key' }
  });
  const clearNearDoor = createNodeFromBlueprint('variableSet', {
    position: { x: 336, y: 2328 },
    rootData: {
      scope: 'Global',
      variableId: 'nearTarget',
      items: [{ variableId: 'nearTarget', value: '', dataType: 'string' }]
    },
    values: { value: '' }
  });
  const hideDoorPrompt = createNodeFromBlueprint('setText', {
    position: { x: 624, y: 2328 },
    addInputs: ['value'],
    values: { targetEntity: 'promptText', value: '' }
  });

  const keyEnter = createNodeFromBlueprint('getKeyState', { position: { x: 48, y: 2496 }, values: { key: 'e', mode: 'justPressed' } });
  const cmpNearDoor = createNodeFromBlueprint('logicCompare', {
    position: { x: 48, y: 2640 },
    rootData: { valueModes: { a: 'variable' }, variableBindings: { a: 'nearTarget' } },
    values: { a: '', b: 'door', compare: 'equal' }
  });
  const andEnter = createNodeFromBlueprint('logicAnd', { position: { x: 336, y: 2616 } });
  const branchEnterDoor = createNodeFromBlueprint('logicBranch', { position: { x: 624, y: 2496 }, rootData: { execInMode: 'onTick' } });
  const branchHasKeyDoor = createNodeFromBlueprint('logicBranch', {
    position: { x: 912, y: 2496 },
    rootData: { valueModes: { condition: 'variable' }, variableBindings: { condition: 'hasKey' } }
  });
  const clearNearEnter = createNodeFromBlueprint('variableSet', {
    position: { x: 1200, y: 2496 },
    rootData: {
      scope: 'Global',
      variableId: 'nearTarget',
      items: [{ variableId: 'nearTarget', value: '', dataType: 'string' }]
    },
    values: { value: '' }
  });
  const fadeOutTown = createNodeFromBlueprint('actionFadeScreen', {
    position: { x: 1488, y: 2496 },
    values: { mode: 'fade_out', duration: 0.2, color: GREYBOX_COLORS.background }
  });
  const goRoom = createNodeFromBlueprint('changeScene', {
    position: { x: 1776, y: 2496 },
    values: { sceneName: 'room' }
  });

  const townScript = createScriptTemplate({
    id: townScriptId,
    projectId,
    scriptId: 'townInteractScript',
    type: 'component',
    localVariables: [],
    nodes: [
      npcTrigger, setNearNpc, showNpcPrompt, clearNearNpc, hideNpcPrompt,
      keyTalk, cmpNearNpc, andTalk, branchTalk, branchToggleDialog,
      setDialogClosed, hideDialogLayer,
      setDialogOpen, showDialogLayer, setSpeakerElder, branchNpcLine, typeAfterKey, typeBeforeKey,

      chestTrigger, setNearChest, branchChestPrompt, hideChestOpenedPrompt, showChestPrompt, clearNearChest, hideChestPrompt,
      keyOpen, cmpNearChest, notHasKey, andChest1, andChest2, branchChest,
      setHasKey, tintChest, tintDoor, updateObjKey, clearChestPrompt, notifyKey,

      doorTrigger, setNearDoor, branchDoorPrompt, showEnterPrompt, showLockedPrompt, clearNearDoor, hideDoorPrompt,
      keyEnter, cmpNearDoor, andEnter, branchEnterDoor, branchHasKeyDoor, clearNearEnter, fadeOutTown, goRoom
    ],
    edges: [
      createEdge(npcTrigger.id, 'onEnter', setNearNpc.id, 'execIn'),
      createEdge(setNearNpc.id, 'execOut', showNpcPrompt.id, 'execIn'),
      createEdge(npcTrigger.id, 'onExit', clearNearNpc.id, 'execIn'),
      createEdge(clearNearNpc.id, 'execOut', hideNpcPrompt.id, 'execIn'),
      createEdge(keyTalk.id, 'isDown', andTalk.id, 'v0'),
      createEdge(cmpNearNpc.id, 'result', andTalk.id, 'v1'),
      createEdge(andTalk.id, 'result', branchTalk.id, 'condition'),
      createEdge(branchTalk.id, 'onTrue', branchToggleDialog.id, 'execIn'),
      createEdge(branchToggleDialog.id, 'onTrue', setDialogClosed.id, 'execIn'),
      createEdge(setDialogClosed.id, 'execOut', hideDialogLayer.id, 'execIn'),
      createEdge(branchToggleDialog.id, 'onFalse', setDialogOpen.id, 'execIn'),
      createEdge(setDialogOpen.id, 'execOut', showDialogLayer.id, 'execIn'),
      createEdge(showDialogLayer.id, 'execOut', setSpeakerElder.id, 'execIn'),
      createEdge(setSpeakerElder.id, 'execOut', branchNpcLine.id, 'execIn'),
      createEdge(branchNpcLine.id, 'onTrue', typeAfterKey.id, 'execIn'),
      createEdge(branchNpcLine.id, 'onFalse', typeBeforeKey.id, 'execIn'),

      createEdge(chestTrigger.id, 'onEnter', setNearChest.id, 'execIn'),
      createEdge(setNearChest.id, 'execOut', branchChestPrompt.id, 'execIn'),
      createEdge(branchChestPrompt.id, 'onTrue', hideChestOpenedPrompt.id, 'execIn'),
      createEdge(branchChestPrompt.id, 'onFalse', showChestPrompt.id, 'execIn'),
      createEdge(chestTrigger.id, 'onExit', clearNearChest.id, 'execIn'),
      createEdge(clearNearChest.id, 'execOut', hideChestPrompt.id, 'execIn'),
      createEdge(keyOpen.id, 'isDown', andChest1.id, 'v0'),
      createEdge(cmpNearChest.id, 'result', andChest1.id, 'v1'),
      createEdge(andChest1.id, 'result', andChest2.id, 'v0'),
      createEdge(notHasKey.id, 'result', andChest2.id, 'v1'),
      createEdge(andChest2.id, 'result', branchChest.id, 'condition'),
      createEdge(branchChest.id, 'onTrue', setHasKey.id, 'execIn'),
      createEdge(setHasKey.id, 'execOut', tintChest.id, 'execIn'),
      createEdge(tintChest.id, 'execOut', tintDoor.id, 'execIn'),
      createEdge(tintDoor.id, 'execOut', updateObjKey.id, 'execIn'),
      createEdge(updateObjKey.id, 'execOut', clearChestPrompt.id, 'execIn'),
      createEdge(clearChestPrompt.id, 'execOut', notifyKey.id, 'execIn'),

      createEdge(doorTrigger.id, 'onEnter', setNearDoor.id, 'execIn'),
      createEdge(setNearDoor.id, 'execOut', branchDoorPrompt.id, 'execIn'),
      createEdge(branchDoorPrompt.id, 'onTrue', showEnterPrompt.id, 'execIn'),
      createEdge(branchDoorPrompt.id, 'onFalse', showLockedPrompt.id, 'execIn'),
      createEdge(doorTrigger.id, 'onExit', clearNearDoor.id, 'execIn'),
      createEdge(clearNearDoor.id, 'execOut', hideDoorPrompt.id, 'execIn'),
      createEdge(keyEnter.id, 'isDown', andEnter.id, 'v0'),
      createEdge(cmpNearDoor.id, 'result', andEnter.id, 'v1'),
      createEdge(andEnter.id, 'result', branchEnterDoor.id, 'condition'),
      createEdge(branchEnterDoor.id, 'onTrue', branchHasKeyDoor.id, 'execIn'),
      createEdge(branchHasKeyDoor.id, 'onTrue', clearNearEnter.id, 'execIn'),
      createEdge(clearNearEnter.id, 'execOut', fadeOutTown.id, 'execIn'),
      createEdge(fadeOutTown.id, 'onComplete', goRoom.id, 'execIn')
    ],
    groups: [
      createVisualGroup({
        title: 'NPC Dialog',
        nodeIds: [
          npcTrigger.id, setNearNpc.id, showNpcPrompt.id, clearNearNpc.id, hideNpcPrompt.id,
          keyTalk.id, cmpNearNpc.id, andTalk.id, branchTalk.id, branchToggleDialog.id,
          setDialogClosed.id, hideDialogLayer.id,
          setDialogOpen.id, showDialogLayer.id, setSpeakerElder.id, branchNpcLine.id, typeAfterKey.id, typeBeforeKey.id
        ],
        collapsed: true
      }),
      createVisualGroup({
        title: 'Chest & Key Quest',
        nodeIds: [
          chestTrigger.id, setNearChest.id, branchChestPrompt.id, hideChestOpenedPrompt.id, showChestPrompt.id, clearNearChest.id, hideChestPrompt.id,
          keyOpen.id, cmpNearChest.id, notHasKey.id, andChest1.id, andChest2.id, branchChest.id,
          setHasKey.id, tintChest.id, tintDoor.id, updateObjKey.id, clearChestPrompt.id, notifyKey.id
        ],
        collapsed: true
      }),
      createVisualGroup({
        title: 'Door to Room',
        nodeIds: [
          doorTrigger.id, setNearDoor.id, branchDoorPrompt.id, showEnterPrompt.id, showLockedPrompt.id, clearNearDoor.id, hideDoorPrompt.id,
          keyEnter.id, cmpNearDoor.id, andEnter.id, branchEnterDoor.id, branchHasKeyDoor.id, clearNearEnter.id, fadeOutTown.id, goRoom.id
        ],
        collapsed: true
      })
    ]
  });

  // --- Room Interaction Script (shrine goal + return door) ---
  const roomResetNear = createNodeFromBlueprint('variableSet', {
    position: { x: 48, y: 48 },
    rootData: {
      execInMode: 'onSceneStart',
      scope: 'Global',
      variableId: 'nearTarget',
      items: [{ variableId: 'nearTarget', value: '', dataType: 'string' }]
    },
    values: { value: '' }
  });
  const roomObjInit = createNodeFromBlueprint('setText', {
    position: { x: 336, y: 48 },
    addInputs: ['value'],
    values: { targetEntity: 'objectiveText', value: 'Objective: Touch the shrine' }
  });
  const shrineTrigger = createNodeFromBlueprint('triggerZone', {
    position: { x: 48, y: 216 },
    rootData: { execInMode: 'onTick' },
    values: { targetEntity: 'player', tag: 'Shrine' }
  });
  const setGoal = createNodeFromBlueprint('variableSet', {
    position: { x: 336, y: 216 },
    rootData: {
      scope: 'Global',
      variableId: 'goalReached',
      items: [{ variableId: 'goalReached', value: true, dataType: 'boolean' }]
    },
    values: { value: true }
  });
  const tintShrine = createNodeFromBlueprint('setShape', {
    position: { x: 624, y: 216 },
    addInputs: ['color'],
    values: { targetEntity: 'shrineGoal', color: GREYBOX_COLORS.collectible }
  });
  const updateShrineObj = createNodeFromBlueprint('setText', {
    position: { x: 912, y: 216 },
    addInputs: ['value'],
    values: { targetEntity: 'objectiveText', value: 'Quest Complete!' }
  });
  const notifyGoal = createNodeFromBlueprint('uiNotification', {
    position: { x: 1200, y: 216 },
    values: { source: 'RPG', message: 'Quest Complete!' }
  });

  const exitTrigger = createNodeFromBlueprint('triggerZone', {
    position: { x: 48, y: 480 },
    rootData: { execInMode: 'onTick' },
    values: { targetEntity: 'player', tag: 'Door' }
  });
  const setNearExit = createNodeFromBlueprint('variableSet', {
    position: { x: 336, y: 480 },
    rootData: {
      scope: 'Global',
      variableId: 'nearTarget',
      items: [{ variableId: 'nearTarget', value: 'exit', dataType: 'string' }]
    },
    values: { value: 'exit' }
  });
  const showExitPrompt = createNodeFromBlueprint('setText', {
    position: { x: 624, y: 480 },
    addInputs: ['value'],
    values: { targetEntity: 'promptText', value: '[E] Return to Town' }
  });
  const clearNearExit = createNodeFromBlueprint('variableSet', {
    position: { x: 336, y: 648 },
    rootData: {
      scope: 'Global',
      variableId: 'nearTarget',
      items: [{ variableId: 'nearTarget', value: '', dataType: 'string' }]
    },
    values: { value: '' }
  });
  const hideExitPrompt = createNodeFromBlueprint('setText', {
    position: { x: 624, y: 648 },
    addInputs: ['value'],
    values: { targetEntity: 'promptText', value: '' }
  });

  const keyExit = createNodeFromBlueprint('getKeyState', { position: { x: 48, y: 816 }, values: { key: 'e', mode: 'justPressed' } });
  const cmpNearExit = createNodeFromBlueprint('logicCompare', {
    position: { x: 48, y: 960 },
    rootData: { valueModes: { a: 'variable' }, variableBindings: { a: 'nearTarget' } },
    values: { a: '', b: 'exit', compare: 'equal' }
  });
  const andExit = createNodeFromBlueprint('logicAnd', { position: { x: 336, y: 936 } });
  const branchExit = createNodeFromBlueprint('logicBranch', { position: { x: 624, y: 816 }, rootData: { execInMode: 'onTick' } });
  const clearNearBack = createNodeFromBlueprint('variableSet', {
    position: { x: 912, y: 816 },
    rootData: {
      scope: 'Global',
      variableId: 'nearTarget',
      items: [{ variableId: 'nearTarget', value: '', dataType: 'string' }]
    },
    values: { value: '' }
  });
  const fadeOutRoom = createNodeFromBlueprint('actionFadeScreen', {
    position: { x: 1200, y: 816 },
    values: { mode: 'fade_out', duration: 0.2, color: GREYBOX_COLORS.background }
  });
  const goTown = createNodeFromBlueprint('changeScene', {
    position: { x: 1488, y: 816 },
    values: { sceneName: 'town' }
  });

  const roomScript = createScriptTemplate({
    id: roomScriptId,
    projectId,
    scriptId: 'roomInteractScript',
    type: 'component',
    localVariables: [],
    nodes: [
      roomResetNear, roomObjInit,
      shrineTrigger, setGoal, tintShrine, updateShrineObj, notifyGoal,
      exitTrigger, setNearExit, showExitPrompt, clearNearExit, hideExitPrompt,
      keyExit, cmpNearExit, andExit, branchExit, clearNearBack, fadeOutRoom, goTown
    ],
    edges: [
      createEdge(roomResetNear.id, 'execOut', roomObjInit.id, 'execIn'),
      createEdge(shrineTrigger.id, 'onEnter', setGoal.id, 'execIn'),
      createEdge(setGoal.id, 'execOut', tintShrine.id, 'execIn'),
      createEdge(tintShrine.id, 'execOut', updateShrineObj.id, 'execIn'),
      createEdge(updateShrineObj.id, 'execOut', notifyGoal.id, 'execIn'),

      createEdge(exitTrigger.id, 'onEnter', setNearExit.id, 'execIn'),
      createEdge(setNearExit.id, 'execOut', showExitPrompt.id, 'execIn'),
      createEdge(exitTrigger.id, 'onExit', clearNearExit.id, 'execIn'),
      createEdge(clearNearExit.id, 'execOut', hideExitPrompt.id, 'execIn'),
      createEdge(keyExit.id, 'isDown', andExit.id, 'v0'),
      createEdge(cmpNearExit.id, 'result', andExit.id, 'v1'),
      createEdge(andExit.id, 'result', branchExit.id, 'condition'),
      createEdge(branchExit.id, 'onTrue', clearNearBack.id, 'execIn'),
      createEdge(clearNearBack.id, 'execOut', fadeOutRoom.id, 'execIn'),
      createEdge(fadeOutRoom.id, 'onComplete', goTown.id, 'execIn')
    ],
    groups: [
      createVisualGroup({ title: 'Room Init & Shrine', nodeIds: [roomResetNear.id, roomObjInit.id, shrineTrigger.id, setGoal.id, tintShrine.id, updateShrineObj.id, notifyGoal.id], collapsed: true }),
      createVisualGroup({
        title: 'Return to Town',
        nodeIds: [
          exitTrigger.id, setNearExit.id, showExitPrompt.id, clearNearExit.id, hideExitPrompt.id,
          keyExit.id, cmpNearExit.id, andExit.id, branchExit.id, clearNearBack.id, fadeOutRoom.id, goTown.id
        ],
        collapsed: true
      })
    ]
  });

  // --- Shared Entity Helpers ---
  const makeSolid = (id, sId, layerId, parentId, x, y, width, height, color = GREYBOX_COLORS.solid) =>
    createShapeEntity({
      id,
      scriptId: sId,
      type: 'world',
      layerId,
      parentId,
      x,
      y,
      width,
      height,
      color,
      tags: ['Solid'],
      components: { Collider: { data: [{ type: 'solid', width, height, enabled: true }] } }
    });

  const makePlayer = (x, y) =>
    createShapeEntity({
      id: 'entPlayer',
      scriptId: 'player',
      type: 'world',
      layerId: 'layer_world_actors',
      shapeType: 'circle',
      x,
      y,
      width: 44,
      height: 44,
      zIndex: 2,
      color: GREYBOX_COLORS.player,
      tags: ['Player'],
      components: {
        Physics: { enabled: true, motionMode: 'topdown', type: 'dynamic', gravityScale: 0, drag: 6 },
        Collider: { data: [{ type: 'solid', width: 44, height: 44, enabled: true }] },
        ScriptController: { data: [{ assetId: playerScriptId, active: true }] }
      }
    });

  const makeHud = (objectiveDefault) => [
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
      width: 640,
      height: 32,
      value: 'WASD: Move | E: Interact / Talk',
      fontSize: 18,
      color: GREYBOX_COLORS.text,
      align: 'center'
    }),
    createTextEntity({
      id: 'entObjectiveText',
      scriptId: 'objectiveText',
      type: 'ui',
      layerId: 'layer_ui_hud',
      parentId: 'entHudGroup',
      x: -660,
      y: -492,
      width: 480,
      height: 32,
      value: objectiveDefault,
      fontSize: 18,
      color: GREYBOX_COLORS.text,
      align: 'left'
    }),
    createTextEntity({
      id: 'entPromptText',
      scriptId: 'promptText',
      type: 'ui',
      layerId: 'layer_ui_hud',
      parentId: 'entHudGroup',
      x: 0,
      y: 444,
      width: 360,
      height: 32,
      value: '',
      fontSize: 20,
      color: GREYBOX_COLORS.player,
      align: 'center'
    })
  ];

  // --- Scene 1: Town ---
  const townEntities = [
    createBackgroundEntity({ id: 'entTownBg', scriptId: 'townBg', type: 'world', layerId: 'layer_world_bg' }),
    createShapeEntity({
      id: 'entTownController',
      scriptId: 'townController',
      type: 'world',
      layerId: 'layer_world_actors',
      x: 0,
      y: 0,
      width: 16,
      height: 16,
      opacity: 0,
      fillOpacity: 0,
      visible: true,
      components: { ScriptController: { data: [{ assetId: townScriptId, active: true }] } }
    }),
    makePlayer(960, 620),
    createShapeEntity({
      id: 'entTownWalls',
      scriptId: 'townWalls',
      type: 'world',
      layerId: 'layer_world_map',
      x: 0,
      y: 0,
      width: 16,
      height: 16,
      opacity: 0,
      fillOpacity: 0
    }),
    makeSolid('entWallTop', 'wallTop', 'layer_world_map', 'entTownWalls', 960, 140, 1280, 32),
    makeSolid('entWallBottom', 'wallBottom', 'layer_world_map', 'entTownWalls', 960, 940, 1280, 32),
    makeSolid('entWallLeft', 'wallLeft', 'layer_world_map', 'entTownWalls', 320, 540, 32, 832),
    makeSolid('entWallRight', 'wallRight', 'layer_world_map', 'entTownWalls', 1600, 540, 32, 832),
    makeSolid('entHouseLeft', 'houseLeft', 'layer_world_map', 'entTownWalls', 620, 380, 260, 160, '#94a3b8'),
    makeSolid('entHouseRight', 'houseRight', 'layer_world_map', 'entTownWalls', 1300, 380, 260, 160, '#94a3b8'),
    createShapeEntity({
      id: 'entDoorToRoom',
      scriptId: 'doorToRoom',
      type: 'world',
      layerId: 'layer_world_props',
      x: 960,
      y: 184,
      width: 96,
      height: 56,
      zIndex: 1,
      color: GREYBOX_COLORS.hazard,
      tags: ['Door'],
      components: { Collider: { data: [{ type: 'trigger', width: 120, height: 96, enabled: true }] } }
    }),
    createTextEntity({
      id: 'entDoorLabel',
      scriptId: 'doorLabel',
      type: 'world',
      layerId: 'layer_world_props',
      parentId: 'entDoorToRoom',
      x: 0,
      y: 0,
      width: 92,
      height: 28,
      zIndex: 2,
      value: 'ROOM',
      fontSize: 16,
      color: GREYBOX_COLORS.textOnAccent,
      align: 'center',
      alignLine: 'middle'
    }),
    createShapeEntity({
      id: 'entNpcElder',
      scriptId: 'npcElder',
      type: 'world',
      layerId: 'layer_world_props',
      shapeType: 'circle',
      x: 780,
      y: 620,
      width: 44,
      height: 44,
      zIndex: 1,
      color: GREYBOX_COLORS.goal,
      tags: ['Npc'],
      components: { Collider: { data: [{ type: 'trigger', width: 120, height: 120, enabled: true }] } }
    }),
    createTextEntity({
      id: 'entNpcLabel',
      scriptId: 'npcLabel',
      type: 'world',
      layerId: 'layer_world_props',
      parentId: 'entNpcElder',
      x: 0,
      y: -40,
      width: 96,
      height: 24,
      value: 'Elder',
      fontSize: 16,
      color: GREYBOX_COLORS.text,
      align: 'center'
    }),
    createShapeEntity({
      id: 'entChestKey',
      scriptId: 'chestKey',
      type: 'world',
      layerId: 'layer_world_props',
      x: 1320,
      y: 720,
      width: 52,
      height: 40,
      zIndex: 1,
      color: GREYBOX_COLORS.collectible,
      tags: ['Chest'],
      components: { Collider: { data: [{ type: 'trigger', width: 120, height: 120, enabled: true }] } }
    }),
    createTextEntity({
      id: 'entChestLabel',
      scriptId: 'chestLabel',
      type: 'world',
      layerId: 'layer_world_props',
      parentId: 'entChestKey',
      x: 0,
      y: -36,
      width: 96,
      height: 24,
      value: 'Chest',
      fontSize: 16,
      color: GREYBOX_COLORS.text,
      align: 'center'
    }),
    ...makeHud('Objective: Talk to Elder & find key'),
    createShapeEntity({
      id: 'entDialogBox',
      scriptId: 'dialogBox',
      type: 'ui',
      layerId: 'layer_ui_dialog',
      x: 0,
      y: 356,
      width: 1120,
      height: 180,
      zIndex: 1,
      color: GREYBOX_COLORS.uiPanel,
      outlineWidth: 2,
      outlineColor: GREYBOX_COLORS.uiOutline
    }),
    createTextEntity({
      id: 'entSpeakerText',
      scriptId: 'speakerText',
      type: 'ui',
      layerId: 'layer_ui_dialog',
      parentId: 'entDialogBox',
      x: -420,
      y: -52,
      width: 220,
      height: 32,
      zIndex: 2,
      value: 'Elder',
      fontSize: 20,
      color: GREYBOX_COLORS.goal,
      align: 'left'
    }),
    createTextEntity({
      id: 'entDialogText',
      scriptId: 'dialogText',
      type: 'ui',
      layerId: 'layer_ui_dialog',
      parentId: 'entDialogBox',
      x: 0,
      y: 6,
      width: 1040,
      height: 76,
      zIndex: 2,
      value: '',
      fontSize: 20,
      color: GREYBOX_COLORS.text,
      maxLine: 2,
      align: 'left'
    }),
    createTextEntity({
      id: 'entDialogHint',
      scriptId: 'dialogHint',
      type: 'ui',
      layerId: 'layer_ui_dialog',
      parentId: 'entDialogBox',
      x: 420,
      y: 60,
      width: 200,
      height: 24,
      zIndex: 2,
      value: '[E] Close',
      fontSize: 16,
      color: GREYBOX_COLORS.solid,
      align: 'right'
    })
  ];

  const townScene = createSceneTemplate(
    {
      id: townSceneId,
      scriptId: 'town',
      settings: { backgroundColor: GREYBOX_COLORS.background },
      layersWorld: [
        { id: 'layer_world_bg', scriptId: 'bgLayer', zIndex: -10, visible: true, locked: false },
        { id: 'layer_world_map', scriptId: 'mapLayer', zIndex: 0, visible: true, locked: false },
        { id: 'layer_world_props', scriptId: 'propsLayer', zIndex: 1, visible: true, locked: false },
        { id: 'layer_world_actors', scriptId: 'actorLayer', zIndex: 2, visible: true, locked: false }
      ],
      layersUI: [
        { id: 'layer_ui_hud', scriptId: 'hudLayer', zIndex: 0, visible: true, locked: false },
        { id: 'layer_ui_dialog', scriptId: 'dialogLayer', zIndex: 10, active: false, visible: false, locked: false }
      ],
      entities: townEntities
    },
    projectId
  );

  // --- Scene 2: Room ---
  const roomEntities = [
    createBackgroundEntity({ id: 'entRoomBg', scriptId: 'roomBg', type: 'world', layerId: 'layer_world_bg' }),
    createShapeEntity({
      id: 'entRoomController',
      scriptId: 'roomController',
      type: 'world',
      layerId: 'layer_world_actors',
      x: 0,
      y: 0,
      width: 16,
      height: 16,
      opacity: 0,
      fillOpacity: 0,
      visible: true,
      components: { ScriptController: { data: [{ assetId: roomScriptId, active: true }] } }
    }),
    makePlayer(960, 740),
    createShapeEntity({
      id: 'entRoomWalls',
      scriptId: 'roomWalls',
      type: 'world',
      layerId: 'layer_world_map',
      x: 0,
      y: 0,
      width: 16,
      height: 16,
      opacity: 0,
      fillOpacity: 0
    }),
    makeSolid('entRoomWallTop', 'roomWallTop', 'layer_world_map', 'entRoomWalls', 960, 220, 840, 32),
    makeSolid('entRoomWallBottom', 'roomWallBottom', 'layer_world_map', 'entRoomWalls', 960, 860, 840, 32),
    makeSolid('entRoomWallLeft', 'roomWallLeft', 'layer_world_map', 'entRoomWalls', 540, 540, 32, 672),
    makeSolid('entRoomWallRight', 'roomWallRight', 'layer_world_map', 'entRoomWalls', 1380, 540, 32, 672),
    createShapeEntity({
      id: 'entShrineGoal',
      scriptId: 'shrineGoal',
      type: 'world',
      layerId: 'layer_world_props',
      shapeType: 'circle',
      x: 960,
      y: 420,
      width: 72,
      height: 72,
      zIndex: 1,
      color: GREYBOX_COLORS.goal,
      tags: ['Shrine'],
      components: { Collider: { data: [{ type: 'trigger', width: 96, height: 96, enabled: true }] } }
    }),
    createTextEntity({
      id: 'entShrineLabel',
      scriptId: 'shrineLabel',
      type: 'world',
      layerId: 'layer_world_props',
      parentId: 'entShrineGoal',
      x: 0,
      y: -52,
      width: 120,
      height: 24,
      value: 'Shrine',
      fontSize: 16,
      color: GREYBOX_COLORS.text,
      align: 'center'
    }),
    createShapeEntity({
      id: 'entDoorToTown',
      scriptId: 'doorToTown',
      type: 'world',
      layerId: 'layer_world_props',
      x: 960,
      y: 816,
      width: 96,
      height: 56,
      zIndex: 1,
      color: GREYBOX_COLORS.solid,
      tags: ['Door'],
      components: { Collider: { data: [{ type: 'trigger', width: 120, height: 96, enabled: true }] } }
    }),
    createTextEntity({
      id: 'entExitLabel',
      scriptId: 'exitLabel',
      type: 'world',
      layerId: 'layer_world_props',
      parentId: 'entDoorToTown',
      x: 0,
      y: 0,
      width: 92,
      height: 28,
      zIndex: 2,
      value: 'TOWN',
      fontSize: 16,
      color: GREYBOX_COLORS.textOnAccent,
      align: 'center',
      alignLine: 'middle'
    }),
    ...makeHud('Objective: Touch the shrine')
  ];

  const roomScene = createSceneTemplate(
    {
      id: roomSceneId,
      scriptId: 'room',
      settings: { backgroundColor: GREYBOX_COLORS.background },
      layersWorld: [
        { id: 'layer_world_bg', scriptId: 'bgLayer', zIndex: -10, visible: true, locked: false },
        { id: 'layer_world_map', scriptId: 'mapLayer', zIndex: 0, visible: true, locked: false },
        { id: 'layer_world_props', scriptId: 'propsLayer', zIndex: 1, visible: true, locked: false },
        { id: 'layer_world_actors', scriptId: 'actorLayer', zIndex: 2, visible: true, locked: false }
      ],
      layersUI: [
        { id: 'layer_ui_hud', scriptId: 'hudLayer', zIndex: 0, visible: true, locked: false }
      ],
      entities: roomEntities
    },
    projectId
  );

  return createProjectPayload({
    projectId,
    projectName,
    description,
    settings: { initialSceneId: townSceneId },
    globalVariables: [
      { id: 'hasKey', name: 'hasKey', type: 'boolean', defaultValue: false },
      { id: 'dialogOpen', name: 'dialogOpen', type: 'boolean', defaultValue: false },
      { id: 'goalReached', name: 'goalReached', type: 'boolean', defaultValue: false },
      { id: 'nearTarget', name: 'nearTarget', type: 'string', defaultValue: '' }
    ],
    tags: ['Untagged', 'Player', 'Solid', 'Npc', 'Chest', 'Door', 'Shrine'],
    scenes: [townScene, roomScene],
    prefabs: [],
    scripts: [playerScript, townScript, roomScript],
    folders: []
  });
}
