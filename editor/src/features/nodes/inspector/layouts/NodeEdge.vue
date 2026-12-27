<!-- Location: NodeEdge.vue -->
<template>
  <div v-if="selectedEdge" class="w-full space-y-3">
    <!-- Connection Port Info -->
    <PropertySection title="Edge Modifier" :icon="GitCommit" data-testid="node-inspector-edge-section">
      <div class="px-2 py-1.5 bg-secondary/20 border border-border rounded text-[10px] space-y-1 font-mono" data-testid="node-inspector-edge-info">
        <div class="flex items-center justify-between text-muted-foreground">
          <span>From: <strong class="text-foreground" data-testid="node-inspector-edge-source-title">{{ sourceNodeTitle }}</strong> ({{ selectedEdge.sourceHandle }})</span>
        </div>
        <div class="flex items-center justify-between text-muted-foreground">
          <span>To: <strong class="text-foreground" data-testid="node-inspector-edge-target-title">{{ targetNodeTitle }}</strong> ({{ selectedEdge.targetHandle }})</span>
        </div>
      </div>

      <!-- Execution Flow Rules -->
      <template v-if="edgeDataType === 'execution'">
        <PropertyRow label="Flow Rule" data-testid="node-inspector-edge-flow-rule-row">
          <BaseSelect
            :model-value="selectedEdge.modifier?.type || 'none'"
            :options="executionRuleOptions"
            @update:model-value="updateExecutionRuleType"
            data-testid="node-inspector-edge-flow-rule-select"
          />
        </PropertyRow>

        <template v-if="needsExecutionCondition">
          <PropertyRow label="Variable" data-testid="node-inspector-edge-flow-variable-row">
            <template #actions>
              <span
                v-if="!selectedEdge.modifier?.variableId"
                class="text-[9px] font-mono text-red-500 font-bold uppercase tracking-tighter"
                data-testid="node-inspector-edge-flow-variable-not-set"
              >
                NOT SET
              </span>
            </template>

            <div
              class="rounded-md"
              :class="{ 'ring-1 ring-red-500/30': !selectedEdge.modifier?.variableId }"
            >
              <VariableSelect
                :model-value="selectedEdge.modifier?.variableId || ''"
                :filter-by-type="isNumericOperator"
                :data-type="isNumericOperator ? 'number' : ''"
                @update:model-value="updateConditionVariable"
                data-testid="node-inspector-edge-flow-variable-select"
              />
            </div>
          </PropertyRow>

          <PropertyRow label="Operator" data-testid="node-inspector-edge-flow-operator-row">
            <BaseSelect
              :model-value="selectedEdge.modifier?.operator || '=='"
              :options="conditionOperatorOptions"
              @update:model-value="updateConditionOperator"
              data-testid="node-inspector-edge-flow-operator-select"
            />
          </PropertyRow>

          <PropertyRow label="Value" data-testid="node-inspector-edge-flow-value-row">
            <template #actions>
              <span
                v-if="conditionValueMode === 'variable' && !selectedEdge.modifier?.valueVariableId"
                class="text-[9px] font-mono text-red-500 font-bold uppercase tracking-tighter"
                data-testid="node-inspector-edge-flow-value-not-set"
              >
                NOT SET
              </span>
            </template>

            <div
              class="flex items-start gap-1.5 w-full rounded-md"
              :class="{ 'ring-1 ring-red-500/30': conditionValueMode === 'variable' && !selectedEdge.modifier?.valueVariableId }"
            >
              <IconButton
                @click="toggleConditionValueMode"
                :active="conditionValueMode === 'variable'"
                :tooltip="conditionValueMode === 'variable' ? 'Switch to Direct Input' : 'Switch to Variable'"
                class="shrink-0"
                data-testid="node-inspector-edge-flow-value-mode-toggle"
              >
                <Variable v-if="conditionValueMode === 'variable'" class="w-3.5 h-3.5 text-purple-400" />
                <Edit3 v-else class="w-3.5 h-3.5" />
              </IconButton>

              <div v-if="conditionValueMode === 'variable'" class="flex-1 min-w-0">
                <VariableSelect
                  :model-value="selectedEdge.modifier?.valueVariableId || ''"
                  :filter-by-type="Boolean(effectiveConditionFilterType)"
                  :data-type="effectiveConditionFilterType"
                  @update:model-value="updateConditionValueVariable"
                  data-testid="node-inspector-edge-flow-value-variable"
                />
              </div>

              <div v-else class="flex-1 min-w-0">
                <BaseSelect
                  v-if="conditionVarType === 'boolean'"
                  :model-value="Boolean(selectedEdge.modifier?.value)"
                  :options="booleanOptions"
                  @update:model-value="updateConditionValue"
                  data-testid="node-inspector-edge-flow-value-boolean"
                />
                <BaseNumber
                  v-else-if="conditionVarType === 'number'"
                  :model-value="selectedEdge.modifier?.value ?? 0"
                  @update:model-value="updateConditionValue"
                  class="font-mono w-full"
                  data-testid="node-inspector-edge-flow-value-number"
                />
                <BaseInput
                  v-else
                  :model-value="selectedEdge.modifier?.value ?? ''"
                  @update:model-value="updateConditionValue"
                  placeholder="Enter value..."
                  class="w-full"
                  data-testid="node-inspector-edge-flow-value-text"
                />
              </div>
            </div>
          </PropertyRow>
        </template>

        <PropertyRow
          v-if="selectedEdge.modifier?.type === 'delay' || selectedEdge.modifier?.type === 'cooldown'"
          label="Duration (s)"
          data-testid="node-inspector-edge-flow-duration-row"
        >
          <template #actions>
            <span
              v-if="durationValueMode === 'variable' && !selectedEdge.modifier?.durationVariableId"
              class="text-[9px] font-mono text-red-500 font-bold uppercase tracking-tighter"
              data-testid="node-inspector-edge-flow-duration-not-set"
            >
              NOT SET
            </span>
          </template>

          <div
            class="flex items-start gap-1.5 w-full rounded-md"
            :class="{ 'ring-1 ring-red-500/30': durationValueMode === 'variable' && !selectedEdge.modifier?.durationVariableId }"
          >
            <IconButton
              @click="toggleDurationValueMode"
              :active="durationValueMode === 'variable'"
              :tooltip="durationValueMode === 'variable' ? 'Switch to Direct Input' : 'Switch to Variable'"
              class="shrink-0"
              data-testid="node-inspector-edge-flow-duration-mode-toggle"
            >
              <Variable v-if="durationValueMode === 'variable'" class="w-3.5 h-3.5 text-purple-400" />
              <Edit3 v-else class="w-3.5 h-3.5" />
            </IconButton>

            <div v-if="durationValueMode === 'variable'" class="flex-1 min-w-0">
              <VariableSelect
                :model-value="selectedEdge.modifier?.durationVariableId || ''"
                :filter-by-type="true"
                data-type="number"
                @update:model-value="updateFlowDurationVariable"
                data-testid="node-inspector-edge-flow-duration-variable"
              />
            </div>

            <BaseNumber
              v-else
              :model-value="selectedEdge.modifier?.duration ?? 0.5"
              :min="0"
              :step="0.1"
              @update:model-value="updateFlowDuration"
              class="font-mono flex-1 min-w-0"
              data-testid="node-inspector-edge-flow-duration-input"
            />
          </div>
        </PropertyRow>
      </template>

      <!-- Callout for Collection -->
      <div 
        v-else-if="['list', 'map'].includes(edgeDataType)" 
        class="p-2 border border-amber-500 rounded text-[11px] text-amber-500 leading-tight space-y-1"
        data-testid="node-inspector-edge-collection-callout"
      >
        <p class="font-medium">Direct Operations Disabled</p>
        <p class="text-[10px] opacity-90">
          Data manipulation for <strong>{{ edgeDataType.toUpperCase() }}</strong> is handled via dedicated library nodes (e.g. <em>List Get Item</em>, <em>Map Get Value</em>) for structured data flow.
        </p>
      </div>

      <!-- Operation Type -->
      <PropertyRow v-else label="Operation" data-testid="node-inspector-edge-operation-row">
        <BaseSelect
          :model-value="selectedEdge.modifier?.type || 'none'"
          :options="availableModifierOptions"
          @update:model-value="updateModifierType"
          data-testid="node-inspector-edge-operation-select"
        />
      </PropertyRow>

      <!-- Input Value -->
      <PropertyRow v-if="needsValueInput && edgeDataType !== 'execution'" :label="valueInputLabel" data-testid="node-inspector-edge-operand-row">
        <template #actions>
          <span
            v-if="operandValueMode === 'variable' && !selectedEdge.modifier?.valueVariableId"
            class="text-[9px] font-mono text-red-500 font-bold uppercase tracking-tighter"
            data-testid="node-inspector-edge-operand-not-set"
          >
            NOT SET
          </span>
        </template>

        <div
          class="flex items-start gap-1.5 w-full rounded-md"
          :class="{ 'ring-1 ring-red-500/30': operandValueMode === 'variable' && !selectedEdge.modifier?.valueVariableId }"
        >
          <IconButton
            @click="toggleOperandValueMode"
            :active="operandValueMode === 'variable'"
            :tooltip="operandValueMode === 'variable' ? 'Switch to Direct Input' : 'Switch to Variable'"
            class="shrink-0"
            data-testid="node-inspector-edge-operand-mode-toggle"
          >
            <Variable v-if="operandValueMode === 'variable'" class="w-3.5 h-3.5 text-purple-400" />
            <Edit3 v-else class="w-3.5 h-3.5" />
          </IconButton>

          <div v-if="operandValueMode === 'variable'" class="flex-1 min-w-0">
            <VariableSelect
              :model-value="selectedEdge.modifier?.valueVariableId || ''"
              :filter-by-type="isNumberModifier"
              :data-type="isNumberModifier ? 'number' : ''"
              @update:model-value="updateModifierValueVariable"
              data-testid="node-inspector-edge-operand-variable"
            />
          </div>

          <BaseNumber
            v-else-if="isNumberModifier"
            :model-value="selectedEdge.modifier?.value ?? 0"
            @update:model-value="updateModifierValue"
            class="font-mono flex-1 min-w-0"
            data-testid="node-inspector-edge-operand-number-input"
          />
          <BaseInput
            v-else
            :model-value="selectedEdge.modifier?.value ?? ''"
            @update:model-value="updateModifierValue"
            placeholder="Enter value..."
            class="flex-1 min-w-0"
            data-testid="node-inspector-edge-operand-text-input"
          />
        </div>
      </PropertyRow>

      <!-- Quick Action: Remove Edge -->
      <div class="pt-2 border-t border-border flex justify-between items-center text-[10px]">
        <span class="text-muted-foreground font-mono truncate max-w-[120px]" data-testid="node-inspector-edge-id">ID: {{ selectedEdge.id }}</span>
        <IconButton
          @click="deleteSelectedEdge"
          tooltip="Remove Connection"
          variant="ghost"
          size="xs"
          class="text-destructive hover:bg-destructive/10"
          data-testid="node-inspector-edge-delete-btn"
        >
          <Trash2 class="w-3.5 h-3.5" />
        </IconButton>
      </div>
    </PropertySection>
  </div>
</template>

<script setup>
import { computed } from 'vue';
import { GitCommit, Trash2, Variable, Edit3 } from 'lucide-vue-next';
import { useScriptStore } from '@scripts/scripts.js';
import { useProjectStore } from '@projects/projects.js';
import { useScriptHistory } from '@historys/historys.js';
import { VariableSelect } from '@nodes/nodes.js';
import { 
  PropertySection, 
  PropertyRow, 
  BaseSelect, 
  BaseNumber, 
  BaseInput, 
  IconButton 
} from '@components/components.js';

const scriptStore = useScriptStore();
const projectStore = useProjectStore();
const scriptHistory = useScriptHistory();

const selectedEdge = computed(() => {
  if (!scriptStore.activeScript || !scriptStore.selectedEdgeId) return null;
  return scriptStore.activeScript.edges.find(e => e.id === scriptStore.selectedEdgeId);
});

const sourceNode = computed(() => {
  if (!selectedEdge.value || !scriptStore.activeScript) return null;
  return scriptStore.activeScript.nodes.find(n => n.id === selectedEdge.value.source);
});

const targetNode = computed(() => {
  if (!selectedEdge.value || !scriptStore.activeScript) return null;
  return scriptStore.activeScript.nodes.find(n => n.id === selectedEdge.value.target);
});

const sourceNodeTitle = computed(() => sourceNode.value?.settings?.headerTitle || sourceNode.value?.type || 'Node');
const targetNodeTitle = computed(() => targetNode.value?.settings?.headerTitle || targetNode.value?.type || 'Node');

const edgeDataType = computed(() => {
  if (!sourceNode.value || !selectedEdge.value) return 'number';

  const handle = selectedEdge.value.sourceHandle;
  const outputs = sourceNode.value.outputs || [];
  const inputs = sourceNode.value.inputs || [];

  const port = outputs.find(p => p.id === handle || p.label === handle) ||
               inputs.find(p => p.id === handle || p.label === handle) ||
               outputs[0];

  const rawType = String(port?.dataType || port?.type || '').toLowerCase();
  const srcType = String(sourceNode.value.type || '').toLowerCase();

  if (['execution', 'exec', 'flow'].includes(rawType) || handle?.toLowerCase().includes('exec')) {
    return 'execution';
  }

  // Also check target port
  if (targetNode.value) {
    const targetHandle = selectedEdge.value.targetHandle;
    const targetPort = (targetNode.value.inputs || []).find(p => p.id === targetHandle || p.label === targetHandle);
    const targetRawType = String(targetPort?.dataType || targetPort?.type || '').toLowerCase();
    if (['execution', 'exec', 'flow'].includes(targetRawType) || targetHandle?.toLowerCase().includes('exec')) {
      return 'execution';
    }
    if (rawType === 'any' || !rawType) {
      if (['list', 'array'].includes(targetRawType)) return 'list';
      if (['map', 'object', 'dictionary'].includes(targetRawType)) return 'map';
      if (['boolean', 'bool'].includes(targetRawType)) return 'boolean';
      if (['string', 'text', 'str'].includes(targetRawType)) return 'string';
      if (['number', 'int', 'float'].includes(targetRawType)) return 'number';
    }
  }

  if (['list', 'array'].includes(rawType)) return 'list';
  if (['map', 'object', 'dictionary'].includes(rawType)) return 'map';

  if (['boolean', 'bool'].includes(rawType) || srcType.startsWith('logic_') || srcType.includes('bool')) {
    return 'boolean';
  }
  if (['string', 'text', 'str'].includes(rawType) || srcType.includes('string') || srcType.includes('text')) {
    return 'string';
  }
  if (['number', 'int', 'float'].includes(rawType)) {
    return 'number';
  }

  if (rawType === 'any') return 'any';

  return 'number';
});

const availableModifierOptions = computed(() => {
  const type = edgeDataType.value;

  if (type === 'number') {
    return [
      { label: 'None (Pass Through)', value: 'none' },
      { label: 'Add (+)', value: 'add' },
      { label: 'Subtract (-)', value: 'subtract' },
      { label: 'Multiply (x)', value: 'multiply' },
      { label: 'Divide (÷)', value: 'divide' },
      { label: 'Invert (-X)', value: 'invert' },
      { label: 'Absolute (|X|)', value: 'abs' }
    ];
  } else if (type === 'string') {
    return [
      { label: 'None (Pass Through)', value: 'none' },
      { label: 'Append (Suffix)', value: 'append' },
      { label: 'Prepend (Prefix)', value: 'prepend' },
      { label: 'Uppercase', value: 'uppercase' },
      { label: 'Lowercase', value: 'lowercase' },
      { label: 'Trim', value: 'trim' }
    ];
  } else if (type === 'boolean') {
    return [
      { label: 'None (Pass Through)', value: 'none' },
      { label: 'Invert (NOT !)', value: 'not' }
    ];
  } else if (type === 'any') {
    return [
      { label: 'None (Pass Through)', value: 'none' },
      { label: 'Add (+)', value: 'add' },
      { label: 'Subtract (-)', value: 'subtract' },
      { label: 'Multiply (x)', value: 'multiply' },
      { label: 'Divide (÷)', value: 'divide' },
      { label: 'Invert (-X)', value: 'invert' },
      { label: 'Absolute (|X|)', value: 'abs' },
      { label: 'Append (Suffix)', value: 'append' },
      { label: 'Prepend (Prefix)', value: 'prepend' },
      { label: 'Uppercase', value: 'uppercase' },
      { label: 'Lowercase', value: 'lowercase' },
      { label: 'Trim', value: 'trim' },
      { label: 'Invert (NOT !)', value: 'not' }
    ];
  }

  return [{ label: 'None (Pass Through)', value: 'none' }];
});

const needsValueInput = computed(() => {
  const modType = selectedEdge.value?.modifier?.type;
  return ['add', 'subtract', 'multiply', 'divide', 'append', 'prepend'].includes(modType);
});

const isNumberModifier = computed(() => {
  const modType = selectedEdge.value?.modifier?.type;
  if (['subtract', 'multiply', 'divide'].includes(modType)) return true;
  if (modType === 'add') {
    return edgeDataType.value === 'number' || typeof selectedEdge.value?.modifier?.value === 'number';
  }
  return edgeDataType.value === 'number';
});

const valueInputLabel = computed(() => 'Operand Value');

const executionRuleOptions = [
  { label: 'None (Pass Through)', value: 'none' },
  { label: 'Condition', value: 'condition' },
  { label: 'Delay (Seconds)', value: 'delay' },
  { label: 'Cooldown (Seconds)', value: 'cooldown' }
];

const booleanOptions = [
  { label: 'True', value: true },
  { label: 'False', value: false }
];

const needsExecutionCondition = computed(() => {
  return selectedEdge.value?.modifier?.type === 'condition';
});

const conditionValueMode = computed(() => selectedEdge.value?.modifier?.valueMode || 'input');
const durationValueMode = computed(() => selectedEdge.value?.modifier?.durationMode || 'input');
const operandValueMode = computed(() => selectedEdge.value?.modifier?.valueMode || 'input');

const NUMERIC_OPERATORS = ['>', '<', '>=', '<='];

function findVariableById(varId) {
  if (!varId) return null;
  const locals = scriptStore.activeScript?.localVariables || [];
  const globals = projectStore.activeProject?.globalVariables || [];
  return [...locals, ...globals].find(v => v.id === varId) || null;
}

function normalizeConditionVarType(rawType) {
  const norm = String(rawType || '').toLowerCase();
  if (['boolean', 'bool'].includes(norm)) return 'boolean';
  if (['number', 'int', 'float'].includes(norm)) return 'number';
  if (norm === 'any') return 'any';
  return 'string';
}

const isNumericOperator = computed(() => {
  return NUMERIC_OPERATORS.includes(selectedEdge.value?.modifier?.operator);
});

const selectedConditionVariable = computed(() => {
  return findVariableById(selectedEdge.value?.modifier?.variableId);
});

const effectiveConditionFilterType = computed(() => {
  if (isNumericOperator.value) return 'number';
  if (!selectedConditionVariable.value) return '';
  const t = normalizeConditionVarType(selectedConditionVariable.value.type);
  return t === 'any' ? '' : t;
});

const conditionVarType = computed(() => {
  if (isNumericOperator.value) return 'number';
  const t = normalizeConditionVarType(selectedConditionVariable.value?.type);
  return t === 'any' ? 'string' : t;
});

const conditionOperatorOptions = computed(() => {
  const base = [
    { label: 'Equal (==)', value: '==' },
    { label: 'Not Equal (!=)', value: '!=' }
  ];
  const leftType = selectedConditionVariable.value
    ? normalizeConditionVarType(selectedConditionVariable.value.type)
    : 'any';
  if (leftType === 'number' || leftType === 'any') {
    return [
      ...base,
      { label: 'Greater (>)', value: '>' },
      { label: 'Less (<)', value: '<' },
      { label: 'Greater or Equal (>=)', value: '>=' },
      { label: 'Less or Equal (<=)', value: '<=' }
    ];
  }
  return base;
});

function commitEdgeModifier(newModifier) {
  if (!selectedEdge.value) return;
  const oldModifier = selectedEdge.value.modifier ? { ...selectedEdge.value.modifier } : null;
  scriptHistory.recordEdgeModifierChange(selectedEdge.value.id, oldModifier, newModifier);
  scriptStore.updateEdgeModifier(selectedEdge.value.id, newModifier);
}

function getDefaultValueForVarType(type) {
  const norm = String(type || 'string').toLowerCase();
  if (['boolean', 'bool'].includes(norm)) return true;
  if (['number', 'int', 'float'].includes(norm)) return 0;
  return '';
}

function updateExecutionRuleType(type) {
  if (type === 'condition') {
    commitEdgeModifier({
      type: 'condition',
      variableId: '',
      operator: '==',
      valueMode: 'input',
      value: '',
      valueVariableId: ''
    });
  } else if (type === 'delay') {
    commitEdgeModifier({ type: 'delay', duration: 1, durationMode: 'input', durationVariableId: '' });
  } else if (type === 'cooldown') {
    commitEdgeModifier({ type: 'cooldown', duration: 0.5, durationMode: 'input', durationVariableId: '' });
  } else {
    commitEdgeModifier({ type: 'none' });
  }
}

function updateConditionVariable(variableId) {
  const mod = selectedEdge.value?.modifier || {};
  const targetVar = findVariableById(variableId);
  const normType = targetVar ? normalizeConditionVarType(targetVar.type) : 'any';
  const nextOp = (normType === 'number' || normType === 'any')
    ? (mod.operator || '==')
    : (NUMERIC_OPERATORS.includes(mod.operator) ? '==' : (mod.operator || '=='));

  let nextValueVarId = mod.valueVariableId || '';
  const rightVar = findVariableById(nextValueVarId);
  if (rightVar && targetVar && normType !== 'any') {
    const rightType = normalizeConditionVarType(rightVar.type);
    if (rightType !== 'any' && rightType !== normType) {
      nextValueVarId = '';
    }
  }

  commitEdgeModifier({
    type: 'condition',
    variableId: variableId || '',
    operator: nextOp,
    valueMode: mod.valueMode || 'input',
    value: getDefaultValueForVarType(normType === 'any' ? 'string' : normType),
    valueVariableId: nextValueVarId
  });
}

function updateConditionOperator(operator) {
  const mod = selectedEdge.value?.modifier || {};
  const wantsNumber = NUMERIC_OPERATORS.includes(operator);
  let nextVarId = mod.variableId || '';
  let nextValueVarId = mod.valueVariableId || '';
  let nextValue = mod.value;

  if (wantsNumber) {
    const leftVar = findVariableById(nextVarId);
    if (leftVar) {
      const leftType = normalizeConditionVarType(leftVar.type);
      if (leftType !== 'number' && leftType !== 'any') {
        nextVarId = '';
      }
    }
    const rightVar = findVariableById(nextValueVarId);
    if (rightVar) {
      const rightType = normalizeConditionVarType(rightVar.type);
      if (rightType !== 'number' && rightType !== 'any') {
        nextValueVarId = '';
      }
    }
    if (typeof nextValue !== 'number') {
      const parsed = Number(nextValue);
      nextValue = nextValue !== '' && nextValue !== null && !isNaN(parsed) ? parsed : 0;
    }
  }

  commitEdgeModifier({
    ...mod,
    operator,
    variableId: nextVarId,
    valueVariableId: nextValueVarId,
    value: nextValue
  });
}

function toggleConditionValueMode() {
  const mod = selectedEdge.value?.modifier || {};
  const nextMode = conditionValueMode.value === 'variable' ? 'input' : 'variable';
  commitEdgeModifier({ ...mod, valueMode: nextMode });
}

function updateConditionValueVariable(valueVariableId) {
  const mod = selectedEdge.value?.modifier || {};
  commitEdgeModifier({ ...mod, valueMode: 'variable', valueVariableId: valueVariableId || '' });
}

function updateConditionValue(value) {
  const mod = selectedEdge.value?.modifier || {};
  commitEdgeModifier({ ...mod, value });
}

function updateFlowDuration(duration) {
  const mod = selectedEdge.value?.modifier || {};
  const num = Number(duration);
  commitEdgeModifier({ ...mod, durationMode: 'input', duration: isNaN(num) || num < 0 ? 0 : num });
}

function toggleDurationValueMode() {
  const mod = selectedEdge.value?.modifier || {};
  const nextMode = durationValueMode.value === 'variable' ? 'input' : 'variable';
  commitEdgeModifier({ ...mod, durationMode: nextMode });
}

function updateFlowDurationVariable(durationVariableId) {
  const mod = selectedEdge.value?.modifier || {};
  commitEdgeModifier({ ...mod, durationMode: 'variable', durationVariableId: durationVariableId || '' });
}

function updateModifierType(type) {
  if (!selectedEdge.value) return;
  const mod = selectedEdge.value.modifier || {};
  const isNum = ['add', 'subtract', 'multiply', 'divide'].includes(type) || edgeDataType.value === 'number';
  const defaultValue = isNum ? 0 : '';
  const currentVal = mod.value;
  const newModifier = {
    ...mod,
    type,
    value: (currentVal !== undefined && currentVal !== null && currentVal !== '')
      ? (isNum && typeof currentVal === 'string' && !isNaN(Number(currentVal)) ? Number(currentVal) : currentVal)
      : defaultValue,
    valueMode: mod.valueMode || 'input',
    valueVariableId: mod.valueVariableId || ''
  };
  commitEdgeModifier(newModifier);
}

function toggleOperandValueMode() {
  const mod = selectedEdge.value?.modifier || {};
  const nextMode = operandValueMode.value === 'variable' ? 'input' : 'variable';
  commitEdgeModifier({ ...mod, valueMode: nextMode });
}

function updateModifierValueVariable(valueVariableId) {
  const mod = selectedEdge.value?.modifier || {};
  commitEdgeModifier({ ...mod, valueMode: 'variable', valueVariableId: valueVariableId || '' });
}

function updateModifierValue(val) {
  if (!selectedEdge.value) return;
  const mod = selectedEdge.value.modifier || {};
  commitEdgeModifier({
    ...mod,
    type: mod.type || 'none',
    valueMode: 'input',
    value: val
  });
}

function deleteSelectedEdge() {
  if (selectedEdge.value) {
    scriptStore.removeEdgeFromActive(selectedEdge.value.id);
    scriptStore.selectedEdgeId = null;
  }
}
</script>