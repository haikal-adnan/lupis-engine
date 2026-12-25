import { describe, it, expect, vi, afterEach } from 'vitest';
import Config from '@core/Core/Config.js';
import Game from '@core/Core/Game.js';
import GLContext from '@core/Renderer/Graphic/GLContext.js';
import RendererManager from '@core/Renderer/RendererManager.js';

function createMockCanvas() {
  const getContext = vi.fn(() => ({
    enable: vi.fn(),
    disable: vi.fn(),
    blendFunc: vi.fn(),
    getExtension: vi.fn(() => null),
    createVertexArray: vi.fn(() => ({})),
    bindVertexArray: vi.fn(),
    SRC_ALPHA: 1,
    ONE_MINUS_SRC_ALPHA: 2,
    BLEND: 3,
    DEPTH_TEST: 4,
    CULL_FACE: 5,
    DITHER: 6
  }));
  return { getContext, addEventListener: vi.fn(), removeEventListener: vi.fn() };
}

describe('Fase 3 - DPR, Editor FPS Cap, GLContext & Suspend', () => {
  const prevMode = Config.ENGINE_MODE;

  afterEach(() => {
    Config.ENGINE_MODE = prevMode;
    vi.restoreAllMocks();
  });

  it('respects resourceProfile.maxDpr including values below 1 (0.75)', () => {
    Config.ENGINE_MODE = 'editor';
    const origDpr = Object.getOwnPropertyDescriptor(window, 'devicePixelRatio');
    Object.defineProperty(window, 'devicePixelRatio', { value: 3, configurable: true });
    try {
      const lowDpr = RendererManager.prototype._getEffectiveDPR.call({
        game: { resourceProfile: { maxDpr: 0.75 }, world: { settings: {} } }
      });
      expect(lowDpr).toBe(0.75);

      const midDpr = RendererManager.prototype._getEffectiveDPR.call({
        game: { resourceProfile: { maxDpr: 1.25 }, world: { settings: {} } }
      });
      expect(midDpr).toBe(1.25);

      // Should not upscale beyond device DPR when device DPR is 1 and maxDpr is 2
      Object.defineProperty(window, 'devicePixelRatio', { value: 1, configurable: true });
      const cappedToDevice = RendererManager.prototype._getEffectiveDPR.call({
        game: { resourceProfile: { maxDpr: 2 }, world: { settings: {} } }
      });
      expect(cappedToDevice).toBe(1);

      // When maxDpr is 0.75 on a 1x screen, allows downscaling to 0.75
      const downscaledOn1x = RendererManager.prototype._getEffectiveDPR.call({
        game: { resourceProfile: { maxDpr: 0.75 }, world: { settings: {} } }
      });
      expect(downscaledOn1x).toBe(0.75);
    } finally {
      if (origDpr) {
        Object.defineProperty(window, 'devicePixelRatio', origDpr);
      } else {
        delete window.devicePixelRatio;
      }
    }
  });

  it('passes configured powerPreference into WebGL context and ignores invalid values', () => {
    Config.ENGINE_MODE = 'runtime';
    const canvas = createMockCanvas();

    new GLContext(canvas, { powerPreference: 'low-power' });
    expect(canvas.getContext).toHaveBeenLastCalledWith('webgl2', expect.objectContaining({
      powerPreference: 'low-power'
    }));

    new GLContext(canvas, { powerPreference: 'invalid' });
    expect(canvas.getContext).toHaveBeenLastCalledWith('webgl2', expect.objectContaining({
      powerPreference: 'default'
    }));
  });

  it('throttles editor rendering according to renderFpsCap while keeping true elapsed delta', () => {
    Config.ENGINE_MODE = 'editor';
    const game = new Game();
    game.isRunning = true;
    game.resourceProfile = { renderFpsCap: 30 };
    game._editorActiveUntil = 10000;
    const updateSpy = vi.spyOn(game, 'update').mockImplementation(() => {});
    const renderSpy = vi.spyOn(game, 'render').mockImplementation(() => {});
    vi.spyOn(globalThis, 'requestAnimationFrame').mockImplementation(() => 1);

    game.initLoop();
    game.loop.lastTime = 1000;
    game.loop._lastEditorRenderAt = 0;

    // Frame 1 at 1000ms -> renders immediately
    game.loop.loop(1000);
    expect(renderSpy).toHaveBeenCalledTimes(1);

    // Frame 2 at 1016ms (16ms elapsed < 33.3ms) -> skipped
    game.loop.loop(1016);
    expect(renderSpy).toHaveBeenCalledTimes(1);

    // Frame 3 at 1034ms (34ms elapsed >= 33.3ms) -> renders with ~34ms delta
    game.loop.loop(1034);
    expect(renderSpy).toHaveBeenCalledTimes(2);
    expect(updateSpy).toHaveBeenLastCalledWith(0.034);

    game.destroy();
  });

  it('ignores renderFpsCap in runtime mode and follows tickRate', () => {
    Config.ENGINE_MODE = 'runtime';
    const game = new Game();
    game.isRunning = true;
    game.world.settings.tickRate = 60;
    game.resourceProfile = { renderFpsCap: 30 };
    const renderSpy = vi.spyOn(game, 'render').mockImplementation(() => {});
    vi.spyOn(game, 'update').mockImplementation(() => {});
    vi.spyOn(globalThis, 'requestAnimationFrame').mockImplementation(() => 1);

    game.initLoop();
    game.loop.lastTime = 1000;

    game.loop.loop(1017);
    game.loop.loop(1034);
    expect(renderSpy).toHaveBeenCalledTimes(2);

    game.destroy();
  });

  it('respects suspendWhenHidden option in GameLoop._suspend', () => {
    Config.ENGINE_MODE = 'runtime';
    const game = new Game();
    game.isRunning = true;
    game.resourceProfile = { suspendWhenHidden: false };
    game.initLoop();
    game.loop.rafId = 99;
    const cancelSpy = vi.spyOn(globalThis, 'cancelAnimationFrame').mockImplementation(() => {});

    game.loop._suspend();
    expect(game.loop.isSuspended).toBe(false);
    expect(cancelSpy).not.toHaveBeenCalled();

    game.resourceProfile.suspendWhenHidden = true;
    game.loop._suspend();
    expect(game.loop.isSuspended).toBe(true);
    expect(cancelSpy).toHaveBeenCalledWith(99);

    game.destroy();
  });
});
