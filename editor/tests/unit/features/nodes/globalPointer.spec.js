import { describe, it, expect, vi } from 'vitest';
import InputManager from '@core/Input/InputManager.js';
import ScriptRunner from '@core/Script/ScriptRunner.js';
import ContextSystem from '@core/Script/ContextSystem.js';
import { BlueprintInput } from '@nodes/library/blueprints/BlueprintInput.js';

describe('getPointerWorld & eventGlobalPointer', () => {
  it('InputManager.getPointerWorld converts canvas coordinates using camera offset and zoom', () => {
    const game = {
      camera: { x: 200, y: 100, scale: 2 },
      renderer: { canvas: { width: 800, height: 600 } }
    };
    const mgr = Object.create(InputManager.prototype);
    mgr.game = game;
    mgr.mouse = {
      x: 600,
      y: 200,
      isDown: () => true,
      isPressed: () => false,
      isReleased: () => false
    };
    mgr.touch = { active: false, touches: [], isDown: false, isPressed: false, isReleased: false, hasInteracted: false };

    const wp = mgr.getPointerWorld();
    // worldX = 200 + (600 - 400) / 2 = 300
    // worldY = 100 + (200 - 300) / 2 = 50
    expect(wp.x).toBe(300);
    expect(wp.y).toBe(50);
    expect(wp.screenX).toBe(600);
    expect(wp.screenY).toBe(200);
    expect(wp.down).toBe(true);

    // Returns null for inactive entity
    expect(mgr.getPointerWorld({ active: false })).toBeNull();
  });

  it('eventGlobalPointer fires execOut every frame, onMove on mouse/camera change, and press/hold/drag/release events', () => {
    const nodeDef = BlueprintInput.items.find(i => i.type === 'eventGlobalPointer');
    expect(nodeDef).toBeDefined();
    expect(nodeDef.dynamicMode).toBe('outputProperty');
    expect(nodeDef.defaultData.inputs).toEqual([]);
    expect(nodeDef.defaultData.outputs).toEqual([
      { id: 'execOut', dataType: 'execution', color: '#FFFFFF' }
    ]);
    expect(nodeDef.defaultData.data.propertyOptions.map(o => o.value)).toEqual([
      'onMove', 'onPressed', 'onHold', 'onDrag', 'onReleased',
      'worldX', 'worldY', 'screenX', 'screenY', 'deltaX', 'deltaY', 'isDown'
    ]);

    const state = {
      screenX: 400,
      screenY: 300,
      down: false,
      pressed: false,
      released: false,
      camera: { x: 0, y: 0, scale: 1 }
    };

    const game = {
      camera: state.camera,
      renderer: { canvas: { width: 800, height: 600 } },
      input: {
        getPointer: () => ({ x: state.screenX, y: state.screenY, down: state.down, pressed: state.pressed, released: state.released }),
        getPointerWorld: () => ({
          x: state.camera.x + (state.screenX - 400) / state.camera.scale,
          y: state.camera.y + (state.screenY - 300) / state.camera.scale,
          screenX: state.screenX,
          screenY: state.screenY,
          down: state.down,
          pressed: state.pressed,
          released: state.released
        })
      },
      events: { emit: vi.fn(), on: vi.fn(), once: vi.fn(), off: vi.fn() },
      world: { entities: [], layersWorld: [], layersUI: [] }
    };
    game.contextSystem = new ContextSystem(game);

    const script = {
      id: 'globalPtrTest',
      nodes: [
        {
          id: 'ptr',
          type: 'eventGlobalPointer',
          inputs: nodeDef.defaultData.inputs,
          outputs: [
            ...nodeDef.defaultData.outputs,
            ...nodeDef.defaultData.data.propertyOptions.map(o => ({ id: o.value, dataType: o.type, color: o.color }))
          ],
          data: { code: nodeDef.defaultData.data.code }
        }
      ],
      edges: []
    };

    const runner = new ScriptRunner(game, script, null);
    const flowSpy = vi.spyOn(runner, 'executeFlow');
    runner.start();
    expect(runner.needsUpdate()).toBe(true);

    const firedEvents = () => flowSpy.mock.calls.map(c => c[1]);

    // Frame 1: idle (AFK) -> only execOut fires
    flowSpy.mockClear();
    runner.update(0.016);
    expect(firedEvents()).toEqual(['execOut']);
    expect(runner.nodeOutputs.get('ptr').worldX).toBe(0);
    expect(runner.nodeOutputs.get('ptr').worldY).toBe(0);

    // Frame 2: camera moves under stationary mouse -> execOut + onMove fire
    state.camera.x = 120;
    flowSpy.mockClear();
    runner.update(0.016);
    expect(firedEvents()).toEqual(['execOut', 'onMove']);
    expect(runner.nodeOutputs.get('ptr').worldX).toBe(120);
    expect(runner.nodeOutputs.get('ptr').deltaX).toBe(0);

    // Frame 3: press without moving -> execOut + onPressed + onHold (no onDrag)
    state.down = true;
    state.pressed = true;
    flowSpy.mockClear();
    runner.update(0.016);
    expect(firedEvents()).toEqual(['execOut', 'onPressed', 'onHold']);
    expect(runner.nodeOutputs.get('ptr').isDown).toBe(true);

    // Frame 4: drag while held -> execOut + onMove + onHold + onDrag
    state.pressed = false;
    state.screenX = 450;
    state.screenY = 320;
    flowSpy.mockClear();
    runner.update(0.016);
    expect(firedEvents()).toEqual(['execOut', 'onMove', 'onHold', 'onDrag']);
    expect(runner.nodeOutputs.get('ptr').deltaX).toBe(50);
    expect(runner.nodeOutputs.get('ptr').deltaY).toBe(20);
    expect(runner.nodeOutputs.get('ptr').worldX).toBe(170);

    // Frame 5: release -> execOut + onReleased
    state.down = false;
    state.released = true;
    flowSpy.mockClear();
    runner.update(0.016);
    expect(firedEvents()).toEqual(['execOut', 'onReleased']);
    expect(runner.nodeOutputs.get('ptr').isDown).toBe(false);
  });
});
