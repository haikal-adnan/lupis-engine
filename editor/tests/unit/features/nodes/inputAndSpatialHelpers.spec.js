import { describe, it, expect, vi } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
import { mount } from '@vue/test-utils';
import Keyboard from '@core/Input/Keyboard.js';
import ColliderSystem from '@core/System/ColliderSystem.js';
import ContextSystem from '@core/Script/ContextSystem.js';
import KeyboardMapperInspector from '@nodes/inspector/layouts/custom/KeyboardMapperInspector.vue';
import { useScriptStore } from '@scripts/scripts.js';

describe('Input Timestamps, DAS/ARR & Circle Spatial Helpers', () => {
  it('Keyboard captures native press and release timestamps and clears on blur', () => {
    const kbd = new Keyboard({}, null);
    kbd._down({ key: ' ', timeStamp: 1234.5, target: null, shiftKey: false, altKey: false, ctrlKey: false, metaKey: false });
    expect(kbd.getPressTime('space')).toBe(1234.5);

    // Held repeat event must not overwrite initial press timestamp
    kbd._down({ key: ' ', timeStamp: 1500.0, target: null, shiftKey: false, altKey: false, ctrlKey: false, metaKey: false });
    expect(kbd.getPressTime('space')).toBe(1234.5);

    kbd._up({ key: ' ', timeStamp: 1600.25, shiftKey: false, altKey: false, ctrlKey: false, metaKey: false });
    expect(kbd.getReleaseTime('space')).toBe(1600.25);

    kbd._blur();
    expect(kbd.getPressTime('space')).toBeNull();
    expect(kbd.getReleaseTime('space')).toBeNull();
    kbd.destroy();
  });

  it('KeyboardMapperInspector generates separate DAS initialDelay and ARR repeatRate logic', async () => {
    setActivePinia(createPinia());
    const scriptStore = useScriptStore();
    const node = {
      id: 'key_node',
      type: 'eventOnKey',
      role: 'event',
      inputs: [],
      outputs: [{ id: 'onKey0', dataType: 'execution', color: '#FFFFFF' }],
      data: {
        mappings: [{ id: 'm1', key: 'ARROWLEFT', trigger: 'hold', threshold: 160, repeat: true, repeatRate: 0 }],
        code: ''
      }
    };
    scriptStore.activeScript = { id: 's1', nodes: [node], edges: [] };

    const wrapper = mount(KeyboardMapperInspector, { props: { node: scriptStore.activeScript.nodes[0] } });
    // Trigger updating repeatRate to 45ms
    await wrapper.vm.$.exposed;
    const inputs = wrapper.findAllComponents({ name: 'BaseNumber' });
    expect(inputs.length).toBe(2);
    inputs[1].vm.$emit('update:modelValue', 45);
    await wrapper.vm.$nextTick();

    const code = scriptStore.activeScript.nodes[0].data.code;
    let tickFn = null;
    let fired = 0;
    const outputs = {};
    const context = {
      state: {},
      input: { keyboard: { isDown: () => true } },
      onTick: (cb) => { tickFn = cb; },
      triggerFlow: (port) => { if (port === 'onKey0') fired++; }
    };

    new Function('outputs', 'context', code)(outputs, context);

    // First 150ms: no trigger yet (initial DAS delay is 160ms)
    tickFn(0.100);
    tickFn(0.050);
    expect(fired).toBe(0);

    // +20ms = 170ms >= 160ms -> fires once
    tickFn(0.020);
    expect(fired).toBe(1);

    // Repeat rate is 45ms: +30ms -> still 1; +20ms = 50ms >= 45ms -> fires again
    tickFn(0.030);
    expect(fired).toBe(1);
    tickFn(0.020);
    expect(fired).toBe(2);

    // +45ms -> fires a third time
    tickFn(0.045);
    expect(fired).toBe(3);
  });

  it('ColliderSystem provides squared-distance circle queries and lightweight tag separation', () => {
    const e1 = { id: 'e1', tag: 'enemy', active: true, components: { Transform: { x: 10, y: 0 } } };
    const e2 = { id: 'e2', tag: 'enemy', active: true, components: { Transform: { x: 50, y: 0 } } };
    const e3 = { id: 'e3', tag: 'gem', active: true, components: { Transform: { x: 5, y: 0 } } };
    const eInactive = { id: 'e4', tag: 'enemy', active: false, components: { Transform: { x: 2, y: 0 } } };

    const game = {
      world: { entities: [e1, e2, e3, eInactive], layersWorld: [], layersUI: [] }
    };
    const cs = new ColliderSystem(game);
    game.colliderSystem = cs;
    game.contextSystem = new ContextSystem(game);

    const hits = cs.findEntitiesInRadius(0, 0, 20, 'enemy');
    expect(hits.map((h) => h.entity.id)).toEqual(['e1']);
    expect(hits[0].distSq).toBe(100);

    const nearest = cs.findNearestInRadius(0, 0, 100, 'enemy');
    expect(nearest.entity.id).toBe('e1');

    // entityRadius expands effective search radius
    const wide = cs.findEntitiesInRadius(0, 0, 40, 'enemy', { entityRadius: 15 });
    expect(wide.map((h) => h.entity.id)).toEqual(['e1', 'e2']);

    // Lightweight separation pushes overlapping enemies apart
    const eClose = { id: 'eClose', tag: 'enemy', active: true, components: { Transform: { x: 20, y: 0 } } };
    game.world.entities.push(eClose);
    const sep = cs.separateByTag(e1, 'enemy', 20, 0.5);
    expect(sep.count).toBe(1);
    expect(e1.components.Transform.x).toBe(5); // pushed left by (20-10)*0.5 = 5

    // Exposed on context.collider facade
    const ctx = game.contextSystem.createExecutionContext({ owner: e1, _isScriptActive: () => true, _registeredEvents: [] }, { id: 'n1' });
    expect(ctx.collider.findInRadius(0, 0, 15, 'gem').length).toBe(1);
    expect(ctx.collider.findNearestInRadius(0, 0, 15, 'gem').entity.id).toBe('e3');
    expect(typeof ctx.collider.separateByTag).toBe('function');
  });
});
