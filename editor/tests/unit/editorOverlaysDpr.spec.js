import { describe, it, expect, vi } from 'vitest';
import Rulers from '@core/Editor/Rulers.js';
import { TransformGeometry } from '@core/Editor/Transform/TransformGeometry.js';
import { TransformRenderer } from '@core/Editor/Transform/TransformRenderer.js';
import { SelectionRenderer } from '@core/Editor/Selection/SelectionRenderer.js';

describe('Editor Overlays - DPR Invariance & Figma-style Handles', () => {
  it('keeps Rulers thickness, tickSize, fontSize, and step constant in CSS pixels across DPRs', () => {
    const createUI = () => ({ fillRect: vi.fn(), drawText: vi.fn() });

    const runAt = (dpr) => {
      const ui = createUI();
      const game = {
        camera: { x: 0, y: 0, scale: dpr }, // 1 world unit == 1 CSS px
        renderer: {
          canvas: { width: 1000 * dpr, height: 600 * dpr },
          _getEffectiveDPR: () => dpr
        }
      };
      const rulers = new Rulers(game);
      rulers.render(ui);
      // First fillRect draws top ruler background: (0, 0, width, thickness, bgColor)
      const topBg = ui.fillRect.mock.calls[0];
      const thicknessCss = topBg[3] / dpr;
      const fontSizeCss = ui.drawText.mock.calls[0][3] / dpr;
      const step = rulers._calculateStep(game.camera.scale, dpr);
      return { thicknessCss, fontSizeCss, step };
    };

    const low = runAt(0.75);
    const high = runAt(2);

    expect(low.thicknessCss).toBeCloseTo(20);
    expect(high.thicknessCss).toBeCloseTo(20);
    expect(low.fontSizeCss).toBeCloseTo(9);
    expect(high.fontSizeCss).toBeCloseTo(9);
    expect(low.step).toBe(high.step);
  });

  it('scales TransformGeometry handle metrics proportionally to DPR', () => {
    const geomLow = new TransformGeometry(
      { camera: { scale: 0.75 }, renderer: { _getEffectiveDPR: () => 0.75 }, largeTouchHandles: false },
      {}
    );
    const geomHigh = new TransformGeometry(
      { camera: { scale: 2 }, renderer: { _getEffectiveDPR: () => 2 }, largeTouchHandles: false },
      {}
    );

    const low = geomLow.getHandleSizes();
    const high = geomHigh.getHandleSizes();

    expect(low.rResize).toBeCloseTo(high.rResize);
    expect(low.rRotate).toBeCloseTo(high.rRotate);
    expect(low.rCorner).toBeCloseTo(high.rCorner);
  });

  it('hides side bars and corner handles progressively when zoomed out (Figma-style)', () => {
    const makeShape = () => ({ drawLine: vi.fn(), drawParametricShape: vi.fn() });
    const handles = [
      { type: 'nw', x: 0, y: 0 }, { type: 'ne', x: 100, y: 0 },
      { type: 'sw', x: 0, y: 100 }, { type: 'se', x: 100, y: 100 },
      { type: 'n', x: 50, y: 0 }, { type: 's', x: 50, y: 100 },
      { type: 'w', x: 0, y: 50 }, { type: 'e', x: 100, y: 50 }
    ];
    const geometry = {
      handles,
      groupBounds: { type: 'aabb', x: 0, y: 0, w: 100, h: 100 },
      activeRotation: 0,
      isSizeLocked: false
    };
    const selection = { selectedList: [{ id: 'e1' }], transform: { mode: 'idle' } };
    const proj = new Float32Array(16);

    // 100px object at scale=1, dpr=1 -> 100 CSS px: all 8 handles shown (4 corners + 4 bars)
    const sFull = makeShape();
    new TransformRenderer(
      { camera: { scale: 1 }, renderer: { _getEffectiveDPR: () => 1 }, largeTouchHandles: false },
      selection
    ).draw(sFull, proj, geometry);
    expect(sFull.drawParametricShape).toHaveBeenCalledTimes(8);
    expect(sFull.drawLine).toHaveBeenCalledTimes(4);

    // 100px object at scale=0.25, dpr=1 -> 25 CSS px: side bars hidden, 4 corners remain
    const sMid = makeShape();
    new TransformRenderer(
      { camera: { scale: 0.25 }, renderer: { _getEffectiveDPR: () => 1 }, largeTouchHandles: false },
      selection
    ).draw(sMid, proj, geometry);
    expect(sMid.drawParametricShape).toHaveBeenCalledTimes(4);
    expect(sMid.drawLine).toHaveBeenCalledTimes(4);

    // 100px object at scale=0.1, dpr=1 -> 10 CSS px: all handles hidden, outline remains
    const sTiny = makeShape();
    new TransformRenderer(
      { camera: { scale: 0.1 }, renderer: { _getEffectiveDPR: () => 1 }, largeTouchHandles: false },
      selection
    ).draw(sTiny, proj, geometry);
    expect(sTiny.drawParametricShape).toHaveBeenCalledTimes(0);
    expect(sTiny.drawLine).toHaveBeenCalledTimes(4);
  });

  it('keeps corner handle visual size constant in CSS pixels across DPR changes', () => {
    const handles = [{ type: 'nw', x: 0, y: 0 }];
    const geometry = {
      handles,
      groupBounds: { type: 'aabb', x: 0, y: 0, w: 100, h: 100 },
      activeRotation: 0,
      isSizeLocked: false
    };
    const selection = { selectedList: [{ id: 'e1' }], transform: { mode: 'idle' } };
    const proj = new Float32Array(16);

    const sLow = { drawLine: vi.fn(), drawParametricShape: vi.fn() };
    new TransformRenderer(
      { camera: { scale: 0.75 }, renderer: { _getEffectiveDPR: () => 0.75 }, largeTouchHandles: false },
      selection
    ).draw(sLow, proj, geometry);

    const sHigh = { drawLine: vi.fn(), drawParametricShape: vi.fn() };
    new TransformRenderer(
      { camera: { scale: 2 }, renderer: { _getEffectiveDPR: () => 2 }, largeTouchHandles: false },
      selection
    ).draw(sHigh, proj, geometry);

    const sizeLow = sLow.drawParametricShape.mock.calls[0][3];
    const sizeHigh = sHigh.drawParametricShape.mock.calls[0][3];
    expect(sizeLow).toBeCloseTo(7);
    expect(sizeHigh).toBeCloseTo(7);
  });

  it('keeps SelectionRenderer outline thickness constant in CSS pixels across DPR changes', () => {
    const makeShape = () => ({ drawLine: vi.fn(), _fillConvexPolygon: vi.fn() });
    const proj = new Float32Array(16);
    const marquee = { x: 0, y: 0, w: 100, h: 100 };

    const sLow = makeShape();
    new SelectionRenderer(
      { camera: { scale: 0.75 }, renderer: { _getEffectiveDPR: () => 0.75 } },
      {}
    ).draw(sLow, proj, [], null, marquee);

    const sHigh = makeShape();
    new SelectionRenderer(
      { camera: { scale: 2 }, renderer: { _getEffectiveDPR: () => 2 } },
      {}
    ).draw(sHigh, proj, [], null, marquee);

    expect(sLow.drawLine.mock.calls[0][5]).toBeCloseTo(1.5);
    expect(sHigh.drawLine.mock.calls[0][5]).toBeCloseTo(1.5);
  });
});
