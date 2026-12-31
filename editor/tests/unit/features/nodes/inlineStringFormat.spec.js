import { describe, it, expect } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
import { mount } from '@vue/test-utils';
import {
  applyModifier,
  hasInlineVariableToken,
  interpolateScopedVariables
} from '@core/Script/ValueModifier.js';
import ScriptRunner from '@core/Script/ScriptRunner.js';
import ContextSystem from '@core/Script/ContextSystem.js';
import { validateScriptGraph } from '@core/Script/ScriptValidator.js';
import StringFormatInspector from '@/features/nodes/inspector/layouts/custom/StringFormatInspector.vue';
import { BlueprintSystem } from '@/features/nodes/library/blueprints/BlueprintSystem.js';
import { useScriptStore } from '@/features/scripts/useScriptStore.js';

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

describe('Inline String Variable Formatting', () => {
  it('detects inline variable tokens accurately', () => {
    expect(hasInlineVariableToken('health_{global(health)}')).toBe(true);
    expect(hasInlineVariableToken('{local:score}')).toBe(true);
    expect(hasInlineVariableToken('{global.player.name}')).toBe(true);
    expect(hasInlineVariableToken('{ LOCAL(hp) }')).toBe(true);
    expect(hasInlineVariableToken('Score: {v0}')).toBe(false);
    expect(hasInlineVariableToken('{"key": "val"}')).toBe(false);
    expect(hasInlineVariableToken('plain text')).toBe(false);
    expect(hasInlineVariableToken(123)).toBe(false);
  });

  it('interpolates local and global syntaxes, nested paths, brackets, Maps, and falsy values', () => {
    const locals = {
      score: 0,
      alive: false,
      empty: '',
      nullable: null,
      player: { name: 'Ari', stats: { hp: 80 } },
      grid: [['a', 'b'], ['c', 'd']],
      bag: new Map([['potion', 3]])
    };
    const globals = {
      health: 3,
      items: [{ name: 'Sword' }, { name: 'Shield' }],
      tags: new Set(['hero', 'p1'])
    };

    const resolveScoped = (scope, name) => {
      const src = scope === 'local' ? locals : globals;
      return Object.prototype.hasOwnProperty.call(src, name)
        ? { found: true, value: src[name] }
        : { found: false };
    };

    expect(interpolateScopedVariables('health_{global(health)}', resolveScoped)).toBe('health_3');
    expect(interpolateScopedVariables('{local:score}|{local.alive}|{local(empty)}|{local:nullable}', resolveScoped)).toBe('0|false||');
    expect(interpolateScopedVariables('{local(player).name}:{local:player.stats.hp}', resolveScoped)).toBe('Ari:80');
    expect(interpolateScopedVariables('{global(items)[1].name}:{global.items.0.name}', resolveScoped)).toBe('Shield:Sword');
    expect(interpolateScopedVariables('{local(grid)[1][0]}:{local(bag).potion}', resolveScoped)).toBe('c:3');
    expect(interpolateScopedVariables('{global(tags)}', resolveScoped)).toBe('["hero","p1"]');
    expect(interpolateScopedVariables('{ LOCAL( score ) } / { GLOBAL:health }', resolveScoped)).toBe('0 / 3');
    // Scope isolation and missing variables stay untouched
    expect(interpolateScopedVariables('{local(health)}|{global(score)}|{local(missing)}|{v0}', resolveScoped))
      .toBe('{local(health)}|{global(score)}|{local(missing)}|{v0}');
  });

  it('supports inline scoped variables inside ValueModifier format/customText', () => {
    const resolveScoped = (scope, name) => {
      if (scope === 'global' && name === 'maxHp') return { found: true, value: 100 };
      return { found: false };
    };
    const out = applyModifier('80', { type: 'none', format: 'HP: {value}/{global(maxHp)}' }, null, resolveScoped);
    expect(out).toBe('HP: 80/100');
  });

  it('resolves inline local and global variables in ScriptRunner string/any inputs across sources', () => {
    const { game } = createMockGame({ health: 3, maxScore: 100, tag: 'enemy' });
    const scriptData = {
      id: 'inline_test_script',
      localVariables: [
        { id: 'v_collect', name: 'collect', type: 'number', defaultValue: 5 },
        { id: 'v_name', name: 'hero', type: 'string', defaultValue: 'Kira' },
        { id: 'v_zero', name: 'zero', type: 'number', defaultValue: 0 },
        { id: 'v_raw', name: 'raw', type: 'string', defaultValue: 'Hi {local(hero)} ({global(tag)})' }
      ],
      nodes: [
        {
          id: 'srcStr',
          type: 'pureStr',
          role: 'pure',
          outputs: [{ id: 'out', dataType: 'string' }],
          data: { code: 'outputs.out = "wire_{local(collect)}_{global(health)}";' }
        },
        {
          id: 'consumer',
          type: 'actionNode',
          role: 'action',
          inputs: [
            { id: 'execIn', dataType: 'execution' },
            { id: 'targetEntity', dataType: 'string', defaultValue: 'health_{global(health)}' },
            { id: 'directMsg', dataType: 'string' },
            { id: 'anyMsg', dataType: 'any' },
            { id: 'wiredMsg', dataType: 'string' },
            { id: 'boundMsg', dataType: 'string' },
            { id: 'numPort', dataType: 'number' }
          ],
          outputs: [],
          data: {
            execInMode: 'onSignal',
            execInSignal: 'hit_{global(health)}',
            values: {
              directMsg: '{local:hero} score={local(zero)}/{global:maxScore}',
              anyMsg: 'log:{local.hero}-{global.health}',
              numPort: 42
            },
            valueModes: { boundMsg: 'variable' },
            variableBindings: { boundMsg: 'raw' },
            variableModifiers: { boundMsg: { type: 'none', format: '[{value}] max={global(maxScore)}' } },
            code: ''
          }
        }
      ],
      edges: [
        { id: 'e1', source: 'srcStr', sourceHandle: 'out', target: 'consumer', targetHandle: 'wiredMsg' }
      ]
    };

    const runner = new ScriptRunner(game, scriptData, null);
    const consumer = runner.nodeMap.get('consumer');
    const resolved = runner.getAllInputValues(consumer);

    expect(resolved.targetEntity).toBe('health_3');
    expect(resolved.directMsg).toBe('Kira score=0/100');
    expect(resolved.anyMsg).toBe('log:Kira-3');
    expect(resolved.wiredMsg).toBe('wire_5_3');
    expect(resolved.boundMsg).toBe('[Hi Kira (enemy)] max=100');
    expect(resolved.numPort).toBe(42);
    expect(runner._resolveExecInSignal(consumer)).toBe('hit_3');

    // Reflects runtime variable updates dynamically
    game.variables.setGlobal('health', 2);
    runner.setLocalVariable('collect', 9);
    const next = runner.getAllInputValues(consumer);
    expect(next.targetEntity).toBe('health_2');
    expect(next.wiredMsg).toBe('wire_9_2');
    expect(runner._resolveExecInSignal(consumer)).toBe('hit_2');
  });

  it('skips TARGET_ENTITY_NOT_FOUND warning when targetEntity contains inline variable tokens', () => {
    const script = {
      id: 's_val',
      nodes: [
        {
          id: 'n1',
          type: 'entityDestroy',
          inputs: [{ id: 'targetEntity', dataType: 'string' }],
          data: { values: { targetEntity: 'health_{global(health)}' } }
        },
        {
          id: 'n2',
          type: 'entityDestroy',
          inputs: [{ id: 'targetEntity', dataType: 'string' }],
          data: { values: { targetEntity: 'nonexistent_entity' } }
        }
      ],
      edges: []
    };

    const report = validateScriptGraph(script, { sceneEntities: ['health_3', 'player'] });
    const targetWarnings = report.issues.filter(i => i.code === 'TARGET_ENTITY_NOT_FOUND');
    expect(targetWarnings).toHaveLength(1);
    expect(targetWarnings[0].nodeId).toBe('n2');
  });

  it('StringFormatInspector and BlueprintSystem generated code handle missing variables safely and enforce scope isolation', () => {
    setActivePinia(createPinia());
    const scriptStore = useScriptStore();
    const node = {
      id: 'sf_inline',
      type: 'stringFormat',
      inputs: [{ id: 'format', dataType: 'string' }],
      outputs: [{ id: 'result', dataType: 'string' }],
      data: {
        formats: ['{local(hp)}|{local(onlyGlobal)}|{global(onlyLocal)}|{local(missing)}|{global(player)[0].name}|{v0}'],
        values: { format: '{local(hp)}|{local(onlyGlobal)}|{global(onlyLocal)}|{local(missing)}|{global(player)[0].name}|{v0}' },
        code: ''
      }
    };
    scriptStore.activeScript = { id: 'sc', nodes: [node], edges: [] };
    mount(StringFormatInspector, { props: { node } });

    const throwingContext = {
      getLocal: (k) => {
        if (k === 'hp') return 0;
        if (k === 'onlyLocal') return 'L';
        throw new Error(`missing local ${k}`);
      },
      getGlobal: (k) => {
        if (k === 'onlyGlobal') return 'G';
        if (k === 'player') return [{ name: 'Rin' }];
        throw new Error(`missing global ${k}`);
      }
    };

    const inspectorFn = new Function('inputs', 'outputs', 'context', scriptStore.activeScript.nodes[0].data.code);
    const out1 = {};
    expect(() => inspectorFn({ v0: 'OK' }, out1, throwingContext)).not.toThrow();
    expect(out1.result).toBe('0|{local(onlyGlobal)}|{global(onlyLocal)}|{local(missing)}|Rin|OK');

    const bp = BlueprintSystem.items.find(b => b.type === 'stringFormat');
    const bpFn = new Function('inputs', 'outputs', 'context', bp.defaultData.data.code);
    const out2 = {};
    expect(() => bpFn({
      format: '{local(hp)}|{local(onlyGlobal)}|{global(onlyLocal)}|{local(missing)}|{global(player)[0].name}|{v0}',
      v0: 'OK'
    }, out2, throwingContext)).not.toThrow();
    expect(out2.result).toBe('0|{local(onlyGlobal)}|{global(onlyLocal)}|{local(missing)}|Rin|OK');
  });
});
