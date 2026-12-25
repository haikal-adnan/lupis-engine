import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import Game from '@core/Core/Game.js';
import RenderUtils from '@core/Renderer/Scene/RenderUtils.js';
import PointerRaycast from '@core/System/PointerRaycast.js';
import { DEFAULT_PROJECT_PAYLOAD } from '@core/Schema/defaultProject.js';
import { generateStandaloneIndexHtml } from '@/features/export/webExporter.js';

describe('Mobile Phase 2 — Scale Mode (Fit/Expand), Viewport, Orientation & Fullscreen', () => {
  describe('DEFAULT_PROJECT_PAYLOAD UI defaults', () => {
    it('defines scaleMode, orientation, and showFullscreenButton defaults', () => {
      const ui = DEFAULT_PROJECT_PAYLOAD.project.settings.ui;
      expect(ui.scaleMode).toBe('fit');
      expect(ui.orientation).toBe('auto');
      expect(ui.showFullscreenButton).toBe(true);
    });
  });

  describe('Expand scaling in RenderUtils & PointerRaycast', () => {
    it('anchors root UI entities to expanded _uiViewport edges in expand mode', () => {
      const topRightBtn = {
        id: 'btn_menu',
        layerId: 'layer_ui',
        active: true,
        visible: true,
        components: {
          UITransform: { x: -40, y: 40, anchorX: 1, anchorY: 0, pivotX: 0.5, pivotY: 0.5, width: 64, height: 64 }
        }
      };
      const bottomDialog = {
        id: 'dialog_box',
        layerId: 'layer_ui',
        active: true,
        visible: true,
        components: {
          UITransform: { x: 0, y: -100, anchorX: 0.5, anchorY: 1, pivotX: 0.5, pivotY: 0.5, width: 900, height: 180 }
        }
      };

      const world = {
        entities: [topRightBtn, bottomDialog],
        layersUI: [{ id: 'layer_ui', active: true, visible: true, entities: [topRightBtn, bottomDialog] }],
        settings: {
          ui: { width: 1280, height: 720, scaleMode: 'expand' }
        },
        _uiViewport: { width: 1600, height: 720 }
      };

      const absBtn = RenderUtils.calculateAbsoluteTransform(topRightBtn, world);
      expect(absBtn.x).toBe(1560);
      expect(absBtn.y).toBe(40);

      const absDialog = RenderUtils.calculateAbsoluteTransform(bottomDialog, world);
      expect(absDialog.x).toBe(800);
      expect(absDialog.y).toBe(620);

      // In fit mode, _uiViewport is ignored and reference 1280x720 is used
      world.settings.ui.scaleMode = 'fit';
      const fitBtn = RenderUtils.calculateAbsoluteTransform(topRightBtn, world);
      expect(fitBtn.x).toBe(1240);
      expect(fitBtn.y).toBe(40);
    });

    it('keeps PointerRaycast accurate on expanded viewport corners', () => {
      const game = new Game();
      const canvas = document.createElement('canvas');
      canvas.width = 1600;
      canvas.height = 720;
      game.setCanvas(canvas);

      const cornerBtn = {
        id: 'btn_fs',
        scriptId: 'FullscreenBtn',
        layerId: 'layer_ui',
        active: true,
        visible: true,
        components: {
          UITransform: { x: -40, y: 40, anchorX: 1, anchorY: 0, pivotX: 0.5, pivotY: 0.5, width: 80, height: 80 }
        }
      };

      game.world.settings.ui = { width: 1280, height: 720, scaleMode: 'expand' };
      game.world._uiViewport = { width: 1600, height: 720 };
      game.world.layersUI = [{ id: 'layer_ui', active: true, visible: true, entities: [cornerBtn] }];
      game.world.entities = [cornerBtn];

      // Pointer at expanded top-right (1560, 40) hits the button
      game.input.getPointer = () => ({ x: 1560, y: 40, down: false });
      expect(PointerRaycast.isPointerOver(game, cornerBtn, true)).toBe(true);
      expect(PointerRaycast.isPointerOver(game, cornerBtn, false)).toBe(true);

      // Pointer at old 16:9 top-right (1240, 40) misses
      game.input.getPointer = () => ({ x: 1240, y: 40, down: false });
      expect(PointerRaycast.isPointerOver(game, cornerBtn, true)).toBe(false);

      game.destroy();
    });
  });

  describe('Fullscreen API fallback & orientation lock', () => {
    let game;
    let origReq;
    let origWebkitReq;
    let origMsReq;
    let origEnabled;
    let origWebkitEnabled;
    let origOrientation;

    beforeEach(() => {
      game = new Game();
      origReq = document.documentElement.requestFullscreen;
      origWebkitReq = document.documentElement.webkitRequestFullscreen;
      origMsReq = document.documentElement.msRequestFullscreen;
      origEnabled = document.fullscreenEnabled;
      origWebkitEnabled = document.webkitFullscreenEnabled;
      origOrientation = window.screen.orientation;
    });

    afterEach(() => {
      game.destroy();
      document.documentElement.requestFullscreen = origReq;
      document.documentElement.webkitRequestFullscreen = origWebkitReq;
      document.documentElement.msRequestFullscreen = origMsReq;
      Object.defineProperty(document, 'fullscreenEnabled', { value: origEnabled, configurable: true });
      Object.defineProperty(document, 'webkitFullscreenEnabled', { value: origWebkitEnabled, configurable: true });
      Object.defineProperty(window.screen, 'orientation', { value: origOrientation, configurable: true });
      vi.restoreAllMocks();
    });

    it('returns early with warning when Fullscreen API is unavailable (iOS Safari)', () => {
      document.documentElement.requestFullscreen = undefined;
      document.documentElement.webkitRequestFullscreen = undefined;
      document.documentElement.msRequestFullscreen = undefined;
      Object.defineProperty(document, 'fullscreenEnabled', { value: false, configurable: true });
      Object.defineProperty(document, 'webkitFullscreenEnabled', { value: false, configurable: true });

      const spy = vi.fn();
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
      game.events.on('screen:change', spy);

      expect(game.isFullscreenSupported()).toBe(false);
      game.changeScreen('fullscreen');
      expect(spy).toHaveBeenCalledWith({ mode: 'fullscreen' });
      expect(warnSpy).toHaveBeenCalled();
    });

    it('locks screen orientation after entering fullscreen when configured', async () => {
      const lockMock = vi.fn(() => Promise.resolve());
      const reqMock = vi.fn(() => Promise.resolve());
      document.documentElement.requestFullscreen = reqMock;
      Object.defineProperty(document, 'fullscreenElement', { value: null, configurable: true });
      Object.defineProperty(window.screen, 'orientation', {
        value: { lock: lockMock, unlock: vi.fn() },
        configurable: true
      });
      game.world.settings.ui = { width: 1280, height: 720, orientation: 'landscape' };

      game.changeScreen('fullscreen');
      await Promise.resolve();
      await Promise.resolve();

      expect(reqMock).toHaveBeenCalled();
      expect(lockMock).toHaveBeenCalledWith('landscape');
    });
  });

  describe('Standalone HTML shell (webExporter)', () => {
    it('includes viewport-fit=cover, 100dvh, safe-area insets, fullscreen button, rotate overlay, and display config', () => {
      const html = generateStandaloneIndexHtml('VN Mobile', 'release', 720, 1280, {
        scaleMode: 'expand',
        orientation: 'portrait',
        showFullscreenButton: true
      });

      expect(html).toContain('viewport-fit=cover');
      expect(html).toContain('100dvh');
      expect(html).toContain('env(safe-area-inset-top');
      expect(html).toContain('id="fullscreen_btn"');
      expect(html).toContain('id="rotate_overlay"');
      expect(html).toContain('scaleMode: "expand"');
      expect(html).toContain('orientation: "portrait"');
      expect(html).toContain('showFullscreenButton: true');
    });

    it('defaults safely to fit, auto, showFullscreenButton true when omitted', () => {
      const html = generateStandaloneIndexHtml('Legacy Game', 'release', 1920, 1080);
      expect(html).toContain('scaleMode: "fit"');
      expect(html).toContain('orientation: "auto"');
      expect(html).toContain('showFullscreenButton: true');
    });
  });
});
