import { describe, it, expect } from 'vitest';
import { createShapeBuilder } from '@core/Script/Context/ShapeContextHandler.js';
import ContextSystem from '@core/Script/ContextSystem.js';

describe('ShapeContextHandler (pixel-space dynamic custom shape builder)', () => {
  function makeEntity(width = 300, height = 600) {
    return {
      id: 'board',
      components: {
        Transform: { x: 0, y: 0, width, height },
        ShapeRenderer: { type: 'rect', lockToTransform: true, elements: [] }
      }
    };
  }

  it('converts pixel-space rect coordinates into normalized 100/w and 100/h space', () => {
    const entity = makeEntity(200, 400);
    const elements = createShapeBuilder(entity)
      .rect(0, 0, 50, 100, { fillColor: '#38BDF8', strokeWidth: 2 })
      .commit();

    expect(entity.components.ShapeRenderer.type).toBe('custom');
    expect(entity.components.ShapeRenderer.lockToTransform).toBe(false);
    expect(entity.components.ShapeRenderer.elements).toBe(elements);

    const pts = elements.filter((e) => e.type === 'point');
    const polys = elements.filter((e) => e.type === 'polygon');
    expect(pts.length).toBe(4);
    expect(polys.length).toBe(1);
    // 50 / 200 * 100 = 25, 100 / 400 * 100 = 25
    expect(pts[2].x).toBeCloseTo(25, 4);
    expect(pts[2].y).toBeCloseTo(25, 4);
    expect(polys[0].fillColor).toBe('#38BDF8');
    expect(polys[0].strokeWidth).toBe(2);
  });

  it('builds a native SDF circle element scaled in entity space', () => {
    const entity = makeEntity(400, 200);
    const elements = createShapeBuilder(entity)
      .circle(0, 0, 50, { fillColor: '#FFFFFF', strokeWidth: 3 })
      .commit();

    const pts = elements.filter((e) => e.type === 'point');
    const circles = elements.filter((e) => e.type === 'circle');
    expect(pts.length).toBe(2);
    expect(circles.length).toBe(1);
    expect(pts[0].x).toBeCloseTo(0, 4);
    expect(pts[0].y).toBeCloseTo(0, 4);
    // +x radius: 50 / 400 * 100 = 12.5
    expect(pts[1].x).toBeCloseTo(12.5, 4);
    expect(pts[1].y).toBeCloseTo(0, 4);
    expect(circles[0].pCenter).toBe(pts[0].id);
    expect(circles[0].pEdge).toBe(pts[1].id);
    expect(circles[0].fillColor).toBe('#FFFFFF');
    expect(circles[0].strokeWidth).toBe(3);
  });

  it('renders 1D and 2D grids skipping empty cells and applying palette colors', () => {
    const entity = makeEntity(100, 100);
    const elements = createShapeBuilder(entity)
      .grid(2, 2, 30, 30, [1, 0, 0, 2], { gap: 2, palette: { 1: '#FF0000', 2: '#00FF00' } })
      .commit();

    const polys = elements.filter((e) => e.type === 'polygon');
    expect(polys.length).toBe(2);
    expect(polys[0].fillColor).toBe('#FF0000');
    expect(polys[1].fillColor).toBe('#00FF00');

    const el2d = createShapeBuilder(entity)
      .grid(2, 2, 20, 20, [[0, '#123456'], [0, 0]])
      .commit();
    const polys2d = el2d.filter((e) => e.type === 'polygon');
    expect(polys2d.length).toBe(1);
    expect(polys2d[0].fillColor).toBe('#123456');
  });

  it('always assigns a new array reference on commit and clear for _topologyCache correctness', () => {
    const entity = makeEntity(100, 100);
    const game = {
      entitySystem: { getEntity: (id) => (id === 'board' ? entity : null) },
      world: { entities: [entity] }
    };
    game.contextSystem = new ContextSystem(game);
    const ctx = game.contextSystem.createExecutionContext({ owner: entity, _isScriptActive: () => true, _registeredEvents: [] }, { id: 'n1' });

    const builder = ctx.shape.begin('self').rect(0, 0, 10, 10, { fillColor: '#FFF' });
    const ref1 = builder.commit();
    const ref2 = builder.commit();
    expect(ref1).not.toBe(ref2);
    expect(entity.components.ShapeRenderer.elements).toBe(ref2);

    ctx.shape.clear('board');
    expect(entity.components.ShapeRenderer.elements).toEqual([]);
    expect(entity.components.ShapeRenderer.elements).not.toBe(ref2);
  });
});
