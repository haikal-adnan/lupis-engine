import { hasInlineVariableToken } from './ValueModifier.js';

// Shared pure static validator for blueprint scripts (used by editor canvas and headless CLI)
function normalizeVarType(raw) {
  const t = String(raw || '').toLowerCase();
  if (t === 'int' || t === 'float' || t === 'number') return 'number';
  if (t === 'bool' || t === 'boolean') return 'boolean';
  if (t === 'text' || t === 'string') return 'string';
  if (t === 'array' || t === 'list') return 'list';
  if (t === 'object' || t === 'map') return 'map';
  if (t === 'any') return 'any';
  return t;
}

function addIssue(issues, byNodeId, issue) {
  issues.push(issue);
  if (issue.nodeId) {
    if (!byNodeId.has(issue.nodeId)) {
      byNodeId.set(issue.nodeId, []);
    }
    byNodeId.get(issue.nodeId).push(issue);
  }
}

export function validateScriptGraph(script, options = {}) {
  const issues = [];
  const byNodeId = new Map();
  const nodes = Array.isArray(script?.nodes) ? script.nodes : [];
  const edges = Array.isArray(script?.edges) ? script.edges : [];
  const nodeMap = new Map(nodes.filter(n => n?.id).map(n => [n.id, n]));

  const variableMap = new Map();
  const addVars = (list) => {
    if (!Array.isArray(list)) return;
    for (const v of list) {
      if (v?.id) variableMap.set(v.id, v);
      if (v?.name && !variableMap.has(v.name)) variableMap.set(v.name, v);
    }
  };
  addVars(script?.localVariables);
  addVars(options.variables);

  const hasSceneEntities = Array.isArray(options.sceneEntities) || options.sceneEntities instanceof Set;
  const entityIds = new Set();
  if (hasSceneEntities) {
    for (const ent of options.sceneEntities) {
      if (typeof ent === 'string') {
        if (ent) entityIds.add(ent);
      } else if (ent) {
        if (ent.id) entityIds.add(ent.id);
        if (ent.scriptId) entityIds.add(ent.scriptId);
      }
    }
  }

  const incomingCount = new Map();
  const outgoingCount = new Map();
  const incomingExecIn = new Set();
  const connectedInputs = new Set();

  for (const edge of edges) {
    if (!edge) continue;
    const srcNode = nodeMap.get(edge.source);
    const tgtNode = nodeMap.get(edge.target);

    if (!srcNode || !tgtNode) {
      addIssue(issues, byNodeId, {
        severity: 'error',
        code: 'BROKEN_EDGE',
        nodeId: tgtNode?.id || srcNode?.id || null,
        message: `Edge '${edge.id || '?'}' references missing node (${edge.source} -> ${edge.target}).`
      });
      continue;
    }

    const hasSrcPort = !edge.sourceHandle || (srcNode.outputs || []).some(p => p.id === edge.sourceHandle);
    const hasTgtPort = !edge.targetHandle || (tgtNode.inputs || []).some(p => p.id === edge.targetHandle);
    if (!hasSrcPort || !hasTgtPort) {
      addIssue(issues, byNodeId, {
        severity: 'error',
        code: 'BROKEN_EDGE',
        nodeId: !hasTgtPort ? tgtNode.id : srcNode.id,
        message: `Edge '${edge.id || '?'}' references missing handle (${edge.sourceHandle} -> ${edge.targetHandle}).`
      });
    }

    outgoingCount.set(edge.source, (outgoingCount.get(edge.source) || 0) + 1);
    incomingCount.set(edge.target, (incomingCount.get(edge.target) || 0) + 1);
    if (edge.targetHandle) {
      connectedInputs.add(`${edge.target}:${edge.targetHandle}`);
      if (edge.targetHandle === 'execIn') {
        incomingExecIn.add(edge.target);
      }
    }
  }

  for (const node of nodes) {
    if (!node?.id) continue;
    const data = node.data || {};
    const execInMode = data.execInMode || 'wire';
    const hasExecInPort = (node.inputs || []).some(
      p => p.id === 'execIn' && String(p.dataType || '').toLowerCase() === 'execution'
    );

    // 1. execIn wire + execInMode conflict
    if (hasExecInPort && execInMode !== 'wire' && incomingExecIn.has(node.id)) {
      addIssue(issues, byNodeId, {
        severity: 'warn',
        code: 'EXEC_IN_CONFLICT',
        nodeId: node.id,
        message: `Node has both an incoming 'execIn' wire and execInMode '${execInMode}'. Auto-trigger is ignored.`
      });
    }

    // 2. context.state isolation notice for custom scripts
    const code = typeof data.code === 'string' ? data.code : '';
    if (code) {
      if (node.type === 'customScript' && /\bcontext\.state\b/.test(code)) {
        addIssue(issues, byNodeId, {
          severity: 'info',
          code: 'CONTEXT_STATE_SCOPE',
          nodeId: node.id,
          message: 'context.state is isolated per node, not shared across the script. Use local variables to share state.'
        });
      }

      // 3. JavaScript syntax check
      try {
        // eslint-disable-next-line no-new-func
        new Function('inputs', 'outputs', 'context', 'node', code);
      } catch (err) {
        addIssue(issues, byNodeId, {
          severity: 'error',
          code: 'INVALID_JS_SYNTAX',
          nodeId: node.id,
          message: `Syntax error in node code: ${err.message}`
        });
      }
    }

    // 4. targetEntity lookup check
    if (hasSceneEntities) {
      const targetPort = (node.inputs || []).find(p => p.id === 'targetEntity');
      const targetMode = data.valueModes?.targetEntity || 'input';
      if (
        targetPort &&
        targetMode === 'input' &&
        !connectedInputs.has(`${node.id}:targetEntity`)
      ) {
        const val = String(data.values?.targetEntity ?? '').trim();
        if (val && val !== 'self' && !hasInlineVariableToken(val) && !entityIds.has(val)) {
          addIssue(issues, byNodeId, {
            severity: 'warn',
            code: 'TARGET_ENTITY_NOT_FOUND',
            nodeId: node.id,
            message: `targetEntity '${val}' was not found in scene entities.`
          });
        }
      }
    }

    // 5. Variable binding existence & type compatibility check
    if (variableMap.size > 0 && data.valueModes && data.variableBindings) {
      for (const [portId, mode] of Object.entries(data.valueModes)) {
        if (mode !== 'variable') continue;
        if (connectedInputs.has(`${node.id}:${portId}`)) continue;
        const varId = data.variableBindings[portId];
        if (!varId) continue;

        const varDef = variableMap.get(varId);
        if (!varDef) {
          addIssue(issues, byNodeId, {
            severity: 'warn',
            code: 'VARIABLE_NOT_FOUND',
            nodeId: node.id,
            message: `Port '${portId}' binds to missing variable '${varId}'.`
          });
          continue;
        }

        const port = (node.inputs || []).find(p => p.id === portId);
        const portType = normalizeVarType(port?.dataType);
        const varType = normalizeVarType(varDef.type);
        const mod = data.variableModifiers?.[portId];
        const hasFormat = Boolean(mod?.format || mod?.customText);

        if (
          port &&
          portType &&
          varType &&
          portType !== 'any' &&
          varType !== 'any' &&
          portType !== varType &&
          !(portType === 'string' && hasFormat)
        ) {
          addIssue(issues, byNodeId, {
            severity: 'warn',
            code: 'VARIABLE_TYPE_MISMATCH',
            nodeId: node.id,
            message: `Port '${portId}' expects '${portType}' but variable '${varDef.name || varId}' is '${varType}'.`
          });
        }
      }
    }

    // 6. Orphan node check
    const inCount = incomingCount.get(node.id) || 0;
    const outCount = outgoingCount.get(node.id) || 0;
    const role = node.role || (hasExecInPort ? 'action' : ((node.outputs || []).some(o => String(o.dataType || '').toLowerCase() === 'execution') ? 'event' : 'pure'));
    if (inCount === 0 && outCount === 0 && role !== 'event' && execInMode === 'wire') {
      addIssue(issues, byNodeId, {
        severity: 'info',
        code: 'ORPHAN_NODE',
        nodeId: node.id,
        message: 'Node is disconnected and has no auto-trigger.'
      });
    }
  }

  // 7. Optional overlap check (used by CLI validator)
  if (options.checkOverlap) {
    for (let i = 0; i < nodes.length; i++) {
      const a = nodes[i];
      if (!a?.position) continue;
      for (let j = i + 1; j < nodes.length; j++) {
        const b = nodes[j];
        if (!b?.position) continue;
        if (
          Math.abs((a.position.x || 0) - (b.position.x || 0)) < 180 &&
          Math.abs((a.position.y || 0) - (b.position.y || 0)) < 48
        ) {
          addIssue(issues, byNodeId, {
            severity: 'info',
            code: 'NODE_OVERLAP',
            nodeId: a.id,
            message: `Node '${a.id}' overlaps with '${b.id}'.`
          });
        }
      }
    }
  }

  const groups = Array.isArray(script?.groups) ? script.groups : [];
  if (groups.length > 0) {
    const ownerByNodeId = new Map();
    for (const group of groups) {
      if (!group) continue;
      const memberIds = Array.isArray(group.nodeIds) ? group.nodeIds : [];
      if (memberIds.length === 0) {
        addIssue(issues, byNodeId, {
          severity: 'info',
          code: 'EMPTY_GROUP',
          nodeId: null,
          message: `Group '${group.title || group.id}' has no member nodes.`
        });
        continue;
      }
      for (const nid of memberIds) {
        if (!nodeMap.has(nid)) {
          addIssue(issues, byNodeId, {
            severity: 'warn',
            code: 'GROUP_ORPHAN_NODE',
            nodeId: null,
            message: `Group '${group.title || group.id}' references missing node '${nid}'.`
          });
        } else if (ownerByNodeId.has(nid)) {
          addIssue(issues, byNodeId, {
            severity: 'warn',
            code: 'GROUP_DUPLICATE_NODE',
            nodeId: nid,
            message: `Node '${nid}' belongs to multiple groups ('${ownerByNodeId.get(nid)}' and '${group.id}').`
          });
        } else {
          ownerByNodeId.set(nid, group.id);
        }
      }
    }
  }

  const errors = issues.filter(i => i.severity === 'error');
  const warnings = issues.filter(i => i.severity === 'warn');
  const infos = issues.filter(i => i.severity === 'info');

  return { valid: errors.length === 0, issues, errors, warnings, infos, byNodeId };
}

export function validateProjectData(projectData, options = {}) {
  const project = projectData?.project || projectData || {};
  const scripts = Array.isArray(projectData?.scripts) ? projectData.scripts : [];
  const scenes = Array.isArray(projectData?.scenes) ? projectData.scenes : [];

  const sceneEntities = [];
  for (const scene of scenes) {
    if (Array.isArray(scene?.entities)) {
      sceneEntities.push(...scene.entities);
    }
  }

  const variables = Array.isArray(project.globalVariables) ? project.globalVariables : [];
  const scriptReports = [];
  let totalErrors = 0;
  let totalWarnings = 0;
  let totalInfos = 0;

  for (const script of scripts) {
    const report = validateScriptGraph(script, {
      variables,
      sceneEntities: sceneEntities.length > 0 ? sceneEntities : undefined,
      checkOverlap: options.checkOverlap ?? true
    });
    totalErrors += report.errors.length;
    totalWarnings += report.warnings.length;
    totalInfos += report.infos.length;
    scriptReports.push({
      scriptId: script?.id || script?.name || 'unknown',
      ...report
    });
  }

  return {
    valid: totalErrors === 0,
    totalErrors,
    totalWarnings,
    totalInfos,
    scripts: scriptReports
  };
}
