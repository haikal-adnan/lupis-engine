import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { createPinia, setActivePinia } from 'pinia';
import Game from '@core/Core/Game.js';
import AudioSystem from '@core/System/AudioSystem.js';
import { BlueprintInput } from '@nodes/library/blueprints/BlueprintInput.js';
import { validateCodePanelContract } from '@nodes/nodes.js';
import { useAssetActions } from '@/features/assets/useAssetActions.js';
import { useAssetStore } from '@assets/assets.js';
import { useFolderStore } from '@folders/folders.js';
import { useWorkspaceStore } from '@workspaces/workspaces.js';
import { usePopAlert } from '@composables/composables.js';

vi.mock('@composables/composables.js', () => ({
  usePopAlert: vi.fn()
}));

function makeCanvas() {
  const canvas = document.createElement('canvas');
  canvas.width = 1000;
  canvas.height = 500;
  canvas.getBoundingClientRect = () => ({ left: 0, top: 0, width: 500, height: 250 });
  return canvas;
}

function dispatchTouch(target, type, touches, changedTouches) {
  const evt = new Event(type, { bubbles: true, cancelable: true });
  evt.touches = touches;
  evt.changedTouches = changedTouches || touches;
  target.dispatchEvent(evt);
  return evt;
}

function compileBlueprintTick(nodeDef, pointerProvider) {
  const state = {};
  const outputs = {};
  let tickFn = null;
  let triggerCount = 0;
  const triggered = [];

  const context = {
    state,
    input: {
      getPointer: pointerProvider
    },
    onTick: (fn) => { tickFn = fn; },
    triggerFlow: (port) => {
      triggerCount++;
      triggered.push({ port, outputs: { ...outputs } });
    }
  };

  const fn = new Function('context', 'outputs', 'inputs', nodeDef.defaultData.data.code);
  fn(context, outputs, {});
  return {
    tick: () => tickFn(),
    getTriggerCount: () => triggerCount,
    getTriggered: () => triggered,
    outputs
  };
}

describe('Mobile Phase 1 — Input, Blueprints, Audio & Assets', () => {
  describe('Touch & InputManager', () => {
    let game;
    let canvas;

    beforeEach(() => {
      game = new Game();
      canvas = makeCanvas();
      game.setCanvas(canvas);
    });

    afterEach(() => {
      game.destroy();
    });

    it('tracks touch identifier, emits pointer events, and preserves last position after release', () => {
      const events = [];
      game.events.on('input:pointerdown', (p) => events.push({ type: 'down', ...p }));
      game.events.on('input:pointermove', (p) => events.push({ type: 'move', ...p }));
      game.events.on('input:pointerup', (p) => events.push({ type: 'up', ...p }));

      const tStart = [{ identifier: 7, clientX: 100, clientY: 50 }];
      dispatchTouch(canvas, 'touchstart', tStart, tStart);

      expect(game.input.touch.touches).toEqual([{ id: 7, x: 200, y: 100 }]);
      let ptr = game.input.getPointer();
      expect(ptr).toMatchObject({ x: 200, y: 100, down: true, pressed: true, released: false, isTouch: true });

      game.endFrame();
      const tMove = [{ identifier: 7, clientX: 150, clientY: 75 }];
      dispatchTouch(canvas, 'touchmove', tMove, tMove);
      ptr = game.input.getPointer();
      expect(ptr).toMatchObject({ x: 300, y: 150, down: true, pressed: false, released: false, isTouch: true });

      dispatchTouch(canvas, 'touchend', [], tMove);
      ptr = game.input.getPointer();
      expect(ptr).toMatchObject({ x: 300, y: 150, down: false, pressed: false, released: true, isTouch: true });

      game.endFrame();
      ptr = game.input.getPointer();
      expect(ptr).toMatchObject({ x: 300, y: 150, down: false, pressed: false, released: false, isTouch: true });

      expect(events).toEqual([
        { type: 'down', button: 'left', x: 200, y: 100, isTouch: true, id: 7 },
        { type: 'move', x: 300, y: 150, isTouch: true, id: 7 },
        { type: 'up', button: 0, x: 300, y: 150, isTouch: true, id: 7 }
      ]);
    });

    it('preserves fast tap (touchstart + touchend before next frame) via pointer.pressed', () => {
      const t = [{ identifier: 1, clientX: 50, clientY: 50 }];
      dispatchTouch(canvas, 'touchstart', t, t);
      dispatchTouch(canvas, 'touchend', [], t);

      const ptr = game.input.getPointer();
      expect(ptr).toMatchObject({ x: 100, y: 100, down: false, pressed: true, released: true, isTouch: true });

      game.endFrame();
      expect(game.input.getPointer().pressed).toBe(false);
    });

    it('suppresses pointer.down during two-finger pinch', () => {
      const t1 = { identifier: 1, clientX: 50, clientY: 50 };
      const t2 = { identifier: 2, clientX: 200, clientY: 100 };
      dispatchTouch(canvas, 'touchstart', [t1], [t1]);
      dispatchTouch(canvas, 'touchstart', [t1, t2], [t2]);

      expect(game.input.isPinching()).toBe(true);
      expect(game.input.getPointer().down).toBe(false);
    });
  });

  describe('BlueprintInput pointer nodes', () => {
    it('passes codePanelContract validation for eventPointerTap and eventGlobalPointer', () => {
      for (const type of ['eventPointerTap', 'eventGlobalPointer']) {
        const def = BlueprintInput.items.find((i) => i.type === type);
        const allOutputs = [
          ...def.defaultData.outputs,
          ...(def.defaultData.data.propertyOptions || []).map((o) => ({ id: o.value, dataType: o.type, color: o.color }))
        ];
        const result = validateCodePanelContract(def.defaultData.data.code, {
          node: { inputs: def.defaultData.inputs, outputs: allOutputs }
        });
        expect(result.isValid, `${type}: ${result.issues.join(', ')}`).toBe(true);
      }
    });

    it('eventPointerTap triggers only once per press when held across frames', () => {
      const def = BlueprintInput.items.find((i) => i.type === 'eventPointerTap');
      let current = { x: 100, y: 200, down: true, pressed: true };
      const runner = compileBlueprintTick(def, () => current);

      runner.tick();
      expect(runner.getTriggerCount()).toBe(1);

      current = { x: 100, y: 200, down: true, pressed: false };
      runner.tick();
      runner.tick();
      expect(runner.getTriggerCount()).toBe(1);

      current = { x: 100, y: 200, down: false, pressed: false };
      runner.tick();

      // Rapid tap between frames (pressed=true, down=false)
      current = { x: 250, y: 300, down: false, pressed: true };
      runner.tick();
      expect(runner.getTriggerCount()).toBe(2);
      expect(runner.getTriggered()[1].outputs).toMatchObject({ x: 250, y: 300, onClick: true });
    });

    it('eventGlobalPointer resets origin on press and avoids initial jump from (0,0)', () => {
      const def = BlueprintInput.items.find((i) => i.type === 'eventGlobalPointer');
      let current = { x: 0, y: 0, down: false, pressed: false };
      const runner = compileBlueprintTick(def, () => current);

      runner.tick();
      expect(runner.getTriggered().filter((t) => t.port === 'onDrag').length).toBe(0);

      // New touch starts far from (0,0)
      current = { x: 400, y: 300, down: true, pressed: true };
      runner.tick();
      const pressEvents = runner.getTriggered().filter((t) => t.port === 'onDrag');
      expect(pressEvents.length).toBe(0);
      expect(runner.getTriggered().find((t) => t.port === 'onPressed')?.outputs).toMatchObject({
        deltaX: 0,
        deltaY: 0,
        screenX: 400,
        screenY: 300
      });

      // Drag moves by (+15, -10)
      current = { x: 415, y: 290, down: true, pressed: false };
      runner.tick();
      const dragEvents = runner.getTriggered().filter((t) => t.port === 'onDrag');
      expect(dragEvents.length).toBe(1);
      expect(dragEvents[0].outputs).toMatchObject({
        screenX: 415,
        screenY: 290,
        deltaX: 15,
        deltaY: -10
      });
    });
  });

  describe('AudioSystem mobile unlock & interrupted state', () => {
    it('queues playSound while suspended, unlocks on touchend, and handles interrupted state', async () => {
      let allowUnlock = false;
      const createMockCtx = () => {
        const gain = () => ({ gain: { value: 1 }, connect() {} });
        const ctx = {
          state: 'suspended',
          currentTime: 0,
          destination: {},
          onstatechange: null,
          createGain: gain,
          createBufferSource: () => ({
            buffer: null,
            playbackRate: { value: 1 },
            loop: false,
            connect() {},
            start: vi.fn(),
            stop: vi.fn()
          }),
          resume: vi.fn(async () => {
            if (allowUnlock) {
              ctx.state = 'running';
              if (ctx.onstatechange) ctx.onstatechange();
            }
          })
        };
        return ctx;
      };

      const mockCtx = createMockCtx();
      const OriginalAudioCtx = window.AudioContext;
      window.AudioContext = vi.fn(function () { return mockCtx; });

      const game = new Game();
      const canvas = makeCanvas();
      const audio = new AudioSystem(game);
      audio.attachCanvas(canvas);

      const sfxBuffer = { id: 'buf1' };
      expect(audio.playSound(sfxBuffer, { audioType: 'sfx' })).toBeNull();
      expect(audio.pendingAutoplayAudio.length).toBe(1);

      allowUnlock = true;
      canvas.dispatchEvent(new Event('touchend', { bubbles: true }));
      await Promise.resolve();
      await Promise.resolve();

      expect(mockCtx.resume).toHaveBeenCalled();
      expect(audio.isUnlocked).toBe(true);
      expect(audio.pendingAutoplayAudio.length).toBe(0);
      expect(audio.activeNodes.size).toBe(1);

      // Simulate iOS interrupted state
      allowUnlock = false;
      mockCtx.state = 'interrupted';
      if (mockCtx.onstatechange) mockCtx.onstatechange();
      expect(audio.isUnlocked).toBe(false);
      expect(audio.playSound(sfxBuffer, { audioType: 'sfx' })).toBeNull();
      expect(audio.pendingAutoplayAudio.length).toBe(1);

      allowUnlock = true;
      canvas.dispatchEvent(new Event('touchstart', { bubbles: true }));
      await Promise.resolve();
      await Promise.resolve();

      expect(audio.isUnlocked).toBe(true);
      expect(audio.pendingAutoplayAudio.length).toBe(0);

      audio.destroy();
      game.destroy();
      window.AudioContext = OriginalAudioCtx;
    });
  });

  describe('Asset import iOS audio compatibility', () => {
    let mockShowPop;

    beforeEach(() => {
      setActivePinia(createPinia());
      useWorkspaceStore().activeProjectId = 'proj-1';
      useFolderStore().activeFolderId = 'folder-1';
      const assetStore = useAssetStore();
      assetStore.addAsset = vi.fn(async (a) => assetStore.assets.push(a));
      mockShowPop = vi.fn();
      vi.mocked(usePopAlert).mockReturnValue({ showPop: mockShowPop });
      global.URL.createObjectURL = vi.fn(() => 'blob:mock');
      global.URL.revokeObjectURL = vi.fn();
      global.Audio = class {
        constructor() { this.duration = 10; this.onloadedmetadata = null; }
        set src(_) { setTimeout(() => this.onloadedmetadata?.(), 0); }
      };
    });

    it('warns when importing .ogg audio and accepts .m4a', async () => {
      const { importAsset } = useAssetActions();

      const oggAsset = await importAsset(new File(['ogg'], 'bgm.ogg', { type: 'audio/ogg' }));
      expect(oggAsset.type).toBe('audio');
      expect(mockShowPop).toHaveBeenCalledWith(
        expect.objectContaining({ type: 'warning', title: 'iOS Compatibility Warning' })
      );

      mockShowPop.mockClear();
      const m4aAsset = await importAsset(new File(['m4a'], 'voice.m4a', { type: 'audio/mp4' }));
      expect(m4aAsset.type).toBe('audio');
      expect(mockShowPop).toHaveBeenCalledWith(
        expect.objectContaining({ type: 'success', title: 'Upload Ready' })
      );
    });
  });
});
