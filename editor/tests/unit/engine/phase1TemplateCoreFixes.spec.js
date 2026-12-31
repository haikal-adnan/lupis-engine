import { describe, it, expect, vi } from 'vitest';
import Camera from '@core/Util/Camera.js';
import ContextSystem from '@core/Script/ContextSystem.js';
import ScriptRunner from '@core/Script/ScriptRunner.js';
import { BlueprintInput } from '@nodes/library/blueprints/BlueprintInput.js';

describe('Phase 1 Core & Blueprint Fixes', () => {
  it('calculateAxis2d maps upKey to -1 and downKey to +1 (2D screen Y-down)', () => {
    const def = BlueprintInput.items.find((i) => i.type === 'calculateAxis2d');
    expect(def).toBeDefined();

    const downKeys = new Set();
    const game = {
      events: { emit: vi.fn(), on: vi.fn(), once: vi.fn(), off: vi.fn() },
      input: {
        keyboard: {
          isDown: (k) => downKeys.has(k),
          isPressed: () => false,
          isReleased: () => false
        }
      },
      world: { entities: [], layersWorld: [], layersUI: [] }
    };
    game.contextSystem = new ContextSystem(game);

    const runner = new ScriptRunner(game, {
      id: 'axis_test',
      nodes: [{
        id: 'axis',
        type: 'calculateAxis2d',
        inputs: def.defaultData.inputs,
        outputs: def.defaultData.outputs,
        data: { values: { upKey: 'w', downKey: 's', rightKey: 'd', leftKey: 'a' }, code: def.defaultData.data.code }
      }],
      edges: []
    }, { id: 'ent', scriptId: 'ent', components: {} });

    const node = runner.nodeMap.get('axis');

    downKeys.clear();
    downKeys.add('w');
    runner._executeNodeLogic(node, 'execIn');
    expect(runner.nodeOutputs.get('axis').axisY).toBe(-1);

    downKeys.clear();
    downKeys.add('s');
    runner._executeNodeLogic(node, 'execIn');
    expect(runner.nodeOutputs.get('axis').axisY).toBe(1);

    downKeys.clear();
    downKeys.add('d');
    runner._executeNodeLogic(node, 'execIn');
    expect(runner.nodeOutputs.get('axis').axisX).toBe(1);

    downKeys.clear();
    downKeys.add('a');
    runner._executeNodeLogic(node, 'execIn');
    expect(runner.nodeOutputs.get('axis').axisX).toBe(-1);
  });

  it('ScriptRunner executes onSceneStart immediately (deferred after start loop) when scene already started', () => {
    const order = [];
    const game = {
      sceneSystem: { hasSceneStarted: true, getCurrentSceneScriptId: () => 'mainScene' },
      events: { emit: vi.fn(), on: vi.fn(), once: vi.fn(), off: vi.fn() },
      world: { entities: [], layersWorld: [], layersUI: [] }
    };
    game.contextSystem = new ContextSystem(game);

    const owner = {
      id: 'bullet_1',
      scriptId: 'bullet_1',
      active: true,
      components: { Physics: { velocityX: 0, velocityY: 0 } }
    };

    const runner = new ScriptRunner(game, {
      id: 'spawned_bullet',
      nodes: [
        {
          id: 'init',
          type: 'applyImpulse',
          role: 'action',
          inputs: [{ id: 'execIn', dataType: 'execution' }],
          outputs: [{ id: 'execOut', dataType: 'execution' }],
          data: {
            execInMode: 'onSceneStart',
            code: `context.owner.components.Physics.velocityY = -720; outputs.execOut = true; return;`
          }
        },
        {
          id: 'tickNode',
          type: 'custom',
          role: 'event',
          inputs: [],
          outputs: [],
          data: {
            code: `context.onTick(() => {}); return;`
          }
        }
      ],
      edges: []
    }, owner);

    runner.start();
    expect(owner.components.Physics.velocityY).toBe(-720);
    expect(game.events.once).not.toHaveBeenCalledWith('scene:start', expect.any(Function));
    expect(runner._customTickListeners.size).toBe(1);
    expect(order).toEqual([]);
  });

  it('LifecycleContextHandler.onSceneStart fires immediately for spawned entities after scene start', () => {
    const fired = vi.fn();
    const game = {
      sceneSystem: { hasSceneStarted: true, getCurrentSceneScriptId: () => 'gameplay' },
      events: { emit: vi.fn(), on: vi.fn(), once: vi.fn(), off: vi.fn() },
      world: { entities: [], layersWorld: [], layersUI: [] }
    };
    game.contextSystem = new ContextSystem(game);

    const runner = new ScriptRunner(game, {
      id: 'evt_spawned',
      nodes: [{
        id: 'ev',
        type: 'eventSceneStart',
        role: 'event',
        inputs: [],
        outputs: [{ id: 'execOut', dataType: 'execution' }],
        data: {
          code: `context.onSceneStart((s) => { context.game.events.emit('hit', s); }); return;`
        }
      }],
      edges: []
    }, { id: 'e1', scriptId: 'e1', active: true, components: {} });

    runner.start();
    expect(game.events.emit).toHaveBeenCalledWith('hit', 'gameplay');
    expect(game.events.once).not.toHaveBeenCalledWith('scene:start', expect.any(Function));
    expect(fired).not.toHaveBeenCalled();
  });

  it('Camera and CameraContextHandler clamp lerp/smoothSpeed to [0, 1]', () => {
    const cam = new Camera(0, 0);
    cam.setTarget({ components: { Transform: { x: 100, y: 50 } } }, 8, { x: 0, y: 0 });
    expect(cam.lerp).toBe(1);

    cam.setTarget({ components: { Transform: { x: 100, y: 50 } } }, -2, { x: 0, y: 0 });
    expect(cam.lerp).toBe(0);

    const game = { camera: cam, world: { settings: {} }, renderer: { gl: { canvas: { width: 1920, height: 1080 } } } };
    const ctx = new ContextSystem(game);
    const facade = ctx.cameraHandler.createFacade();
    facade.setTransform(10, 20, 1.2, 8);
    expect(cam.lerp).toBe(1);
    expect(cam.defaultLerp).toBe(1);
    expect(cam.scale).toBe(1.2);

    facade.lerp = 0.12;
    expect(cam.lerp).toBe(0.12);
    expect(facade.getInfo().smoothSpeed).toBe(0.12);
  });
});
