import { describe, it, expect, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { useProjectStore } from '@projects/projects.js'
import { useScriptStore } from '@scripts/scripts.js'
import NodeData from '@/features/nodes/inspector/layouts/NodeData.vue'

describe('Multi-variable variableGet / variableSet in NodeData', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    const projectStore = useProjectStore()
    const scriptStore = useScriptStore()
    projectStore.project = {
      id: 'proj_1',
      globalVariables: [
        { id: 'g_high', name: 'highScore', type: 'number', defaultValue: 100 }
      ]
    }
    scriptStore.saveActiveScript = () => {}
    scriptStore.scheduleSaveActiveScript = () => {}
    scriptStore.activeScript = {
      id: 'sc_1',
      localVariables: [
        { id: 'l_score', name: 'score', type: 'number', defaultValue: 0 },
        { id: 'l_name', name: 'playerName', type: 'string', defaultValue: 'Player' }
      ],
      nodes: [],
      edges: []
    }
  })

  const mountNodeData = (node) => {
    const scriptStore = useScriptStore()
    scriptStore.activeScript.nodes = [node]
    return mount(NodeData, {
      props: { node },
      global: {
        stubs: {
          PropertySection: { template: '<div><slot /></div>' },
          PropertyRow: { props: ['label'], template: '<div class="row"><span>{{ label }}</span><slot name="actions" /><slot /></div>' },
          VariableSelect: {
            props: ['modelValue'],
            emits: ['update:modelValue'],
            template: '<select class="var-select" :value="modelValue" @change="$emit(\'update:modelValue\', $event.target.value)"><option value="l_score">score</option><option value="l_name">playerName</option><option value="g_high">highScore</option></select>'
          },
          VariableInputGroup: { template: '<div class="var-group" />' },
          BaseInput: { props: ['modelValue'], emits: ['update:modelValue'], template: '<input class="base-input" :value="modelValue" @input="$emit(\'update:modelValue\', $event.target.value)" />' },
          BaseNumber: { props: ['modelValue'], emits: ['update:modelValue'], template: '<input class="base-number" :value="modelValue" @input="$emit(\'update:modelValue\', Number($event.target.value))" />' },
          BaseSelect: { props: ['modelValue', 'options'], emits: ['update:modelValue'], template: '<select class="base-select" :value="modelValue" />' },
          IconButton: { emits: ['click'], template: '<button class="icon-btn" @click="$emit(\'click\')"><slot /></button>' },
          Plus: true,
          Sliders: true,
          Variable: true,
          Edit3: true
        }
      }
    })
  }

  it('keeps single-variable variableGet compatible and adds a second output port', async () => {
    const node = {
      id: 'n_get',
      type: 'variableGet',
      label: 'Get Variable',
      settings: { headerTitle: 'Get Variable', headerColor: '#B0BEC5' },
      inputs: [],
      outputs: [{ id: 'value', dataType: 'any', color: '#B0BEC5' }],
      data: { scope: 'Local', variableId: null, items: [{ variableId: null, value: null, dataType: 'any' }], code: '' }
    }

    const wrapper = mountNodeData(node)
    await wrapper.findAll('.var-select')[0].setValue('l_score')

    expect(node.settings.headerTitle).toBe('Get score')
    expect(node.outputs.map(o => o.id)).toEqual(['value'])

    await wrapper.find('[data-testid="node-inspector-add-variable-btn"]').trigger('click')
    expect(node.settings.headerTitle).toBe('Get Variables (2)')
    expect(node.outputs.map(o => o.id)).toEqual(['value', 'value1'])

    await wrapper.findAll('.var-select')[1].setValue('g_high')

    const outputs = {}
    const ctx = {
      getLocal: (k) => (k === 'score' ? 42 : null),
      getGlobal: (k) => (k === 'highScore' ? 999 : null)
    }
    // eslint-disable-next-line no-new-func
    new Function('inputs', 'outputs', 'context', 'node', node.data.code)({}, outputs, ctx, node)
    expect(outputs).toEqual({ value: 42, value1: 999 })
  })

  it('executes multi-variable variableSet atomically and emits execOut', async () => {
    const node = {
      id: 'n_set',
      type: 'variableSet',
      label: 'Set Variable',
      settings: { headerTitle: 'Set Variable', headerColor: '#B0BEC5' },
      inputs: [
        { id: 'execIn', dataType: 'execution', color: '#FFFFFF' },
        { id: 'value', dataType: 'any', color: '#B0BEC5' }
      ],
      outputs: [
        { id: 'execOut', dataType: 'execution', color: '#FFFFFF' },
        { id: 'valueOut', dataType: 'any', color: '#B0BEC5' }
      ],
      data: { scope: 'Local', variableId: null, items: [{ variableId: null, value: null, dataType: 'any' }], values: {}, code: '' }
    }

    const wrapper = mountNodeData(node)
    await wrapper.findAll('.var-select')[0].setValue('l_score')
    await wrapper.find('[data-testid="node-inspector-add-variable-btn"]').trigger('click')
    await wrapper.findAll('.var-select')[1].setValue('g_high')

    expect(node.settings.headerTitle).toBe('Set Variables (2)')
    expect(node.inputs.map(i => i.id)).toEqual(['execIn', 'value', 'value1'])
    expect(node.outputs.map(o => o.id)).toEqual(['execOut', 'valueOut', 'valueOut1'])

    const written = {}
    const outputs = {}
    const ctx = {
      setLocal: (k, v) => { written[`local:${k}`] = v },
      setGlobal: (k, v) => { written[`global:${k}`] = v }
    }
    // eslint-disable-next-line no-new-func
    new Function('inputs', 'outputs', 'context', 'node', node.data.code)({ value: 10, value1: 20 }, outputs, ctx, node)

    expect(written).toEqual({ 'local:score': 10, 'global:highScore': 20 })
    expect(outputs).toEqual({ valueOut: 10, valueOut1: 20, execOut: true })
  })

  it('shifts bindings, values, and edges when removing item #0 from variableSet', async () => {
    const scriptStore = useScriptStore()
    const node = {
      id: 'n_set',
      type: 'variableSet',
      label: 'Set Variables (2)',
      settings: { headerTitle: 'Set Variables (2)', headerColor: '#B0BEC5' },
      inputs: [
        { id: 'execIn', dataType: 'execution', color: '#FFFFFF' },
        { id: 'value', label: 'score', dataType: 'number', color: '#64B5F6' },
        { id: 'value1', label: 'playerName', dataType: 'string', color: '#F48FB1' }
      ],
      outputs: [
        { id: 'execOut', dataType: 'execution', color: '#FFFFFF' },
        { id: 'valueOut', label: 'score', dataType: 'number', color: '#64B5F6' },
        { id: 'valueOut1', label: 'playerName', dataType: 'string', color: '#F48FB1' }
      ],
      data: {
        scope: 'Local',
        variableId: 'l_score',
        items: [
          { variableId: 'l_score', value: 5, dataType: 'number' },
          { variableId: 'l_name', value: 'Hero', dataType: 'string' }
        ],
        values: { value: 5, value1: 'Hero' },
        valueModes: { value: 'input', value1: 'variable' },
        variableBindings: { value1: 'l_name' },
        variableModifiers: { value1: { format: '{value}!' } },
        code: ''
      }
    }
    scriptStore.activeScript.edges = [
      { id: 'e_rm_in', source: 'a', sourceHandle: 'out', target: 'n_set', targetHandle: 'value' },
      { id: 'e_shift_in', source: 'b', sourceHandle: 'out', target: 'n_set', targetHandle: 'value1' },
      { id: 'e_rm_out', source: 'n_set', sourceHandle: 'valueOut', target: 'c', targetHandle: 'in' },
      { id: 'e_shift_out', source: 'n_set', sourceHandle: 'valueOut1', target: 'd', targetHandle: 'in' }
    ]

    const wrapper = mountNodeData(node)
    await wrapper.findAll('[data-testid="node-inspector-remove-variable-btn"]')[0].trigger('click')

    expect(node.settings.headerTitle).toBe('Set playerName')
    expect(node.data.variableId).toBe('l_name')
    expect(node.inputs.map(i => i.id)).toEqual(['execIn', 'value'])
    expect(node.outputs.map(o => o.id)).toEqual(['execOut', 'valueOut'])
    expect(node.data.values).toEqual({ value: 'Hero' })
    expect(node.data.valueModes).toEqual({ value: 'variable' })
    expect(node.data.variableBindings).toEqual({ value: 'l_name' })
    expect(node.data.variableModifiers).toEqual({ value: { format: '{value}!' } })
    expect(scriptStore.activeScript.edges).toEqual([
      { id: 'e_shift_in', source: 'b', sourceHandle: 'out', target: 'n_set', targetHandle: 'value' },
      { id: 'e_shift_out', source: 'n_set', sourceHandle: 'valueOut', target: 'd', targetHandle: 'in' }
    ])
  })
})
