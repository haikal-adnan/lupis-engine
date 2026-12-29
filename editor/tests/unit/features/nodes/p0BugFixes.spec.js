import { describe, it, expect, vi } from 'vitest';
import ScriptSystem from '@core/Script/ScriptSystem.js';
import ScriptRunner from '@core/Script/ScriptRunner.js';
import ContextSystem from '@core/Script/ContextSystem.js';
import ColliderSystem from '@core/System/ColliderSystem.js';

function createEventBus() {
  const listeners = new Map();
  return {
    on(event, cb) {
      if (!listeners.has(event)) listeners.set(event, new Set());
      listeners.get(event).add(cb);
    },
    once(event, cb) {
      const wrapper = (...args) => {
        this.off(event, wrapper);
        cb(...args);
      };
      this.on(event, wrapper);
    },
    off(event, cb) {
      listeners.get(event)?.delete(cb);
    },
    emit(event, payload) {
      const set = listeners.get(event);
      if (!set) return;
      for (const cb of [...set]) cb(payload);
    }
  };
}

describe('P0 Bug Fixes Regression Suite (BUG-01 .. BUG-07)', () => {
  it('BUG-01: ScriptSystem resets _flowStepsInFrame and _flowDepth every frame for pure-signal scripts', () => {
    const events = createEventBus();
    const errors = [];
    events.on('console:error', (e) => errors.push(e));

    const game = {
      events,
      isPaused: false,
      world: { entities: [], layersWorld: [], layersUI: [] }
    };
    game.contextSystem = new ContextSystem(game);

    const scriptData = {
      id: 'pureSignalScript',
      nodes: [
        {
          id: 'n1',
          type: 'customScript',
          inputs: [{ id: 'execIn', dataType: 'execution' }],
          outputs: [{ id: 'execOut', dataType: 'execution' }],
          data: {
            execInMode: 'onSignal',
            execInSignal: 'ping',
            code: 'outputs.execOut = true;'
          }
        },
        {
          id: 'n2',
          type: 'customScript',
          inputs: [{ id: 'execIn', dataType: 'execution' }],
          outputs: [{ id: 'execOut', dataType: 'execution' }],
          data: { code: 'outputs.execOut = true;' }
        }
      ],
      edges: [
        { id: 'e1', source: 'n1', sourceHandle: 'execOut', target: 'n2', targetHandle: 'execIn' }
      ]
    };

    const sys = new ScriptSystem(game);
    const runner = sys.add(scriptData, null);
    sys.startAll();

    expect(runner.needsUpdate()).toBe(false);
    expect(sys.tickRunners.length).toBe(0);

    for (let frame = 0; frame < 1100; frame++) {
      sys.update(0.016);
      events.emit('ping');
    }

    expect(errors.length).toBe(0);
    expect(runner._flowStepsInFrame).toBeLessThan(100);
  });

  it('BUG-02: ScriptRunner emits console:warn when a node has both incoming execIn wire and non-wire execInMode', () => {
    const events = createEventBus();
    const warnings = [];
    events.on('console:warn', (w) => warnings.push(w));
    const consoleWarnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

    const game = {
      events,
      world: { entities: [], layersWorld: [], layersUI: [] }
    };
    game.contextSystem = new ContextSystem(game);

    const scriptData = {
      id: 'conflictScript',
      nodes: [
        {
          id: 'src',
          type: 'customScript',
          inputs: [],
          outputs: [{ id: 'execOut', dataType: 'execution' }],
          data: { code: '' }
        },
        {
          id: 'target',
          type: 'customScript',
          inputs: [{ id: 'execIn', dataType: 'execution' }],
          outputs: [],
          data: {
            execInMode: 'onSignal',
            execInSignal: 'saveSlot',
            code: ''
          }
        }
      ],
      edges: [
        { id: 'e1', source: 'src', sourceHandle: 'execOut', target: 'target', targetHandle: 'execIn' }
      ]
    };

    const runner = new ScriptRunner(game, scriptData, null);
    runner.start();

    expect(warnings.length).toBe(1);
    expect(warnings[0].message).toContain("execInMode 'onSignal'");
    consoleWarnSpy.mockRestore();
  });

  it('BUG-06: ColliderSystem.getBounds uses accumulated parent transform for child entities', () => {
    const parent = {
      id: 'pipePair',
      active: true,
      components: {
        Transform: { x: 300, y: 100, width: 0, height: 0, scaleX: 1, scaleY: 1, rotation: 0 }
      }
    };
    const child = {
      id: 'pipeTop',
      parentId: 'pipePair',
      active: true,
      components: {
        Transform: { x: 0, y: -200, width: 80, height: 300, scaleX: 1, scaleY: 1, pivotX: 0.5, pivotY: 0.5, rotation: 0 },
        Collider: {
          data: [{ scriptId: 'col', type: 'solid', enabled: true, autoFit: true }]
        }
      }
    };

    const game = {
      world: {
        entities: [parent, child],
        layersWorld: [{ _id: 'w1', visible: true, active: true }],
        layersUI: []
      }
    };
    const cs = new ColliderSystem(game);
    const bounds = cs.getBounds(child);

    expect(bounds.length).toBe(1);
    expect(bounds[0].x).toBe(300);
    expect(bounds[0].y).toBe(-100);

    // Moving parent updates child bounds dynamically
    parent.components.Transform.x = 120;
    const movedBounds = cs.getBounds(child);
    expect(movedBounds[0].x).toBe(120);
    expect(movedBounds[0].y).toBe(-100);
  });
});
