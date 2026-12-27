import { describe, it, expect, vi } from 'vitest';
import ScriptSystem from '@core/Script/ScriptSystem.js';
import ScriptRunner from '@core/Script/ScriptRunner.js';
import ContextSystem from '@core/Script/ContextSystem.js';
import ColliderSystem from '@core/System/ColliderSystem.js';
import { processTopDownController } from '@core/Toolkit/TopDown/TopDownHelper.js';
import { processEnemyChaser } from '@core/Toolkit/AI/AIHelper.js';
import { processDialogueRunner, processChoicePresenter } from '@core/Toolkit/Dialogue/DialogueRunnerHelper.js';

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

  it('BUG-03: topDownController faceMouse converts canvas pointer coords to world space with camera offset and scale', () => {
    const player = {
      id: 'player',
      components: {
        Transform: { x: 500, y: 300, width: 32, height: 32, pivotX: 0.5, pivotY: 0.5 },
        Physics: { velocityX: 0, velocityY: 0 }
      }
    };

    // Canvas 800x600 (center 400,300), camera at (500,300) scale 2
    // Mouse at (600, 300) -> world (500 + (600-400)/2, 300 + 0) = (600, 300) -> angle 0 (right)
    const context = {
      dt: 0.016,
      game: {
        camera: { x: 500, y: 300, scale: 2 },
        renderer: { canvas: { width: 800, height: 600 } }
      },
      assert: { exists: (v) => v },
      entity: { get: () => player },
      input: {
        keyboard: { isDown: () => false },
        mouse: { getPosition: () => ({ x: 600, y: 300 }) }
      }
    };

    const resRight = processTopDownController({}, { targetEntity: 'player', faceMouse: true }, {}, context);
    expect(resRight.facingAngle).toBe(0);
    expect(resRight.facingDirection).toBe('right');

    // Mouse at (200, 300) -> world (400, 300) -> angle 180 (left)
    context.input.mouse.getPosition = () => ({ x: 200, y: 300 });
    const resLeft = processTopDownController({}, { targetEntity: 'player', faceMouse: true }, {}, context);
    expect(resLeft.facingAngle).toBe(180);
    expect(resLeft.facingDirection).toBe('left');
  });

  it('BUG-04: vnDialogueRunner recognizes lowercase "z" key matching Keyboard.js normalization', () => {
    const textEnt = { id: 'txt', visible: true, components: { TextRenderer: { value: '' } } };
    const pressedKeys = new Set();
    let tickCb = null;

    const context = {
      dt: 0.016,
      assert: { exists: (v) => { if (!v) throw new Error('missing'); return v; } },
      entity: { get: (id) => (id === 'txt' ? textEnt : null), getChildren: () => [] },
      input: {
        getPointer: () => ({ down: false, pressed: false }),
        keyboard: { isPressed: (k) => pressedKeys.has(k) }
      },
      onTick: (cb) => { tickCb = cb; },
      triggerFlow: vi.fn(),
      signal: { emit: vi.fn() },
      hasVariable: () => false
    };

    const state = {};
    const outputs = {};
    processDialogueRunner(state, {
      dialogMap: { d1: { text: 'Hello', next: 'd2' } },
      dialogId: 'd1',
      textEntity: 'txt',
      speed: 0
    }, outputs, context);

    pressedKeys.add('z');
    tickCb(0.016);

    expect(outputs.onNext).toBe(true);
    expect(outputs.nextDialogId).toBe('d2');
  });

  it('BUG-05: vnDialogueRunner supports jumpToId, dialogId change reset, allowInput guard, isTyping, and choice isCompleted', () => {
    const textEnt = { id: 'txt', visible: true, components: { TextRenderer: { value: '' } } };
    const pressedKeys = new Set();
    let tickCb = null;
    const triggerFlow = vi.fn();

    const makeCtx = () => ({
      dt: 0.016,
      assert: { exists: (v) => { if (!v) throw new Error('missing'); return v; } },
      entity: { get: (id) => (id === 'txt' ? textEnt : null), getChildren: () => [] },
      input: {
        getPointer: () => ({ down: false, pressed: false }),
        keyboard: { isPressed: (k) => pressedKeys.has(k) }
      },
      onTick: (cb) => { tickCb = cb; },
      triggerFlow,
      signal: { emit: vi.fn() },
      hasVariable: () => false
    });

    const dialogMap = {
      d1: { text: 'Line one', next: 'd2' },
      d2: { text: 'Line two', next: 'd3' },
      d3: { text: 'Line three' }
    };

    // 1. Typing exposes isTyping = true, allowInput = false blocks advancing
    const state = {};
    const out1 = {};
    processDialogueRunner(state, { dialogMap, dialogId: 'd1', textEntity: 'txt', speed: 100, allowInput: false }, out1, makeCtx());
    expect(out1.isTyping).toBe(true);
    pressedKeys.add('space');
    tickCb(0.016);
    expect(state.vnIsTyping).toBe(true);
    expect(out1.isTyping).toBe(true);

    // 2. Normal advance sets vnNextDialogId = 'd2', then jumpToId = 'd3' overrides stale vnNextDialogId
    pressedKeys.clear();
    const out2 = {};
    processDialogueRunner(state, { dialogMap, dialogId: 'd1', textEntity: 'txt', speed: 0, allowInput: true }, out2, makeCtx());
    expect(out2.isTyping).toBe(false);
    pressedKeys.add('space');
    tickCb(0.016);
    expect(state.vnNextDialogId).toBe('d2');

    const out3 = {};
    processDialogueRunner(state, { dialogMap, dialogId: 'd1', jumpToId: 'd3', textEntity: 'txt', speed: 0 }, out3, makeCtx());
    expect(textEnt.components.TextRenderer.value).toBe('Line three');
    expect(state.vnNextDialogId).toBe(false);

    // 3. processChoicePresenter sets isCompleted and stops processing after selection
    const btn1 = { id: 'b1', visible: true, components: { TextRenderer: { value: '' } } };
    const choiceState = {};
    const choiceOut = {};
    let choiceTick = null;
    const choiceTrigger = vi.fn();
    const choiceCtx = {
      assert: { isArray: (v) => { if (!Array.isArray(v)) throw new Error('not array'); } },
      entity: { get: (id) => (id === 'b1' ? btn1 : null), getChildren: () => [] },
      input: {
        getPointer: () => ({ down: true, pressed: true }),
        isPointerOver: () => true
      },
      signal: { emit: vi.fn() },
      triggerFlow: choiceTrigger,
      onTick: (cb) => { choiceTick = cb; },
      hasVariable: () => false
    };

    processChoicePresenter(choiceState, {
      choices: [{ text: 'Option A', next: 'd2' }],
      buttonEntities: ['b1'],
      textEntities: [],
      activationDelay: 0
    }, choiceOut, choiceCtx);

    expect(choiceOut.isCompleted).toBe(false);
    choiceTick();
    expect(choiceOut.isCompleted).toBe(true);
    expect(choiceOut.nextDialogId).toBe('d2');
    expect(choiceTrigger).toHaveBeenCalledTimes(1);

    // Subsequent tick must not re-fire
    choiceTick();
    expect(choiceTrigger).toHaveBeenCalledTimes(1);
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

  it('BUG-07: enemyChaser supports 2D chase movement when movementMode is "2d"', () => {
    const enemy = {
      id: 'enemy1',
      components: {
        Transform: { x: 0, y: 0, width: 32, height: 32 },
        Physics: { velocityX: 0, velocityY: 0 }
      }
    };
    const player = {
      id: 'player1',
      tag: 'player',
      active: true,
      components: {
        Transform: { x: 30, y: 40, width: 32, height: 32 } // distance 50, unit (0.6, 0.8)
      }
    };

    const context = {
      dt: 0.016,
      assert: { exists: (v) => v },
      entity: {
        get: (id) => (id === 'enemy1' ? enemy : null),
        getAllByTag: (tag) => (tag === 'player' ? [player] : [])
      }
    };

    const res = processEnemyChaser({}, {
      targetEntity: 'enemy1',
      playerTag: 'player',
      detectRadius: 200,
      stopRadius: 10,
      chaseSpeed: 100,
      movementMode: '2d'
    }, {}, context);

    expect(res.isChasing).toBe(true);
    expect(enemy.components.Physics.velocityX).toBeCloseTo(60, 2);
    expect(enemy.components.Physics.velocityY).toBeCloseTo(80, 2);
  });
});
