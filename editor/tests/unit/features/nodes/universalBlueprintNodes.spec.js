import { describe, it, expect } from 'vitest'
import { findBlueprintByType } from '@/features/nodes/library/blueprints/index.js'
import { createShapeBuilder } from '@core/Script/Context/ShapeContextHandler.js'

const runNode = (type, inputs = {}, context = {}) => {
  const bp = findBlueprintByType(type)
  expect(bp).toBeTruthy()
  const outputs = {}
  const ctx = {
    assert: {
      exists: (v, msg) => {
        if (v === null || v === undefined) throw new Error(msg || 'missing')
        return v
      },
      hasComponent: (ent, name) => {
        const comp = ent?.components?.[name]
        if (!comp) throw new Error(`Missing component ${name}`)
        return comp
      }
    },
    ...context
  }
  // eslint-disable-next-line no-new-func
  new Function('inputs', 'outputs', 'context', 'node', bp.defaultData.data.code)(inputs, outputs, ctx, bp.defaultData)
  return outputs
}

describe('Universal blueprint nodes', () => {
  it('listFill creates arrays filled with primitives or cloned objects', () => {
    expect(runNode('listFill', { length: 4, value: 0 }).result).toEqual([0, 0, 0, 0])

    const objs = runNode('listFill', { length: 2, value: '{"hp":10}' }).result
    expect(objs).toEqual([{ hp: 10 }, { hp: 10 }])
    objs[0].hp = 5
    expect(objs[1].hp).toBe(10)
  })

  it('listFilterByField filters objects and maps with relational and contains operators', () => {
    const items = [
      { name: 'Sword', cost: 100, unlocked: true },
      { name: 'Shield', cost: 50, unlocked: false },
      new Map([['name', 'Ice Bow'], ['cost', 150], ['unlocked', true]])
    ]

    const eqRes = runNode('listFilterByField', { list: items, field: 'unlocked', op: '==', value: 'true' })
    expect(eqRes.count).toBe(2)

    const gtRes = runNode('listFilterByField', { list: items, field: 'cost', op: '>', value: 75 })
    expect(gtRes.count).toBe(2)

    const strRes = runNode('listFilterByField', { list: items, field: 'name', op: 'contains', value: 'bow' })
    expect(strRes.count).toBe(1)
  })

  it('listSortByField sorts numeric and string fields without mutating the source array', () => {
    const src = [
      { name: 'B', score: 20 },
      { name: 'A', score: 100 },
      { name: 'C', score: 5 }
    ]

    const desc = runNode('listSortByField', { list: src, field: 'score', order: 'desc' }).result
    expect(desc.map(i => i.name)).toEqual(['A', 'B', 'C'])
    expect(src.map(i => i.name)).toEqual(['B', 'A', 'C'])

    const asc = runNode('listSortByField', { list: src, field: 'name', order: 'asc' }).result
    expect(asc.map(i => i.name)).toEqual(['A', 'B', 'C'])
  })

  it('shapeDrawRectBatch and shapeClearElements use ShapeContextHandler and emit fresh arrays', () => {
    const entity = {
      components: {
        Transform: { width: 200, height: 100 },
        ShapeRenderer: { type: 'custom', elements: [] }
      }
    }
    const ctx = {
      entity: { get: () => entity },
      shape: {
        begin: (e) => createShapeBuilder(e),
        clear: (e) => { e.components.ShapeRenderer.elements = [] }
      }
    }

    const out = runNode('shapeDrawRectBatch', {
      targetEntity: 'self',
      rects: [{ x: 0, y: 0, w: 50, h: 25, color: '#ff0000' }],
      pixelWidth: 0,
      pixelHeight: 0
    }, ctx)
    expect(out.execOut).toBe(true)
    const firstRef = entity.components.ShapeRenderer.elements
    expect(firstRef.length).toBe(5)
    expect(firstRef[2]).toMatchObject({ x: 25, y: 25 })
    expect(firstRef[4]).toMatchObject({ type: 'polygon', fillColor: '#ff0000' })

    runNode('shapeDrawRectBatch', {
      targetEntity: 'self',
      rects: [{ x: 0, y: 0, w: 100, h: 50 }],
      pixelWidth: 100,
      pixelHeight: 50
    }, ctx)
    expect(entity.components.ShapeRenderer.elements).not.toBe(firstRef)
    expect(entity.components.ShapeRenderer.elements[2]).toMatchObject({ x: 100, y: 100 })

    runNode('shapeClearElements', { targetEntity: 'self' }, ctx)
    expect(entity.components.ShapeRenderer.elements).toEqual([])
  })

  it('shapeSetTint updates base color and optionally replaces polygon fillColor with a new array ref', () => {
    const oldEls = [
      { id: 'pt1', type: 'point', x: 0, y: 0 },
      { id: 'poly1', type: 'polygon', points: ['pt1'], fillColor: '#111111' }
    ]
    const entity = {
      components: {
        ShapeRenderer: { color: '#ffffff', elements: oldEls }
      }
    }
    const ctx = { entity: { get: () => entity } }

    runNode('shapeSetTint', { targetEntity: 'self', color: '#00ff00', overrideElements: false }, ctx)
    expect(entity.components.ShapeRenderer.color).toBe('#00ff00')
    expect(entity.components.ShapeRenderer.elements[1].fillColor).toBe('#111111')

    runNode('shapeSetTint', { targetEntity: 'self', color: '#ff00ff', overrideElements: true }, ctx)
    expect(entity.components.ShapeRenderer.color).toBe('#ff00ff')
    expect(entity.components.ShapeRenderer.elements).not.toBe(oldEls)
    expect(entity.components.ShapeRenderer.elements[1].fillColor).toBe('#ff00ff')
  })

  it('uiBarSetFill clamps ratio to [0, 1] and updates UITransform width', () => {
    const entity = { components: { UITransform: { width: 200 } } }
    const ctx = { entity: { get: () => entity } }

    const half = runNode('uiBarSetFill', { targetEntity: 'self', value: 25, maxValue: 50, maxWidth: 160 }, ctx)
    expect(half).toEqual({ ratio: 0.5, width: 80, execOut: true })
    expect(entity.components.UITransform.width).toBe(80)

    const clamped = runNode('uiBarSetFill', { targetEntity: 'self', value: 120, maxValue: 50, maxWidth: 160 }, ctx)
    expect(clamped).toEqual({ ratio: 1, width: 160, execOut: true })

    const zeroMax = runNode('uiBarSetFill', { targetEntity: 'self', value: 10, maxValue: 0, maxWidth: 160 }, ctx)
    expect(zeroMax).toEqual({ ratio: 0, width: 0, execOut: true })
  })

  it('findEntitiesInRadius returns matching entities, nearest entity, nearestId, and count', () => {
    const e1 = { id: 'e1', scriptId: 'far' }
    const e2 = { id: 'e2', scriptId: 'near' }
    const ctx = {
      collider: {
        findInRadius: () => [
          { entity: e1, distSq: 2500, dx: 50, dy: 0 },
          { entity: e2, distSq: 100, dx: 10, dy: 0 }
        ]
      }
    }

    const res = runNode('findEntitiesInRadius', { originX: 0, originY: 0, radius: 100, tag: 'enemy' }, ctx)
    expect(res.count).toBe(2)
    expect(res.entities).toEqual([e1, e2])
    expect(res.nearest).toBe(e2)
    expect(res.nearestId).toBe('near')
  })

  it('stateMachineGuard routes execution for CSV and JSON array allowedStates', () => {
    const ok = runNode('stateMachineGuard', { state: 'playing', allowedStates: 'ready, playing' })
    expect(ok).toEqual({ allowed: true, onAllowed: true, onBlocked: false })

    const blocked = runNode('stateMachineGuard', { state: 'paused', allowedStates: '["ready","playing"]' })
    expect(blocked).toEqual({ allowed: false, onAllowed: false, onBlocked: true })
  })
})
