import { describe, it, expect, vi } from 'vitest';
import { findBlueprintByType } from '@nodes/library/blueprints/index.js';
import ColliderSystem from '../../../../../core/System/ColliderSystem.js';

function runNode(type, inputs = {}, extraContext = {}) {
  const bp = findBlueprintByType(type);
  if (!bp) throw new Error(`Blueprint not found: ${type}`);
  const outputs = {};
  const defaults = bp.defaultData?.data?.values || {};
  const mergedInputs = { ...defaults, ...inputs };
  const context = {
    state: {},
    dt: 1 / 60,
    deltaTime: 1 / 60,
    assert: {
      exists: (v) => {
        if (!v) throw new Error('Entity not found');
        return v;
      },
      hasComponent: (e, name) => {
        const c = e?.components?.[name];
        if (!c) throw new Error(`Missing component ${name}`);
        return c;
      }
    },
    ...extraContext
  };
  const fn = new Function('inputs', 'outputs', 'context', 'node', bp.defaultData.data.code);
  fn(mergedInputs, outputs, context, bp.defaultData);
  return outputs;
}

describe('Phase 1 Primitive Blueprint Nodes', () => {
  describe('Math Primitives', () => {
    it('evaluates mathUnary operations', () => {
      expect(runNode('mathUnary', { value: -5, operation: 'abs' }).result).toBe(5);
      expect(runNode('mathUnary', { value: -3, operation: 'sign' }).result).toBe(-1);
      expect(runNode('mathUnary', { value: 2.9, operation: 'floor' }).result).toBe(2);
      expect(runNode('mathUnary', { value: 2.1, operation: 'ceil' }).result).toBe(3);
      expect(runNode('mathUnary', { value: 9, operation: 'sqrt' }).result).toBe(3);
      expect(runNode('mathUnary', { value: -4, operation: 'sqrt' }).result).toBe(0);
      expect(runNode('mathUnary', { value: 7, operation: 'negate' }).result).toBe(-7);
    });

    it('evaluates mathMinMax and mathMod', () => {
      expect(runNode('mathMinMax', { a: 4, b: 9, mode: 'min' }).result).toBe(4);
      expect(runNode('mathMinMax', { a: 4, b: 9, mode: 'max' }).result).toBe(9);
      expect(runNode('mathMod', { a: 10, b: 3 }).result).toBe(1);
      expect(runNode('mathMod', { a: 10, b: 0 }).result).toBe(0);
    });

    it('evaluates mathLerp in lerp and move_towards modes', () => {
      expect(runNode('mathLerp', { current: 0, target: 10, amount: 0.25, mode: 'lerp' }).result).toBe(2.5);
      expect(runNode('mathLerp', { current: 0, target: 10, amount: 3, mode: 'move_towards' }).result).toBe(3);
      expect(runNode('mathLerp', { current: 8, target: 10, amount: 5, mode: 'move_towards' }).result).toBe(10);
      expect(runNode('mathLerp', { current: 10, target: 0, amount: 4, mode: 'move_towards' }).result).toBe(6);
    });

    it('evaluates mathTrig operations', () => {
      expect(runNode('mathTrig', { value: 0, operation: 'sin' }).result).toBeCloseTo(0);
      expect(runNode('mathTrig', { value: 0, operation: 'cos' }).result).toBeCloseTo(1);
      expect(runNode('mathTrig', { value: 1, y: 1, operation: 'atan2' }).result).toBeCloseTo(Math.PI / 4);
      expect(runNode('mathTrig', { value: 180, operation: 'degToRad' }).result).toBeCloseTo(Math.PI);
      expect(runNode('mathTrig', { value: Math.PI, operation: 'radToDeg' }).result).toBeCloseTo(180);
    });

    it('evaluates vectorNormalize including zero vector', () => {
      const n = runNode('vectorNormalize', { x: 3, y: 4 });
      expect(n.x).toBeCloseTo(0.6);
      expect(n.y).toBeCloseTo(0.8);
      expect(n.length).toBeCloseTo(5);

      const z = runNode('vectorNormalize', { x: 0, y: 0 });
      expect(z).toEqual({ x: 0, y: 0, length: 0 });
    });

    it('evaluates mathPingPong across multiple periods and negative values', () => {
      expect(runNode('mathPingPong', { value: 0, min: 0, max: 10 }).result).toBe(0);
      expect(runNode('mathPingPong', { value: 10, min: 0, max: 10 }).result).toBe(10);
      expect(runNode('mathPingPong', { value: 13, min: 0, max: 10 }).result).toBe(7);
      expect(runNode('mathPingPong', { value: 25, min: 0, max: 10 }).result).toBe(5);
      expect(runNode('mathPingPong', { value: -2, min: 0, max: 10 }).result).toBe(2);
      expect(runNode('mathPingPong', { value: 5, min: 10, max: 10 }).result).toBe(10);
    });
  });

  describe('Input Primitives', () => {
    it('supports down, justPressed, and justReleased modes in getKeyState', () => {
      const keyboard = {
        isDown: vi.fn((k) => k === 'space'),
        isPressed: vi.fn((k) => k === 'j'),
        isReleased: vi.fn((k) => k === 'k')
      };
      const ctx = { input: { keyboard } };

      expect(runNode('getKeyState', { key: ' ', mode: 'down' }, ctx).isDown).toBe(true);
      expect(runNode('getKeyState', { key: 'j', mode: 'justPressed' }, ctx).isDown).toBe(true);
      expect(runNode('getKeyState', { key: 'space', mode: 'justPressed' }, ctx).isDown).toBe(false);
      expect(runNode('getKeyState', { key: 'k', mode: 'justReleased' }, ctx).isDown).toBe(true);
    });

    it('reads world and screen pointer coordinates in getPointerPosition', () => {
      const out = runNode('getPointerPosition', {}, {
        input: {
          getPointerWorld: () => ({ x: 250, y: -40, screenX: 120, screenY: 80, down: true })
        }
      });
      expect(out).toEqual({ worldX: 250, worldY: -40, screenX: 120, screenY: 80, isDown: true });

      const empty = runNode('getPointerPosition', {}, { input: { getPointerWorld: () => null, getPointer: () => null } });
      expect(empty).toEqual({ worldX: 0, worldY: 0, screenX: 0, screenY: 0, isDown: false });
    });
  });

  describe('Physics & Spatial Primitives', () => {
    it('applies instantaneous velocity impulse with optional mass division', () => {
      const ent = { id: 'p', components: { Physics: { velocityX: 10, velocityY: -5, mass: 2 } } };
      const ctx = { entity: { get: () => ent } };

      runNode('applyImpulse', { targetEntity: 'self', impulseX: 20, impulseY: 10, useMass: false }, ctx);
      expect(ent.components.Physics.velocityX).toBe(30);
      expect(ent.components.Physics.velocityY).toBe(5);

      runNode('applyImpulse', { targetEntity: 'self', impulseX: 20, impulseY: -10, useMass: true }, ctx);
      expect(ent.components.Physics.velocityX).toBe(40);
      expect(ent.components.Physics.velocityY).toBe(0);
    });

    it('sets oneWayTag on entity and Physics in moveAndSlide without wiping when empty', () => {
      const ent = {
        id: 'player',
        components: {
          Physics: { enabled: true, velocityX: 0, velocityY: 0, gravityScale: 1, isGrounded: true, collisionInfo: {} }
        }
      };
      const ctx = { entity: { get: () => ent }, collider: { moveAndSlide: vi.fn() } };

      runNode('moveAndSlide', { targetEntity: 'self', velocityX: 100, velocityY: 0, oneWayTag: 'platform_1way' }, ctx);
      expect(ent._oneWayTag).toBe('platform_1way');
      expect(ent.components.Physics._oneWayTag).toBe('platform_1way');

      runNode('moveAndSlide', { targetEntity: 'self', velocityX: 50, velocityY: 0, oneWayTag: '' }, ctx);
      expect(ent._oneWayTag).toBe('platform_1way');
    });

    it('queries entities in box and circle via overlapArea and ColliderSystem.findEntitiesInBox', () => {
      const entities = [
        { id: 'e1', scriptId: 'enemy_1', active: true, tags: ['enemy'], components: { Transform: { x: 10, y: 10 } } },
        { id: 'e2', scriptId: 'enemy_2', active: true, tags: ['enemy'], components: { Transform: { x: 200, y: 200 } } },
        { id: 'e3', scriptId: 'coin_1', active: true, tags: ['coin'], components: { Transform: { x: 5, y: 5 } } }
      ];
      const cs = new ColliderSystem({ world: { entities, layersWorld: [], layersUI: [] } });
      cs.getBounds = () => [];

      const boxHits = cs.findEntitiesInBox(0, 0, 50, 50, 'enemy');
      expect(boxHits.map(e => e.id)).toEqual(['e1']);

      const ctx = {
        entity: { get: (id) => entities.find(e => e.id === id || e.scriptId === id) || null },
        collider: {
          findInBox: (x, y, w, h, tag, opts) => cs.findEntitiesInBox(x, y, w, h, tag, opts),
          findInRadius: (x, y, r, tag, opts) => cs.findEntitiesInRadius(x, y, r, tag, opts)
        }
      };

      const boxOut = runNode('overlapArea', { originX: 0, originY: 0, shape: 'box', width: 50, height: 50, tag: 'enemy' }, ctx);
      expect(boxOut.hasHit).toBe(true);
      expect(boxOut.count).toBe(1);
      expect(boxOut.entityIds).toEqual(['enemy_1']);

      const excluded = runNode('overlapArea', { originX: 0, originY: 0, shape: 'circle', radius: 50, tag: 'enemy', excludeEntity: 'enemy_1' }, ctx);
      expect(excluded.hasHit).toBe(false);
      expect(excluded.count).toBe(0);
    });
  });

  describe('String Primitives', () => {
    it('evaluates stringSubstring, stringSplit, and stringContains', () => {
      expect(runNode('stringSubstring', { value: 'LupisEngine', start: 0, end: 5 }).result).toBe('Lupis');
      expect(runNode('stringSubstring', { value: 'LupisEngine', start: 5, end: -1 }).result).toBe('Engine');

      const split = runNode('stringSplit', { value: 'a,b,c', separator: ',' });
      expect(split).toEqual({ items: ['a', 'b', 'c'], count: 3 });
      expect(runNode('stringSplit', { value: '', separator: ',' })).toEqual({ items: [], count: 0 });

      expect(runNode('stringContains', { value: 'Hello World', search: 'world', caseSensitive: false })).toEqual({ result: true, index: 6 });
      expect(runNode('stringContains', { value: 'Hello World', search: 'world', caseSensitive: true })).toEqual({ result: false, index: -1 });
    });
  });
});
