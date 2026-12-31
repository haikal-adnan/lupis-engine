import { describe, it, expect, vi } from 'vitest';
import ScriptSystem from '@core/Script/ScriptSystem.js';
import ShapeRenderer from '@core/Renderer/Entity/ShapeRenderer.js';
import Camera from '@core/Util/Camera.js';
import ContextSystem from '@core/Script/ContextSystem.js';
import ScriptRunner from '@core/Script/ScriptRunner.js';
import { BlueprintMath } from '@nodes/library/blueprints/BlueprintMath.js';
import { BlueprintAnimation } from '@nodes/library/blueprints/BlueprintAnimation.js';
import { BlueprintFlow } from '@nodes/library/blueprints/BlueprintFlow.js';
import PhysicsSystem from '@core/System/PhysicsSystem.js';

describe('Phase 2 Runtime & Template Fixes', () => {
  it('ScriptSystem.update does not throw RangeError when entityDestroy shrinks tickRunners mid-loop', () => {
    const enemy = { id: 'enemy_1', scriptId: 'enemy_1', active: true, tags: [] };
    const bullet = { id: 'bullet_1', scriptId: 'bullet_1', active: true, tags: [] };
    const game = {
      isPaused: false,
      events: { emit: vi.fn(), on: vi.fn(), once: vi.fn(), off: vi.fn() },
      world: { entities: [enemy, bullet], layersWorld: [], layersUI: [], uiLayerIds: new Set() }
    };
    const sys = new ScriptSystem(game);

    const enemyRunner = {
      owner: enemy,
      _inTickList: true,
      needsUpdate: () => true,
      update: () => {},
      destroy: () => {}
    };
    const bulletRunner = {
      owner: bullet,
      _inTickList: true,
      needsUpdate: () => true,
      update: () => {
        sys.removeEntityScripts(enemy);
        sys.removeEntityScripts(bullet);
      },
      destroy: () => {}
    };
    sys.runners = [enemyRunner, bulletRunner];
    sys.tickRunners = [enemyRunner, bulletRunner];

    expect(() => sys.update(1 / 60)).not.toThrow();
    expect(sys.tickRunners.length).toBe(0);
  });

  it('ShapeRenderer.drawCustomShape applies pivotX/pivotY offset so pivotX=0 grows only rightwards', () => {
    const pushed = [];
    const mockThis = {
      ctx: { camera: { scale: 1 } },
      setProjection: () => {},
      _topologyCache: new WeakMap(),
      _transformPoint: ShapeRenderer.prototype._transformPoint,
      _fillConvexPolygon: (verts) => pushed.push(verts),
      _pushSDFQuad: (cx, cy, hx, hy) => pushed.push([{ x: cx - hx, y: cy - hy }, { x: cx + hx, y: cy - hy }, { x: cx + hx, y: cy + hy }, { x: cx - hx, y: cy + hy }]),
      _strokePolyline: () => {},
      _pushSDFEllipse: () => {}
    };
    const elements = [
      { id: 'p1', type: 'point', x: -50, y: -50 },
      { id: 'p2', type: 'point', x: 50, y: -50 },
      { id: 'p3', type: 'point', x: 50, y: 50 },
      { id: 'p4', type: 'point', x: -50, y: 50 },
      { id: 'poly', type: 'polygon', points: ['p1', 'p2', 'p3', 'p4'] }
    ];

    ShapeRenderer.prototype.drawCustomShape.call(mockThis, elements, 760, 540, 200, 24, null, 0, 1, 1, 0, 0.5, false, false, null, { isFilled: true, outlineWidth: 0 });
    expect(pushed.length).toBe(1);
    const xs = pushed[0].map((v) => v.x);
    expect(Math.min(...xs)).toBeCloseTo(760);
    expect(Math.max(...xs)).toBeCloseTo(960);
  });

  it('snapValue ignores empty/null/undefined min and max instead of clamping to 0', () => {
    const def = BlueprintMath.items.find((i) => i.type === 'snapValue');
    const fn = new Function('inputs', 'outputs', def.defaultData.data.code);

    const out1 = {};
    fn({ value: 640, step: 64, min: undefined, max: undefined }, out1);
    expect(out1.result).toBe(640);

    const out2 = {};
    fn({ value: 640, step: 64, min: null, max: null }, out2);
    expect(out2.result).toBe(640);

    const out3 = {};
    fn({ value: 640, step: 64, min: '', max: '' }, out3);
    expect(out3.result).toBe(640);

    const out4 = {};
    fn({ value: 640, step: 64, min: 0, max: 320 }, out4);
    expect(out4.result).toBe(320);
  });

  it('actionShakeTransform uses delta offset and registers onTick only once', () => {
    const def = BlueprintAnimation.items.find((i) => i.type === 'actionShakeTransform');
    const owner = { id: 'p', scriptId: 'p', active: true, components: { Transform: { x: 100, y: 200 } } };
    const game = {
      deltaTime: 1 / 60,
      events: { emit: vi.fn(), on: vi.fn(), once: vi.fn(), off: vi.fn() },
      world: { entities: [owner], layersWorld: [], layersUI: [] }
    };
    game.contextSystem = new ContextSystem(game);
    const runner = new ScriptRunner(game, {
      id: 'shake_test',
      nodes: [{
        id: 'sh',
        type: 'actionShakeTransform',
        inputs: def.defaultData.inputs,
        outputs: def.defaultData.outputs,
        data: { values: { targetEntity: 'self', intensity: 10, duration: 0.1 }, code: def.defaultData.data.code }
      }],
      edges: []
    }, owner);

    const node = runner.nodeMap.get('sh');
    runner._executeNodeLogic(node, 'execIn');
    runner._executeNodeLogic(node, 'execIn');
    expect(runner._customTickListeners.size).toBe(1);

    // Simulate player moving while shaking
    runner.update(0.02);
    owner.components.Transform.x += 50;
    runner.update(0.1);
    expect(owner.components.Transform.x).toBeCloseTo(150);
    expect(owner.components.Transform.y).toBeCloseTo(200);
  });

  it('Camera tracks _prevX and _prevY across updates and snaps', () => {
    const cam = new Camera(10, 20);
    expect(cam._prevX).toBe(10);
    expect(cam._prevY).toBe(20);
    cam.snapTo(100, 200);
    expect(cam._prevX).toBe(100);
    expect(cam._prevY).toBe(200);
    cam.target = { components: { Transform: { x: 200, y: 200 } } };
    cam.lerp = 0.5;
    cam.update(1 / 60, null, null);
    expect(cam._prevX).toBe(100);
    expect(cam.x).toBeGreaterThan(100);
  });

  it('PhysicsSystem does not zero downward velocityY in topdown mode when velocityX is 0', () => {
    const moved = [];
    const player = {
      id: 'p1',
      active: true,
      components: {
        Transform: { x: 100, y: 100, rotation: 0 },
        Physics: {
          enabled: true,
          motionMode: 'topdown',
          type: 'dynamic',
          gravityScale: 0,
          drag: 0,
          velocityX: 0,
          velocityY: 300,
          isGrounded: true
        }
      }
    };
    const game = {
      isPaused: false,
      world: { entities: [player], settings: {} },
      colliderSystem: {
        _refreshInactiveLayers: () => new Set(),
        rebuildSpatialGrid: () => {},
        moveAndSlide: (_e, dx, dy) => { moved.push({ dx, dy }); return null; },
        _findAllCollisions: () => []
      }
    };
    const ps = new PhysicsSystem(game);
    ps.update(1 / 60);
    expect(player.components.Physics.velocityY).toBe(300);
    expect(moved.length).toBe(1);
    expect(moved[0].dy).toBeCloseTo(5);
  });

  it('logicForEach triggers loopBody for every element in order, not just the last index', () => {
    const def = BlueprintFlow.items.find((i) => i.type === 'logicForEach');
    const seen = [];
    const game = {
      events: { emit: vi.fn(), on: vi.fn(), once: vi.fn(), off: vi.fn() },
      world: { entities: [], layersWorld: [], layersUI: [] }
    };
    game.contextSystem = new ContextSystem(game);

    const runner = new ScriptRunner(game, {
      id: 'foreach_test',
      nodes: [
        {
          id: 'fe',
          type: 'logicForEach',
          inputs: def.defaultData.inputs,
          outputs: def.defaultData.outputs,
          data: { values: { list: ['a', 'b', 'c'] }, code: def.defaultData.data.code }
        },
        {
          id: 'collect',
          type: 'custom',
          role: 'action',
          inputs: [
            { id: 'execIn', dataType: 'execution' },
            { id: 'item', dataType: 'any' },
            { id: 'index', dataType: 'number' }
          ],
          outputs: [],
          data: {
            code: `context.game.events.emit('item', { item: inputs.item, index: inputs.index }); return;`
          }
        }
      ],
      edges: [
        { id: 'e1', source: 'fe', sourceHandle: 'loopBody', target: 'collect', targetHandle: 'execIn' },
        { id: 'e2', source: 'fe', sourceHandle: 'item', target: 'collect', targetHandle: 'item' },
        { id: 'e3', source: 'fe', sourceHandle: 'index', target: 'collect', targetHandle: 'index' }
      ]
    }, { id: 'o', scriptId: 'o', active: true, components: {} });

    game.events.emit.mockImplementation((ev, data) => { if (ev === 'item') seen.push(data); });
    runner._executeNodeLogic(runner.nodeMap.get('fe'), 'execIn');
    expect(seen).toEqual([
      { item: 'a', index: 0 },
      { item: 'b', index: 1 },
      { item: 'c', index: 2 }
    ]);
  });
});
