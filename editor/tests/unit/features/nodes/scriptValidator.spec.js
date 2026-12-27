import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { validateScriptGraph, validateProjectData } from '@core/Script/ScriptValidator.js'
import GraphNode from '@/features/nodes/graph/layouts/GraphNode.vue'

describe('ScriptValidator', () => {
  it('detects broken edges for missing nodes and missing handles', () => {
    const script = {
      id: 'sc1',
      nodes: [
        {
          id: 'n1',
          type: 'eventStart',
          inputs: [],
          outputs: [{ id: 'execOut', dataType: 'execution' }],
          data: {}
        },
        {
          id: 'n2',
          type: 'log',
          inputs: [{ id: 'execIn', dataType: 'execution' }],
          outputs: [],
          data: {}
        }
      ],
      edges: [
        { id: 'e1', source: 'n1', sourceHandle: 'execOut', target: 'missing', targetHandle: 'execIn' },
        { id: 'e2', source: 'n1', sourceHandle: 'execOut', target: 'n2', targetHandle: 'badPort' }
      ]
    }

    const report = validateScriptGraph(script)
    expect(report.valid).toBe(false)
    expect(report.errors.map(i => i.code)).toEqual(['BROKEN_EDGE', 'BROKEN_EDGE'])
    expect(report.byNodeId.get('n1')?.length).toBe(1)
    expect(report.byNodeId.get('n2')?.length).toBe(1)
  })

  it('detects execIn wire + execInMode conflict', () => {
    const script = {
      nodes: [
        {
          id: 'evt',
          inputs: [],
          outputs: [{ id: 'execOut', dataType: 'execution' }],
          data: {}
        },
        {
          id: 'act',
          inputs: [{ id: 'execIn', dataType: 'execution' }],
          outputs: [],
          data: { execInMode: 'onTick' }
        }
      ],
      edges: [
        { id: 'e1', source: 'evt', sourceHandle: 'execOut', target: 'act', targetHandle: 'execIn' }
      ]
    }

    const report = validateScriptGraph(script)
    expect(report.valid).toBe(true)
    expect(report.warnings.some(i => i.code === 'EXEC_IN_CONFLICT' && i.nodeId === 'act')).toBe(true)
  })

  it('flags context.state info on customScript and invalid JS syntax errors', () => {
    const script = {
      nodes: [
        {
          id: 'c1',
          type: 'customScript',
          inputs: [],
          outputs: [],
          data: { code: 'context.state.count = (context.state.count || 0) + 1;' }
        },
        {
          id: 'c2',
          type: 'customScript',
          inputs: [],
          outputs: [],
          data: { code: 'const x = ;' }
        }
      ],
      edges: []
    }

    const report = validateScriptGraph(script)
    expect(report.infos.some(i => i.code === 'CONTEXT_STATE_SCOPE' && i.nodeId === 'c1')).toBe(true)
    expect(report.errors.some(i => i.code === 'INVALID_JS_SYNTAX' && i.nodeId === 'c2')).toBe(true)
    expect(report.valid).toBe(false)
  })

  it('validates targetEntity lookup against scene entities', () => {
    const script = {
      nodes: [
        {
          id: 'n1',
          inputs: [{ id: 'targetEntity', dataType: 'string' }],
          outputs: [],
          data: { valueModes: { targetEntity: 'input' }, values: { targetEntity: 'missingEnt' } }
        },
        {
          id: 'n2',
          inputs: [{ id: 'targetEntity', dataType: 'string' }],
          outputs: [],
          data: { valueModes: { targetEntity: 'input' }, values: { targetEntity: 'player' } }
        },
        {
          id: 'n3',
          inputs: [{ id: 'targetEntity', dataType: 'string' }],
          outputs: [],
          data: { valueModes: { targetEntity: 'input' }, values: { targetEntity: 'self' } }
        }
      ],
      edges: []
    }

    const report = validateScriptGraph(script, {
      sceneEntities: [{ id: 'ent1', scriptId: 'player' }]
    })
    const warns = report.warnings.filter(i => i.code === 'TARGET_ENTITY_NOT_FOUND')
    expect(warns).toHaveLength(1)
    expect(warns[0].nodeId).toBe('n1')
  })

  it('validates missing variables and type mismatches while allowing formatted strings', () => {
    const script = {
      localVariables: [
        { id: 'vNum', name: 'score', type: 'number' },
        { id: 'vStr', name: 'label', type: 'string' }
      ],
      nodes: [
        {
          id: 'n1',
          inputs: [{ id: 'text', dataType: 'string' }],
          outputs: [],
          data: {
            valueModes: { text: 'variable' },
            variableBindings: { text: 'vNum' }
          }
        },
        {
          id: 'n2',
          inputs: [{ id: 'text', dataType: 'string' }],
          outputs: [],
          data: {
            valueModes: { text: 'variable' },
            variableBindings: { text: 'vNum' },
            variableModifiers: { text: { format: 'Score: {value}' } }
          }
        },
        {
          id: 'n3',
          inputs: [{ id: 'amount', dataType: 'number' }],
          outputs: [],
          data: {
            valueModes: { amount: 'variable' },
            variableBindings: { amount: 'doesNotExist' }
          }
        }
      ],
      edges: []
    }

    const report = validateScriptGraph(script)
    expect(report.warnings.some(i => i.code === 'VARIABLE_TYPE_MISMATCH' && i.nodeId === 'n1')).toBe(true)
    expect(report.warnings.some(i => i.code === 'VARIABLE_TYPE_MISMATCH' && i.nodeId === 'n2')).toBe(false)
    expect(report.warnings.some(i => i.code === 'VARIABLE_NOT_FOUND' && i.nodeId === 'n3')).toBe(true)
  })

  it('detects orphan nodes and overlapping nodes when enabled', () => {
    const script = {
      nodes: [
        {
          id: 'orphan',
          role: 'action',
          position: { x: 0, y: 0 },
          inputs: [{ id: 'execIn', dataType: 'execution' }],
          outputs: [],
          data: {}
        },
        {
          id: 'auto',
          role: 'action',
          position: { x: 50, y: 10 },
          inputs: [{ id: 'execIn', dataType: 'execution' }],
          outputs: [],
          data: { execInMode: 'onSceneStart' }
        },
        {
          id: 'evt',
          role: 'event',
          position: { x: 400, y: 0 },
          inputs: [],
          outputs: [{ id: 'execOut', dataType: 'execution' }],
          data: {}
        }
      ],
      edges: []
    }

    const reportNoOverlap = validateScriptGraph(script, { checkOverlap: false })
    expect(reportNoOverlap.infos.filter(i => i.code === 'ORPHAN_NODE').map(i => i.nodeId)).toEqual(['orphan'])
    expect(reportNoOverlap.infos.some(i => i.code === 'NODE_OVERLAP')).toBe(false)

    const reportWithOverlap = validateScriptGraph(script, { checkOverlap: true })
    expect(reportWithOverlap.infos.some(i => i.code === 'NODE_OVERLAP' && i.nodeId === 'orphan')).toBe(true)
  })

  it('aggregates script reports in validateProjectData', () => {
    const report = validateProjectData({
      project: { globalVariables: [{ id: 'g1', name: 'hp', type: 'number' }] },
      scenes: [{ entities: [{ id: 'e1', scriptId: 'hero' }] }],
      scripts: [
        {
          id: 's1',
          nodes: [
            {
              id: 'n1',
              inputs: [{ id: 'targetEntity', dataType: 'string' }],
              outputs: [],
              data: { valueModes: { targetEntity: 'input' }, values: { targetEntity: 'ghost' } }
            }
          ],
          edges: []
        },
        {
          id: 's2',
          nodes: [
            { id: 'c1', type: 'customScript', inputs: [], outputs: [], data: { code: 'function (' } }
          ],
          edges: []
        }
      ]
    })

    expect(report.valid).toBe(false)
    expect(report.totalErrors).toBe(1)
    expect(report.totalWarnings).toBe(1)
    expect(report.scripts).toHaveLength(2)
  })
})

describe('GraphNode validation badge', () => {
  const baseNode = {
    id: 'node_1',
    type: 'action',
    inputs: [],
    outputs: [],
    settings: { headerTitle: 'Test', headerColor: '#333' },
    data: {}
  }

  const mountNode = (validationIssues) => {
    setActivePinia(createPinia())
    return mount(GraphNode, {
      props: { data: baseNode, validationIssues }
    })
  }

  it('hides badge when there are no issues or only info issues', () => {
    expect(mountNode([]).find('[data-testid="graph-node-validation-badge"]').exists()).toBe(false)
    expect(
      mountNode([{ severity: 'info', code: 'ORPHAN_NODE', message: 'Disconnected' }])
        .find('[data-testid="graph-node-validation-badge"]')
        .exists()
    ).toBe(false)
  })

  it('renders warning badge with tooltip for warn issues', () => {
    const wrapper = mountNode([
      { severity: 'warn', code: 'EXEC_IN_CONFLICT', message: 'Conflict detected' },
      { severity: 'info', code: 'ORPHAN_NODE', message: 'Ignored in count' }
    ])
    const badge = wrapper.find('[data-testid="graph-node-validation-badge"]')
    expect(badge.exists()).toBe(true)
    expect(badge.text()).toBe('W:1')
    expect(badge.attributes('title')).toContain('[WARN] Conflict detected')
    expect(badge.attributes('title')).not.toContain('Ignored in count')
  })

  it('renders error badge when any error exists', () => {
    const wrapper = mountNode([
      { severity: 'warn', code: 'TARGET_ENTITY_NOT_FOUND', message: 'Missing entity' },
      { severity: 'error', code: 'INVALID_JS_SYNTAX', message: 'Syntax error' }
    ])
    const badge = wrapper.find('[data-testid="graph-node-validation-badge"]')
    expect(badge.exists()).toBe(true)
    expect(badge.text()).toBe('E:2')
    expect(badge.attributes('title')).toContain('[ERROR] Syntax error')
  })
})
