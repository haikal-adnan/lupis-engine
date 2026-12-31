import { test } from '../../fixtures.js';

test.use({
  projectOptions: {
    prefix: 'Blueprint Pyramid High-Level E2E',
    description: 'E2E runtime evaluation for v0.2.0 UI Widgets and universal Blueprint gameplay nodes in engine preview',
  },
});

test.describe('Blueprint Pyramid High-Level: UI Widgets & Universal Gameplay Nodes E2E Testing', () => {

  test('orchestrates volume slider management and outputs master volume level', async ({ blueprintRunner }) => {
    await blueprintRunner.runTest({
      testName: 'Volume Slider Manager - Master Volume Level',
      entityName: 'AudioMasterEntity',
      scriptName: 'Script_Volume_Slider_Manager',
      nodes: [
        { id: 'start', type: 'eventGameStart', pos: { x: 100, y: 100 } },
        { id: 'sliderNode', type: 'volumeSliderManager', pos: { x: 380, y: 150 } },
        { id: 'notif', type: 'uiNotification', pos: { x: 380, y: 340 } },
      ],
      connections: [
        { source: 'start', sourceHandle: 'execOut', target: 'sliderNode', targetHandle: 'execIn' },
        { source: 'sliderNode', sourceHandle: 'execOut', target: 'notif', targetHandle: 'execIn' },
        { source: 'sliderNode', sourceHandle: 'masterVolume', target: 'notif', targetHandle: 'message' },
      ],
      expectedLog: 100,
    });
  });

  test('gates execution flow with stateMachineGuard when state is allowed', async ({ blueprintRunner }) => {
    await blueprintRunner.runTest({
      testName: 'State Machine Guard - Allowed State',
      entityName: 'StateGuardEntity',
      scriptName: 'Script_State_Guard',
      variables: [
        { name: 'curState', type: 'string', value: 'playing' },
        { name: 'allowed', type: 'string', value: 'idle,playing' },
      ],
      nodes: [
        { id: 'start', type: 'eventGameStart', pos: { x: 100, y: 100 } },
        { id: 'varState', type: 'variableGet', pos: { x: 100, y: 220 } },
        { id: 'varAllowed', type: 'variableGet', pos: { x: 100, y: 320 } },
        { id: 'guardNode', type: 'stateMachineGuard', pos: { x: 360, y: 140 } },
        {
          id: 'notif',
          type: 'uiNotification',
          pos: { x: 360, y: 360 },
          inspectorValues: { message: { value: 'State Guard Allowed', type: 'string' } },
        },
      ],
      variableBindings: [
        { nodeId: 'varState', varName: 'curState' },
        { nodeId: 'varAllowed', varName: 'allowed' },
      ],
      connections: [
        { source: 'start', sourceHandle: 'execOut', target: 'guardNode', targetHandle: 'execIn' },
        { source: 'varState', sourceHandle: 'value', target: 'guardNode', targetHandle: 'state' },
        { source: 'varAllowed', sourceHandle: 'value', target: 'guardNode', targetHandle: 'allowedStates' },
        { source: 'guardNode', sourceHandle: 'onAllowed', target: 'notif', targetHandle: 'execIn' },
      ],
      expectedLog: 'State Guard Allowed',
    });
  });

  test('stores and retrieves save slot values using mapSet and mapGet', async ({ blueprintRunner }) => {
    await blueprintRunner.runTest({
      testName: 'Map Save Slot Roundtrip',
      entityName: 'SaveSlotEntity',
      scriptName: 'Script_Map_Save_Roundtrip',
      variables: [
        { name: 'saveData', type: 'map', value: {} },
        { name: 'slotKey', type: 'string', value: 'e2e_slot' },
        { name: 'slotVal', type: 'string', value: 'saved_ok' },
      ],
      nodes: [
        { id: 'start', type: 'eventGameStart', pos: { x: 100, y: 100 } },
        { id: 'varMap', type: 'variableGet', pos: { x: 100, y: 200 } },
        { id: 'varKey', type: 'variableGet', pos: { x: 100, y: 300 } },
        { id: 'varVal', type: 'variableGet', pos: { x: 100, y: 400 } },
        { id: 'saveNode', type: 'mapSet', pos: { x: 360, y: 120 } },
        { id: 'loadNode', type: 'mapGet', pos: { x: 360, y: 280 } },
        { id: 'notif', type: 'uiNotification', pos: { x: 360, y: 420 } },
      ],
      variableBindings: [
        { nodeId: 'varMap', varName: 'saveData' },
        { nodeId: 'varKey', varName: 'slotKey' },
        { nodeId: 'varVal', varName: 'slotVal' },
      ],
      connections: [
        { source: 'start', sourceHandle: 'execOut', target: 'saveNode', targetHandle: 'execIn' },
        { source: 'varMap', sourceHandle: 'value', target: 'saveNode', targetHandle: 'map' },
        { source: 'varKey', sourceHandle: 'value', target: 'saveNode', targetHandle: 'key' },
        { source: 'varVal', sourceHandle: 'value', target: 'saveNode', targetHandle: 'value' },
        { source: 'saveNode', sourceHandle: 'result', target: 'loadNode', targetHandle: 'map' },
        { source: 'varKey', sourceHandle: 'value', target: 'loadNode', targetHandle: 'key' },
        { source: 'saveNode', sourceHandle: 'execOut', target: 'notif', targetHandle: 'execIn' },
        { source: 'loadNode', sourceHandle: 'value', target: 'notif', targetHandle: 'message' },
      ],
      expectedLog: 'saved_ok',
    });
  });

  test('queries nearby entities with findEntitiesInRadius and returns count', async ({
    blueprintRunner,
    hierarchyCrud,
    inspectorCrud,
    hierarchy,
  }) => {
    const worldLayer = hierarchy.nodeByName('World Layer');
    const targetEntity = await hierarchyCrud.entity.create(worldLayer, 'empty');
    await targetEntity.click();
    await inspectorCrud.configureObjectMetaData({ scriptId: 'NearbyTarget', tag: 'enemy' });
    await inspectorCrud.setupTransform(50, 0);
    await inspectorCrud.setupCollider('Solid (Physics)');

    await blueprintRunner.runTest({
      testName: 'Spatial Query - Find Entities In Radius',
      entityName: 'SensorEntity',
      scriptName: 'Script_Find_Radius',
      variables: [
        { name: 'rad', type: 'number', value: 120 },
        { name: 'enemyTag', type: 'string', value: 'enemy' },
      ],
      nodes: [
        { id: 'start', type: 'eventGameStart', pos: { x: 100, y: 100 } },
        { id: 'varRad', type: 'variableGet', pos: { x: 100, y: 220 } },
        { id: 'varTag', type: 'variableGet', pos: { x: 100, y: 320 } },
        { id: 'findNode', type: 'findEntitiesInRadius', pos: { x: 360, y: 160 } },
        { id: 'notif', type: 'uiNotification', pos: { x: 360, y: 380 } },
      ],
      variableBindings: [
        { nodeId: 'varRad', varName: 'rad' },
        { nodeId: 'varTag', varName: 'enemyTag' },
      ],
      connections: [
        { source: 'start', sourceHandle: 'execOut', target: 'notif', targetHandle: 'execIn' },
        { source: 'varRad', sourceHandle: 'value', target: 'findNode', targetHandle: 'radius' },
        { source: 'varTag', sourceHandle: 'value', target: 'findNode', targetHandle: 'tag' },
        { source: 'findNode', sourceHandle: 'count', target: 'notif', targetHandle: 'message' },
      ],
      expectedLog: 1,
    });
  });
});
