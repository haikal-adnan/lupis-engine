import { describe, it, expect, vi } from 'vitest';
import { mount } from '@vue/test-utils';
import { applyModifier, applyModifiers } from '@core/Script/ValueModifier.js';
import ScriptRunner from '@core/Script/ScriptRunner.js';
import ContextSystem from '@core/Script/ContextSystem.js';
import VariableInputGroup from '@nodes/inspector/layouts/VariableInputGroup.vue';

function createMockGame(globals = {}) {
  const globalMap = new Map(Object.entries(globals));
  const listeners = new Map();
  const game = {
    events: {
      on(ev, cb) {
        if (!listeners.has(ev)) listeners.set(ev, new Set());
        listeners.get(ev).add(cb);
      },
      once(ev, cb) {
        const w = (...a) => { this.off(ev, w); cb(...a); };
        this.on(ev, w);
      },
      off(ev, cb) { listeners.get(ev)?.delete(cb); },
      emit(ev, p) { for (const cb of [...(listeners.get(ev) || [])]) cb(p); }
    },
    variables: {
      hasGlobal: (k) => globalMap.has(k),
      getGlobal: (k) => globalMap.get(k),
      setGlobal: (k, v) => globalMap.set(k, v)
    },
    world: { entities: [], layersWorld: [], layersUI: [] }
  };
  game.contextSystem = new ContextSystem(game);
  return { game, globalMap };
}

describe('Modifier Variable Binding (ValueModifier, ScriptRunner, VariableInputGroup)', () => {
  it('ValueModifier resolves variable operands when valueMode is "variable"', () => {
    const vars = { bonus: 7, factor: 3, suffix: ' pts', idx: 1 };
    const resolve = (id) => vars[id];

    expect(applyModifier(10, { type: 'add', valueMode: 'variable', valueVariableId: 'bonus', value: 0 }, resolve)).toBe(17);
    expect(applyModifier(10, { type: 'multiply', valueMode: 'variable', valueVariableId: 'factor' }, resolve)).toBe(30);
    expect(applyModifier('score', { type: 'append', valueMode: 'variable', valueVariableId: 'suffix' }, resolve)).toBe('score pts');
    expect(applyModifier(['a', 'b', 'c'], { type: 'at_index', valueMode: 'variable', valueVariableId: 'idx' }, resolve)).toBe('b');

    // Chain works with resolver
    expect(applyModifiers(5, [
      { type: 'add', valueMode: 'variable', valueVariableId: 'bonus' },
      { type: 'multiply', valueMode: 'variable', valueVariableId: 'factor' }
    ], resolve)).toBe(36);

    // Falls back to literal value if valueMode is input or resolver missing
    expect(applyModifier(10, { type: 'add', valueMode: 'input', valueVariableId: 'bonus', value: 2 }, resolve)).toBe(12);
    expect(applyModifier(10, { type: 'add', valueMode: 'variable', valueVariableId: 'bonus', value: 2 }, null)).toBe(12);
  });

  it('ScriptRunner resolves dynamic delay duration from bound variable', () => {
    const { game } = createMockGame({ spawnDelay: 0.5 });
    let hitCount = 0;

    const scriptData = {
      id: 'dynDelayScript',
      nodes: [
        {
          id: 'src',
          type: 'customScript',
          inputs: [],
          outputs: [{ id: 'execOut', dataType: 'execution' }],
          data: { code: '' }
        },
        {
          id: 'tgt',
          type: 'customScript',
          inputs: [{ id: 'execIn', dataType: 'execution' }],
          outputs: [],
          data: { code: 'context.game._onHit();' }
        }
      ],
      edges: [
        {
          id: 'eDelay',
          source: 'src',
          sourceHandle: 'execOut',
          target: 'tgt',
          targetHandle: 'execIn',
          modifier: { type: 'delay', duration: 99, durationMode: 'variable', durationVariableId: 'spawnDelay' }
        }
      ]
    };
    game._onHit = () => { hitCount++; };

    const runner = new ScriptRunner(game, scriptData, null);
    runner.start();

    runner.executeFlow('src', 'execOut');
    runner.update(0.3);
    expect(hitCount).toBe(0);
    runner.update(0.25);
    expect(hitCount).toBe(1);

    // Change variable to shorter delay and verify new trigger uses 0.1s
    game.variables.setGlobal('spawnDelay', 0.1);
    runner.executeFlow('src', 'execOut');
    runner.update(0.11);
    expect(hitCount).toBe(2);
  });

  it('ScriptRunner resolves dynamic cooldown duration from bound variable', () => {
    const { game } = createMockGame({ boltCooldown: 1.0 });
    let fireCount = 0;

    const scriptData = {
      id: 'dynCooldownScript',
      nodes: [
        {
          id: 'src',
          type: 'customScript',
          inputs: [],
          outputs: [{ id: 'execOut', dataType: 'execution' }],
          data: { code: '' }
        },
        {
          id: 'tgt',
          type: 'customScript',
          inputs: [{ id: 'execIn', dataType: 'execution' }],
          outputs: [],
          data: { code: 'context.game._onFire();' }
        }
      ],
      edges: [
        {
          id: 'eCd',
          source: 'src',
          sourceHandle: 'execOut',
          target: 'tgt',
          targetHandle: 'execIn',
          modifier: { type: 'cooldown', duration: 5, durationMode: 'variable', durationVariableId: 'boltCooldown' }
        }
      ]
    };
    game._onFire = () => { fireCount++; };

    const runner = new ScriptRunner(game, scriptData, null);
    runner.start();

    runner.executeFlow('src', 'execOut');
    expect(fireCount).toBe(1);

    runner.update(0.5);
    runner.executeFlow('src', 'execOut');
    expect(fireCount).toBe(1);

    runner.update(0.6);
    game.variables.setGlobal('boltCooldown', 0.2);
    runner.executeFlow('src', 'execOut');
    expect(fireCount).toBe(2);

    runner.update(0.25);
    runner.executeFlow('src', 'execOut');
    expect(fireCount).toBe(3);
  });

  it('ScriptRunner resolves variable operand in edge data modifier and node variableModifiers', () => {
    const { game } = createMockGame({ addend: 4, mult: 5, labelSuffix: '!' });

    const scriptData = {
      id: 'varModScript',
      nodes: [
        {
          id: 'src',
          type: 'numSrc',
          role: 'pure',
          outputs: [{ id: 'out', dataType: 'number' }],
          data: { code: 'outputs.out = 6;' }
        },
        {
          id: 'tgt',
          type: 'consumer',
          role: 'action',
          inputs: [
            { id: 'edgeNum', dataType: 'number' },
            { id: 'boundNum', dataType: 'number' },
            { id: 'boundStr', dataType: 'string' }
          ],
          data: {
            valueModes: { boundNum: 'variable', boundStr: 'variable' },
            variableBindings: { boundNum: 'addend', boundStr: 'labelSuffix' },
            variableModifiers: {
              boundNum: { type: 'multiply', valueMode: 'variable', valueVariableId: 'mult' },
              boundStr: { type: 'prepend', valueMode: 'variable', valueVariableId: 'labelSuffix', format: '[{value}]' }
            },
            code: ''
          }
        }
      ],
      edges: [
        {
          id: 'e1',
          source: 'src',
          sourceHandle: 'out',
          target: 'tgt',
          targetHandle: 'edgeNum',
          modifier: { type: 'add', valueMode: 'variable', valueVariableId: 'addend' }
        }
      ]
    };

    const runner = new ScriptRunner(game, scriptData, null);
    const tgt = runner.nodeMap.get('tgt');
    const inputs = runner.getAllInputValues(tgt);

    expect(inputs.edgeNum).toBe(10); // 6 + addend(4)
    expect(inputs.boundNum).toBe(20); // addend(4) * mult(5)
    expect(inputs.boundStr).toBe('[!!]'); // prepend('!') to '!' then format '[{value}]'

    game.variables.setGlobal('addend', 11);
    game.variables.setGlobal('mult', 3);
    const updated = runner.getAllInputValues(tgt);
    expect(updated.edgeNum).toBe(17);
    expect(updated.boundNum).toBe(33);
  });

  it('VariableInputGroup exposes string modifiers and toggles operand variable mode', async () => {
    const stubs = {
      VariableSelect: { template: '<select data-testid="stub-var-select" />', props: ['modelValue', 'dataType', 'filterByType', 'disabled'] },
      BaseDropdown: { template: '<div><slot name="trigger" :isOpen="true" /><slot :close="() => {}" /></div>' },
      BaseNumber: { template: '<input type="number" data-testid="stub-num" />', props: ['modelValue', 'prefix', 'disabled'] },
      BaseInput: { template: '<input type="text" data-testid="stub-text" />', props: ['modelValue', 'placeholder', 'disabled'] },
      IconButton: { template: '<button type="button" v-bind="$attrs" @click="$emit(\'click\')"><slot /></button>', emits: ['click'] }
    };

    // 1. String type now exposes string modifiers dropdown
    const strWrapper = mount(VariableInputGroup, {
      props: {
        bindingValue: 'playerName',
        dataType: 'string',
        customText: '{value}',
        modifier: { type: 'none', value: '', format: '{value}' }
      },
      global: { stubs }
    });

    const options = strWrapper.findAll('[data-testid="node-inspector-var-group-modifier-option"]').map(el => el.attributes('data-modifier-value'));
    expect(options).toEqual(['append', 'prepend', 'uppercase', 'lowercase', 'trim']);

    // Applying append preserves format
    await strWrapper.find('[data-modifier-value="append"]').trigger('click');
    const emittedAppend = strWrapper.emitted('update:modifier');
    expect(emittedAppend[0][0]).toMatchObject({ type: 'append', format: '{value}', valueMode: 'input' });

    // 2. Number modifier toggle switches operand between literal and variable
    const numWrapper = mount(VariableInputGroup, {
      props: {
        bindingValue: 'score',
        dataType: 'number',
        modifier: { type: 'add', value: 5, valueMode: 'input', valueVariableId: '' }
      },
      global: { stubs }
    });

    await numWrapper.find('[data-testid="node-inspector-var-group-modifier-mode-toggle"]').trigger('click');
    expect(numWrapper.emitted('update:modifier')[0][0]).toMatchObject({ type: 'add', valueMode: 'variable' });
  });
});
