import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { createPinia, setActivePinia } from 'pinia';
import Config from '@core/Core/Config.js';
import Game from '@core/Core/Game.js';
import CameraController from '@core/Editor/CameraController.js';
import SelectionTool from '@core/Editor/SelectionTool.js';
import TransformTool from '@core/Editor/TransformTool.js';
import { TransformGeometry } from '@core/Editor/Transform/TransformGeometry.js';
import PointerCoordinates from '@core/Editor/PointerCoordinates.js';
import { usePreview } from '@/composables/usePreview.js';
import { useMobileEditor } from '@/composables/useMobileEditor.js';
import { useWorkspaceStore } from '@workspaces/workspaces.js';

describe('Mobile Editor Phase E3 — Viewport Touch, Pan Mode, Large Handles & In-Page Preview', () => {
  const prevMode = Config.ENGINE_MODE;

  beforeEach(() => {
    Config.ENGINE_MODE = 'editor';
    setActivePinia(createPinia());
    localStorage.clear();
  });

  afterEach(() => {
    Config.ENGINE_MODE = prevMode;
    vi.restoreAllMocks();
  });

  it('pans camera with 1 finger when panToolActive is true and locks Selection/Transform', () => {
    const game = new Game();
    const canvas = document.createElement('canvas');
    canvas.width = 1000;
    canvas.height = 500;
    game.setCanvas(canvas);
    game.camera.x = 500;
    game.camera.y = 250;
    game.camera.scale = 1;

    const cc = new CameraController(game.camera, canvas, game.input);
    cc.panToolActive = true;
    game.cameraController = cc;

    // Simulate 1-finger drag right by +40, down by +20
    game.input.touch.active = true;
    game.input.touch.touches = [{ id: 1, x: 100, y: 100 }];
    cc.update();

    game.input.touch.touches = [{ id: 1, x: 140, y: 120 }];
    cc.update();

    expect(game.camera.x).toBe(460);
    expect(game.camera.y).toBe(230);

    // SelectionTool and TransformTool must abort while panToolActive
    const sel = new SelectionTool(game.world, game, canvas, null, game.input, null);
    sel.active = true;
    sel.isPointerDown = true;
    sel.update();
    expect(sel.isPointerDown).toBe(false);

    const tr = new TransformTool(sel, game.world, game, canvas, null, game.input);
    tr.active = true;
    const resetSpy = vi.spyOn(tr, 'resetDrag');
    tr.update();
    expect(resetSpy).toHaveBeenCalled();

    game.destroy();
  });

  it('supports two-finger pan alongside pinch zoom in CameraController', () => {
    const game = new Game();
    const canvas = document.createElement('canvas');
    canvas.width = 1000;
    canvas.height = 500;
    game.setCanvas(canvas);
    game.camera.x = 500;
    game.camera.y = 250;
    game.camera.scale = 1;

    const cc = new CameraController(game.camera, canvas, game.input);
    game.input.touch.active = true;
    game.input.touch.touches = [
      { id: 1, x: 400, y: 200 },
      { id: 2, x: 600, y: 200 }
    ];
    cc.update();

    // Move both fingers +50px X, -30px Y (same distance -> pure two-finger pan)
    game.input.touch.touches = [
      { id: 1, x: 450, y: 170 },
      { id: 2, x: 650, y: 170 }
    ];
    cc.update();

    expect(game.camera.x).toBeLessThan(500);
    expect(game.camera.y).toBeGreaterThan(250);

    game.destroy();
  });

  it('centers and scales camera in fitView()', () => {
    const game = new Game();
    const canvas = document.createElement('canvas');
    canvas.width = 1000;
    canvas.height = 500;
    game.setCanvas(canvas);
    game.world.settings.ui = { width: 1280, height: 720 };

    const cc = new CameraController(game.camera, canvas, game.input);
    cc.fitView(game.world);

    expect(game.camera.x).toBe(640);
    expect(game.camera.y).toBe(360);
    expect(game.camera.scale).toBeCloseTo((500 * 0.9) / 720, 4);

    game.destroy();
  });

  it('doubles transform handle sizes when largeTouchHandles is enabled', () => {
    const game = new Game();
    game.camera.scale = 1;
    const geom = new TransformGeometry(game, game.world);

    game.largeTouchHandles = false;
    const normal = geom.getHandleSizes();

    game.largeTouchHandles = true;
    const large = geom.getHandleSizes();

    expect(large.rResize).toBe(normal.rResize * 2);
    expect(large.rRotate).toBe(normal.rRotate * 2);
    expect(large.capLen).toBe(normal.capLen * 2);
    expect(large.rCorner).toBe(normal.rCorner * 2);

    game.destroy();
  });

  it('updates PointerCoordinates via pointer events and cleans up on destroy', () => {
    const game = new Game();
    const canvas = document.createElement('canvas');
    const pc = new PointerCoordinates(game, { canvas });

    const evt = new Event('pointermove');
    evt.clientX = 123;
    evt.clientY = 456;
    window.dispatchEvent(evt);

    expect(pc.mouseX).toBe(123);
    expect(pc.mouseY).toBe(456);
    pc.destroy();
    game.destroy();
  });

  it('opens in-page preview when inPagePreview pref is true or popup is blocked', async () => {
    const workspaceStore = useWorkspaceStore();
    workspaceStore.activeProjectId = 'proj_vn_1';

    const mobile = useMobileEditor();
    mobile.mobilePrefs.inPagePreview = true;
    const preview = usePreview();

    const openSpy = vi.spyOn(window, 'open').mockReturnValue(null);
    await preview.openOrUpdatePreview();

    expect(openSpy).not.toHaveBeenCalled();
    expect(preview.isInPagePreviewOpen.value).toBe(true);
    expect(preview.inPagePreviewUrl.value).toContain('/preview/index.html?projectId=proj_vn_1');

    preview.closeInPagePreview();
    expect(preview.isInPagePreviewOpen.value).toBe(false);

    // Fallback when popup blocked
    mobile.mobilePrefs.inPagePreview = false;
    await preview.openOrUpdatePreview();
    expect(openSpy).toHaveBeenCalled();
    expect(preview.isInPagePreviewOpen.value).toBe(true);
    preview.closeInPagePreview();
  });
});
