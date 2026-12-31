<!-- lokasi: src/editor/nodes/components/NodeData.vue -->
<template>
  <PropertySection 
    v-if="node && (isVariableNode || hasTopData || hasInputPorts || isDynamicNode)" 
    title="Parameters" 
    :icon="Sliders"
  >
    <!-- ================================================================= -->
    <!-- KHUSUS: NODE VARIABLE (GET & SET VARIABLE)                        -->
    <!-- ================================================================= -->
    <template v-if="isVariableNode">
      <div
        v-for="(item, index) in variableItems"
        :key="'var-item-' + index"
        class="space-y-1.5"
        :class="index > 0 ? 'pt-2 border-t border-border' : ''"
        data-testid="node-inspector-variable-item"
        :data-item-index="index"
      >
        <PropertyRow :label="variableItems.length > 1 ? `Variable #${index + 1}` : 'Variable'">
          <template #actions v-if="variableItems.length > 1">
            <button
              type="button"
              @click="removeVariableItem(index)"
              class="text-xs text-muted-foreground hover:text-red-400 transition-colors px-1"
              title="Remove Variable"
              data-testid="node-inspector-remove-variable-btn"
            >
              &times;
            </button>
          </template>
          <VariableSelect
            :model-value="item.variableId"
            :filter-by-type="false"
            @update:model-value="(varId) => onSelectVariable(varId, index)"
          />
        </PropertyRow>

        <template v-if="isVariableSetNode && getVariableSetInputPort(index)">
          <PropertyRow
            label="Value"
            data-testid="node-inspector-port-row"
            :data-port-id="getVariableSetInputPort(index).id"
          >
            <template #actions>
              <span v-if="isInputConnected(getVariableSetInputPort(index).id)" class="text-[9px] font-mono text-green-400 font-bold" data-testid="node-inspector-port-linked-badge">
                LINKED
              </span>
              <span v-else-if="isErrorNotSet(getVariableSetInputPort(index).id, getPortValue(getVariableSetInputPort(index)))" class="text-[9px] font-mono text-red-500 font-bold uppercase tracking-tighter">
                NOT SET
              </span>
            </template>

            <div
              class="flex items-start gap-1.5 w-full rounded-md transition-all"
              :class="{
                'opacity-40 pointer-events-none filter grayscale': isInputConnected(getVariableSetInputPort(index).id),
                'ring-1 ring-red-500/30': !isInputConnected(getVariableSetInputPort(index).id) && isErrorNotSet(getVariableSetInputPort(index).id, getPortValue(getVariableSetInputPort(index)))
              }"
            >
              <IconButton
                @click="handleToggleMode(getVariableSetInputPort(index).id)"
                :disabled="isInputConnected(getVariableSetInputPort(index).id)"
                :active="getMode(getVariableSetInputPort(index).id) === 'variable'"
                :tooltip="getMode(getVariableSetInputPort(index).id) === 'variable' ? 'Switch to Direct Input' : 'Switch to Variable'"
                class="shrink-0"
                data-testid="node-inspector-port-mode-toggle"
              >
                <Variable v-if="getMode(getVariableSetInputPort(index).id) === 'variable'" class="w-3.5 h-3.5 text-purple-400" />
                <Edit3 v-else class="w-3.5 h-3.5" />
              </IconButton>

              <div v-if="getMode(getVariableSetInputPort(index).id) === 'variable'" class="flex-1 min-w-0" data-testid="node-inspector-port-variable-group">
                <VariableInputGroup
                  :binding-value="getVariableBinding(getVariableSetInputPort(index).id)"
                  :data-type="getInputDataType(getVariableSetInputPort(index), getPortValue(getVariableSetInputPort(index)))"
                  :modifier="getVariableModifier(getVariableSetInputPort(index).id)"
                  :custom-text="getCustomText(getVariableSetInputPort(index).id)"
                  :disabled="isInputConnected(getVariableSetInputPort(index).id)"
                  @update:binding-value="handleSetVariableBinding(getVariableSetInputPort(index).id, $event)"
                  @update:modifier="handleSetVariableModifier(getVariableSetInputPort(index).id, $event)"
                  @update:custom-text="handleSetCustomText(getVariableSetInputPort(index).id, $event)"
                  @clear:modifier="handleClearVariableModifier(getVariableSetInputPort(index).id)"
                />
              </div>

              <div v-else class="flex-1 min-w-0">
                <BaseSelect
                  v-if="getInputDataType(getVariableSetInputPort(index), getPortValue(getVariableSetInputPort(index))) === 'boolean'"
                  :model-value="getPortValue(getVariableSetInputPort(index))"
                  :options="booleanOptions"
                  placeholder="Choose..."
                  @update:model-value="handleUpdateDirectValue(getVariableSetInputPort(index).id, $event)"
                  data-testid="node-inspector-port-boolean-select"
                />

                <BaseNumber
                  v-else-if="getInputDataType(getVariableSetInputPort(index), getPortValue(getVariableSetInputPort(index))) === 'number'"
                  :model-value="getPortValue(getVariableSetInputPort(index))"
                  @focus="startScriptTransaction"
                  @blur="endScriptTransactionWithDelay(0)"
                  @update:model-value="handleUpdateDirectValue(getVariableSetInputPort(index).id, $event)"
                  class="font-mono w-full"
                  :placeholder="getPlaceholder(getVariableSetInputPort(index).id, getPortValue(getVariableSetInputPort(index)), 'Number')"
                  data-testid="node-inspector-port-number-input"
                />

                <BaseInput
                  v-else
                  :model-value="getPortValue(getVariableSetInputPort(index))"
                  :model-value-live="getPortValue(getVariableSetInputPort(index))"
                  @update:model-value="handleUpdateDirectValue(getVariableSetInputPort(index).id, $event)"
                  class="w-full"
                  :placeholder="getPlaceholder(getVariableSetInputPort(index).id, getPortValue(getVariableSetInputPort(index)), 'String')"
                  data-testid="node-inspector-port-text-input"
                />
              </div>
            </div>
          </PropertyRow>
        </template>
      </div>

      <div class="pt-2 border-t border-border">
        <button
          type="button"
          @click="addVariableItem"
          class="w-full flex items-center justify-center gap-1.5 py-1.5 px-3 text-xs font-mono border border-dashed border-border rounded-md text-muted-foreground hover:text-foreground hover:border-foreground/50 transition-colors bg-secondary/10 hover:bg-secondary/20"
          data-testid="node-inspector-add-variable-btn"
        >
          <Plus class="w-3.5 h-3.5" />
          <span>Add Variable</span>
        </button>
      </div>
    </template>

    <!-- ================================================================= -->
    <!-- GENERIC NODE INSPECTOR                                            -->
    <!-- ================================================================= -->
    <template v-else>
      <template v-for="(value, key) in node.data" :key="'data-'+key">
        <PropertyRow 
          v-if="shouldShowDataField(key)" 
          :label="formatLabel(key)"
          data-testid="node-inspector-data-row"
          :data-field-key="key"
        >
          <BaseSelect 
            v-if="typeof value === 'boolean'"
            :model-value="value"
            :options="booleanOptions"
            @update:model-value="updateData(key, $event)"
          />

          <BaseNumber 
            v-else-if="typeof value === 'number'"
            :model-value="value"
            @focus="startScriptTransaction"
            @blur="endScriptTransactionWithDelay(0)"
            @update:model-value="updateData(key, $event)"
            class="font-mono"
          />

          <BaseInput 
            v-else-if="isPrimitive(value)"
            :model-value="value"
            @update:model-value="updateData(key, $event)"
          />
        </PropertyRow>
      </template>

      <template v-for="(port, idx) in nonExecutionInputs" :key="'port-'+port.id">
        <PropertyRow 
          :label="port.label || formatLabel(port.id)"
          data-testid="node-inspector-port-row"
          :data-port-id="port.id"
          :data-port-index="idx"
        >
          <template #actions>
            <span v-if="isInputConnected(port.id)" class="text-[9px] font-mono text-green-400 font-bold" data-testid="node-inspector-port-linked-badge">
              LINKED
            </span>
            <span v-else-if="isErrorNotSet(port.id, getPortValue(port))" class="text-[9px] font-mono text-red-500 font-bold uppercase tracking-tighter">
              NOT SET
            </span>

            <button 
              v-if="canDeleteInput(port.id)" 
              type="button"
              @click="removeDynamicInput(port.id, 'input')"
              class="text-xs text-muted-foreground hover:text-red-400 transition-colors px-1"
              title="Remove Port"
            >
              &times;
            </button>
          </template>

          <div 
            class="flex items-start gap-1.5 w-full rounded-md transition-all"
            :class="{ 
              'opacity-40 pointer-events-none filter grayscale': isInputConnected(port.id),
              'ring-1 ring-red-500/30': !isInputConnected(port.id) && isErrorNotSet(port.id, getPortValue(port)) 
            }"
          >
            <IconButton
              @click="toggleMode(port.id)"
              :disabled="isInputConnected(port.id)"
              :active="getMode(port.id) === 'variable'"
              :tooltip="getMode(port.id) === 'variable' ? 'Switch to Direct Input' : 'Switch to Variable'"
              class="shrink-0"
              data-testid="node-inspector-port-mode-toggle"
            >
              <Variable v-if="getMode(port.id) === 'variable'" class="w-3.5 h-3.5 text-purple-400" />
              <Edit3 v-else class="w-3.5 h-3.5" />
            </IconButton>

            <div v-if="getMode(port.id) === 'variable'" class="flex-1 min-w-0" data-testid="node-inspector-port-variable-group">
              <VariableInputGroup
                :binding-value="getVariableBinding(port.id)"
                :data-type="getInputDataType(port, getPortValue(port))"
                :modifier="getVariableModifier(port.id)"
                :custom-text="getCustomText(port.id)"
                :disabled="isInputConnected(port.id)"
                @update:binding-value="setVariableBinding(port.id, $event)"
                @update:modifier="setVariableModifier(port.id, $event)"
                @update:custom-text="handleSetCustomText(port.id, $event)"
                @clear:modifier="clearVariableModifier(port.id)"
              />
            </div>

            <div v-else class="flex-1 min-w-0">
              <BaseSelect 
                v-if="hasOptions(port.id)"
                :model-value="getPortValue(port)"
                :options="getOptions(port.id)"
                placeholder="Choose option..."
                @update:model-value="updateNodeValue(port.id, $event)"
                data-testid="node-inspector-port-options-select"
              />

              <BaseSelect 
                v-else-if="getInputDataType(port, getPortValue(port)) === 'boolean'"
                :model-value="getPortValue(port)"
                :options="booleanOptions"
                placeholder="Choose..."
                @update:model-value="updateNodeValue(port.id, $event)"
                data-testid="node-inspector-port-boolean-select"
              />

              <BaseNumber 
                v-else-if="getInputDataType(port, getPortValue(port)) === 'number'"
                :model-value="getPortValue(port)"
                @focus="startScriptTransaction"
                @blur="endScriptTransactionWithDelay(0)"
                @update:model-value="updateNodeValue(port.id, $event)"
                class="font-mono w-full"
                :placeholder="getPlaceholder(port.id, getPortValue(port), 'Number')"
                data-testid="node-inspector-port-number-input"
              />

              <BaseInput 
                v-else
                :model-value="getPortValue(port)"
                :model-value-live="getPortValue(port)"
                @update:model-value="updateNodeValue(port.id, $event)"
                class="w-full"
                :placeholder="getPlaceholder(port.id, getPortValue(port), 'String')"
                data-testid="node-inspector-port-text-input"
              />
            </div>
          </div>
        </PropertyRow>
      </template>

      <template v-if="!isCustomNode && effectiveDynamicMode === 'outputProperty'">
        <template v-for="port in nonExecutionOutputs" :key="'out-port-'+port.id">
          <PropertyRow :label="port.label || formatLabel(port.id)">
            <template #actions>
              <button 
                type="button"
                @click="removeDynamicInput(port.id, 'output')"
                class="text-xs text-muted-foreground hover:text-red-400 transition-colors px-1"
                title="Remove Port"
              >
                &times;
              </button>
            </template>
            <div class="text-xs text-muted-foreground font-mono py-1 px-2 rounded bg-muted/40 border border-border">
              Output: {{ port.dataType }}
            </div>
          </PropertyRow>
        </template>
      </template>

      <div v-if="isPropertyNode && availableOptions.length > 0" class="pt-2 border-t border-border">
        <PropertyRow label="Add Property">
          <BaseSelect
            :model-value="''"
            :options="availableOptions"
            placeholder="+ Select property..."
            @update:model-value="onAddPropertySelected"
          />
        </PropertyRow>
      </div>

      <div v-if="isSequentialNode" class="pt-2 border-t border-border">
        <button
          type="button"
          @click="handleAddPort('input')"
          class="w-full flex items-center justify-center gap-1.5 py-1.5 px-3 text-xs font-mono border border-dashed border-border rounded-md text-muted-foreground hover:text-foreground hover:border-foreground/50 transition-colors bg-secondary/10 hover:bg-secondary/20"
        >
          <Plus class="w-3.5 h-3.5" />
          <span>+ Add Value (Val {{ nextSequentialNumber }})</span>
        </button>
      </div>

      <div v-if="isSwitchNode" class="pt-2 border-t border-border">
        <button
          type="button"
          @click="handleAddPort('input')"
          class="w-full flex items-center justify-center gap-1.5 py-1.5 px-3 text-xs font-mono border border-dashed border-border rounded-md text-muted-foreground hover:text-foreground hover:border-foreground/50 transition-colors bg-secondary/10 hover:bg-secondary/20"
          data-testid="node-inspector-add-case-btn"
        >
          <Plus class="w-3.5 h-3.5" />
          <span>+ Add Case</span>
        </button>
      </div>

      <div v-if="isKeyNode" class="pt-2 border-t border-border">
        <button
          type="button"
          @click="handleAddPort('input')"
          class="w-full flex items-center justify-center gap-1.5 py-1.5 px-3 text-xs font-mono border border-dashed border-border rounded-md text-muted-foreground hover:text-foreground hover:border-foreground/50 transition-colors bg-secondary/10 hover:bg-secondary/20"
          data-testid="node-inspector-add-key-btn"
        >
          <Plus class="w-3.5 h-3.5" />
          <span>+ Add Key</span>
        </button>
      </div>
    </template>

    <!-- Empty State -->
    <div 
      v-if="!isVariableNode && !hasTopData && !hasInputPorts && !isDynamicNode" 
      class="px-2 py-4 text-center text-xs text-muted-foreground italic"
    >
      No editable parameters.
    </div>
  </PropertySection>
</template>

<script setup>
import { computed } from 'vue';
import { Sliders, Variable, Edit3, Plus } from 'lucide-vue-next';
import { VariableInputGroup, VariableSelect, useNodeInspector, useVariableConfig, useNodeBlueprint, isUserCustomNode } from '@nodes/nodes.js';
import { PropertySection, PropertyRow, BaseInput, BaseNumber, BaseSelect, IconButton } from '@components/components.js';
import { useScriptStore } from '@scripts/scripts.js';
import { useProjectStore } from '@projects/projects.js';

const props = defineProps({ node: Object });
const scriptStore = useScriptStore();
const projectStore = useProjectStore();
const { getVarColor, getDefaultValueForType, sanitizeVariableValue } = useVariableConfig();
const { getNodeBlueprint } = useNodeBlueprint();

const { 
  node, 
  isInputConnected, 
  isErrorNotSet, 
  getMode, 
  toggleMode, 
  getVariableBinding, 
  setVariableBinding, 
  getVariableModifier, 
  setVariableModifier, 
  clearVariableModifier, 
  updateNodeDataField, 
  updateNodeValue, 
  startScriptTransaction, 
  endScriptTransactionWithDelay,
  availableOptions,
  activeDropdownTarget,
  effectiveDynamicMode,
  handleAddPort,
  addFromDropdown,
  removeDynamicInput,
  canDeleteInputPort
} = useNodeInspector(props);

const booleanOptions = [
  { label: 'True', value: true },
  { label: 'False', value: false }
];

const IGNORED_KEYS = [
  'code', 'values', 'propertyOptions', 'dynamicMode', 
  'mappings', 'options', 'valueModes', 'variableBindings', 'variableModifiers',
  'variableId', 'scope', 'items', 'cases', 'execInMode', 'execInSignal'
];

const isVariableNode = computed(() => {
  return ['variableGet', 'variable_get', 'variableSet', 'variable_set'].includes(node.value?.type);
});

const isVariableGetNode = computed(() => {
  return node.value?.type === 'variableGet' || node.value?.type === 'variable_get';
});

const isVariableSetNode = computed(() => {
  return node.value?.type === 'variableSet' || node.value?.type === 'variable_set';
});

const getVarInputPortId = (index) => (index === 0 ? 'value' : `value${index}`);
const getVarOutputPortId = (index, isGet) => {
  if (isGet) return index === 0 ? 'value' : `value${index}`;
  return index === 0 ? 'valueOut' : `valueOut${index}`;
};

const variableItems = computed(() => {
  if (!isVariableNode.value || !node.value) return [];
  const rawItems = node.value.data?.items;
  if (Array.isArray(rawItems) && rawItems.length > 0) {
    if (rawItems.length === 1 && !rawItems[0]?.variableId && node.value.data?.variableId) {
      return [{ ...rawItems[0], variableId: node.value.data.variableId }];
    }
    return rawItems;
  }
  return [{ variableId: node.value.data?.variableId || null, value: null, dataType: 'any' }];
});

const getVariableSetInputPort = (index) => {
  if (!isVariableSetNode.value || !Array.isArray(node.value?.inputs)) return null;
  const expectedId = getVarInputPortId(index);
  return node.value.inputs.find(p => p.id === expectedId) || null;
};

const isCustomNode = computed(() => {
  return isUserCustomNode(node.value);
});

const isSwitchNode = computed(() => {
  return !isCustomNode.value && node.value?.type === 'logicSwitch';
});

const isKeyNode = computed(() => {
  return !isCustomNode.value && (node.value?.type === 'eventOnKey' || node.value?.type === 'eventAdvancedKey');
});

const isDynamicNode = computed(() => {
  if (isCustomNode.value) return false;
  const mode = effectiveDynamicMode.value;
  return mode === 'inputProperty' || mode === 'outputProperty' || mode === 'sequential' || mode === 'switch' || mode === 'keyboard' || isSwitchNode.value || isKeyNode.value;
});

const isPropertyNode = computed(() => {
  if (isCustomNode.value) return false;
  const mode = effectiveDynamicMode.value;
  return mode === 'inputProperty' || mode === 'outputProperty';
});

const isSequentialNode = computed(() => {
  return !isCustomNode.value && effectiveDynamicMode.value === 'sequential';
});

const nextSequentialNumber = computed(() => {
  if (!node.value?.inputs) return 1;
  return node.value.inputs.filter(p => !['execIn', 'targetEntity', 'targetLayer'].includes(p.id)).length + 1;
});

const nonExecutionInputs = computed(() => {
  if (!node.value || !Array.isArray(node.value.inputs)) return [];
  return node.value.inputs.filter(port => {
    const dType = String(port.dataType || '').toLowerCase();
    const pId = String(port.id || '').toLowerCase();
    return dType !== 'execution';
  });
});

const nonExecutionOutputs = computed(() => {
  if (!node.value || !Array.isArray(node.value.outputs)) return [];
  return node.value.outputs.filter(port => {
    const dType = String(port.dataType || '').toLowerCase();
    const pId = String(port.id || '').toLowerCase();
    return dType !== 'execution';
  });
});

const hasInputPorts = computed(() => nonExecutionInputs.value.length > 0);

const hasTopData = computed(() => {
  const data = node.value?.data || {};
  return Object.keys(data).filter(k => shouldShowDataField(k)).length > 0;
});

function canDeleteInput(portId) {
  return canDeleteInputPort(node.value, portId);
}

function onAddPropertySelected(optionValue) {
  if (!optionValue || !node.value) return;
  activeDropdownTarget.value = effectiveDynamicMode.value === 'outputProperty' ? 'output' : 'input';
  addFromDropdown(optionValue);
}

function getCustomText(portId) {
  return node.value?.data?.variableModifiers?.[portId]?.format || '';
}

function handleSetCustomText(portId, text) {
  const currentMods = node.value?.data?.variableModifiers || {};
  const existing = currentMods[portId] || { type: 'none', value: 0 };
  updateNodeDataField('data.variableModifiers', {
    ...currentMods,
    [portId]: { ...existing, format: text }
  });
  regenerateVariableSetCode();
}

function handleToggleMode(portId) {
  toggleMode(portId);
  regenerateVariableSetCode();
}

function handleSetVariableBinding(portId, varId) {
  setVariableBinding(portId, varId);
  regenerateVariableSetCode();
}

function handleSetVariableModifier(portId, modifier) {
  setVariableModifier(portId, modifier);
  regenerateVariableSetCode();
}

function handleClearVariableModifier(portId) {
  clearVariableModifier(portId);
  regenerateVariableSetCode();
}

function handleUpdateDirectValue(portId, value) {
  updateNodeValue(portId, value);
  regenerateVariableSetCode();
}

function findVariableMeta(varId) {
  if (!varId) return null;
  const globals = (projectStore.activeProject?.globalVariables || []).map(v => ({ ...v, scope: 'Global' }));
  const locals = (scriptStore.activeScript?.localVariables || []).map(v => ({ ...v, scope: 'Local' }));
  return [...globals, ...locals].find(v => v.id === varId) || null;
}

function regenerateVariableSetCode() {
  if (!node.value || !isVariableSetNode.value) return;
  syncVariableNode(variableItems.value);
}

function buildVariableNodeCode(items, isGet) {
  const lines = [];
  items.forEach((item, index) => {
    const targetVar = findVariableMeta(item?.variableId);
    const outId = getVarOutputPortId(index, isGet);
    if (isGet) {
      if (targetVar) {
        const getMethod = targetVar.scope === 'Global' ? 'getGlobal' : 'getLocal';
        lines.push(`outputs.${outId} = context.${getMethod}('${targetVar.name}');`);
      } else {
        lines.push(`outputs.${outId} = null;`);
      }
    } else {
      const inId = getVarInputPortId(index);
      const valRef = `val${index}`;
      lines.push(`const ${valRef} = inputs.${inId};`);
      if (targetVar) {
        const setMethod = targetVar.scope === 'Global' ? 'setGlobal' : 'setLocal';
        lines.push(`context.${setMethod}('${targetVar.name}', ${valRef});`);
      }
      lines.push(`outputs.${outId} = ${valRef};`);
    }
  });
  if (!isGet) {
    lines.push('outputs.execOut = true;');
  }
  lines.push('return;');
  return lines.join('\n');
}

function syncVariableNode(rawItems) {
  if (!node.value) return;
  const isGet = isVariableGetNode.value;
  const items = rawItems.map(item => ({
    variableId: item?.variableId || null,
    value: item?.value ?? null,
    dataType: item?.dataType || 'any'
  }));

  if (!node.value.data) node.value.data = {};
  if (!node.value.data.values) node.value.data.values = {};

  const firstVar = findVariableMeta(items[0]?.variableId);
  node.value.data.items = items;
  node.value.data.variableId = firstVar ? firstVar.id : (items[0]?.variableId || null);
  node.value.data.scope = firstVar ? firstVar.scope : (node.value.data.scope || 'Local');

  let title;
  let headerColor = '#B0BEC5';
  if (items.length === 1) {
    if (firstVar) {
      title = isGet ? `Get ${firstVar.name}` : `Set ${firstVar.name}`;
      headerColor = getVarColor(firstVar.type);
    } else {
      title = isGet ? 'Get Variable' : 'Set Variable';
    }
  } else {
    title = isGet ? `Get Variables (${items.length})` : `Set Variables (${items.length})`;
  }

  node.value.label = title;
  if (node.value.settings) {
    node.value.settings.headerTitle = title;
    node.value.settings.headerColor = headerColor;
  }

  const nextInputs = isGet
    ? []
    : [{ id: 'execIn', dataType: 'execution', color: '#FFFFFF' }];
  const nextOutputs = isGet
    ? []
    : [{ id: 'execOut', dataType: 'execution', color: '#FFFFFF' }];

  items.forEach((item, index) => {
    const targetVar = findVariableMeta(item.variableId);
    const varType = targetVar ? (targetVar.type || 'String').toLowerCase() : 'any';
    const varColor = targetVar ? getVarColor(targetVar.type) : '#B0BEC5';
    const portLabel = targetVar ? targetVar.name : `Var ${index + 1}`;
    item.dataType = varType;

    if (isGet) {
      nextOutputs.push({
        id: getVarOutputPortId(index, true),
        label: portLabel,
        dataType: varType,
        color: varColor
      });
    } else {
      const inId = getVarInputPortId(index);
      const outId = getVarOutputPortId(index, false);
      nextInputs.push({
        id: inId,
        label: portLabel,
        dataType: varType,
        color: varColor
      });
      nextOutputs.push({
        id: outId,
        label: portLabel,
        dataType: varType,
        color: varColor
      });
      if (node.value.data.values[inId] === undefined) {
        node.value.data.values[inId] = item.value ?? '';
      }
    }
  });

  node.value.inputs = nextInputs;
  node.value.outputs = nextOutputs;
  node.value.data.code = buildVariableNodeCode(items, isGet);
  scriptStore.saveActiveScript();
}

function onSelectVariable(newVarId, index = 0) {
  if (!node.value || !newVarId) return;
  const targetVar = findVariableMeta(newVarId);
  if (!targetVar) return;

  const isGet = isVariableGetNode.value;
  const varType = (targetVar.type || 'String').toLowerCase();
  const nextItems = variableItems.value.map(item => ({ ...item }));
  while (nextItems.length <= index) {
    nextItems.push({ variableId: null, value: null, dataType: 'any' });
  }

  const defaultVal = !isGet
    ? (targetVar.defaultValue !== undefined
      ? (typeof sanitizeVariableValue === 'function' ? sanitizeVariableValue(targetVar.defaultValue, targetVar.type) : targetVar.defaultValue)
      : (typeof getDefaultValueForType === 'function' ? getDefaultValueForType(varType) : ''))
    : null;

  nextItems[index] = {
    variableId: targetVar.id,
    value: defaultVal,
    dataType: varType
  };

  if (!isGet) {
    if (!node.value.data.values) node.value.data.values = {};
    node.value.data.values[getVarInputPortId(index)] = defaultVal;
  }

  syncVariableNode(nextItems);
}

function addVariableItem() {
  if (!node.value) return;
  const nextItems = variableItems.value.map(item => ({ ...item }));
  nextItems.push({ variableId: null, value: null, dataType: 'any' });
  syncVariableNode(nextItems);
}

function shiftPortRecord(record, removedIndex, count, getPortId) {
  if (!record || typeof record !== 'object') return record;
  const next = { ...record };
  for (let i = removedIndex; i < count; i++) {
    const currId = getPortId(i);
    const nextId = getPortId(i + 1);
    if (i < count - 1 && nextId in record) {
      next[currId] = record[nextId];
    } else {
      delete next[currId];
    }
  }
  delete next[getPortId(count - 1)];
  return next;
}

function removeVariableItem(removedIndex) {
  if (!node.value) return;
  const currentItems = variableItems.value;
  if (currentItems.length <= 1) return;

  const isGet = isVariableGetNode.value;
  const prevCount = currentItems.length;
  const nextItems = currentItems.filter((_, i) => i !== removedIndex).map(item => ({ ...item }));

  if (!isGet && node.value.data) {
    const inIdFn = (i) => getVarInputPortId(i);
    node.value.data.values = shiftPortRecord(node.value.data.values, removedIndex, prevCount, inIdFn);
    node.value.data.valueModes = shiftPortRecord(node.value.data.valueModes, removedIndex, prevCount, inIdFn);
    node.value.data.variableBindings = shiftPortRecord(node.value.data.variableBindings, removedIndex, prevCount, inIdFn);
    node.value.data.variableModifiers = shiftPortRecord(node.value.data.variableModifiers, removedIndex, prevCount, inIdFn);
  }

  const edges = scriptStore.activeScript?.edges;
  if (Array.isArray(edges)) {
    const removedIn = !isGet ? getVarInputPortId(removedIndex) : null;
    const removedOut = getVarOutputPortId(removedIndex, isGet);
    const inShift = new Map();
    const outShift = new Map();
    for (let i = removedIndex + 1; i < prevCount; i++) {
      if (!isGet) inShift.set(getVarInputPortId(i), getVarInputPortId(i - 1));
      outShift.set(getVarOutputPortId(i, isGet), getVarOutputPortId(i - 1, isGet));
    }

    scriptStore.activeScript.edges = edges.filter(e => {
      if (e.target === node.value.id && removedIn && e.targetHandle === removedIn) return false;
      if (e.source === node.value.id && e.sourceHandle === removedOut) return false;
      return true;
    }).map(e => {
      if (e.target === node.value.id && inShift.has(e.targetHandle)) {
        return { ...e, targetHandle: inShift.get(e.targetHandle) };
      }
      if (e.source === node.value.id && outShift.has(e.sourceHandle)) {
        return { ...e, sourceHandle: outShift.get(e.sourceHandle) };
      }
      return e;
    });
  }

  syncVariableNode(nextItems);
}

function getPortValue(port) {
  if (!node.value?.data?.values) return port.defaultValue ?? '';
  const values = node.value.data.values;
  if (values[port.id] !== undefined) return values[port.id];
  if (values[port.label] !== undefined) return values[port.label];
  return port.defaultValue ?? '';
}

function shouldShowDataField(key) {
  if (IGNORED_KEYS.includes(key)) return false;
  const fields = node.value?.settings?.visibleDataFields;
  if (Array.isArray(fields) && fields.length > 0) return fields.includes(key);
  return true;
}

function isNotSet(value) {
  return value === undefined || value === null || value === '';
}

function getPlaceholder(key, value, type) {
  if ((String(key).startsWith('targetEntity') || String(key).startsWith('targetLayer')) && isNotSet(value)) return 'self';
  if (isNotSet(value)) return `Empty ${type}...`;
  return '';
}

function getBlueprintOptions(key) {
  if (!node.value?.type) return null;
  const bp = getNodeBlueprint(node.value.type);
  return bp?.defaultData?.data?.options?.[key] || null;
}

function hasOptions(key) {
  return !!(node.value?.data?.options?.[key] || getBlueprintOptions(key));
}

function getOptions(key) {
  return node.value?.data?.options?.[key] || getBlueprintOptions(key) || [];
}

function isPrimitive(val) {
  return val !== null && typeof val !== 'object';
}

function getInputDataType(port, val) {
  if (port && (port.dataType || port.type)) {
    const type = String(port.dataType || port.type).toLowerCase();
    if (type === 'any') return 'any';
    if (['number', 'float', 'int'].includes(type)) return 'number';
    if (['boolean', 'bool'].includes(type)) return 'boolean';
    if (['string', 'text'].includes(type)) return 'string';
    if (['list', 'array'].includes(type)) return 'list';
    if (['map', 'object'].includes(type)) return 'map';
  }
  if (val !== null && val !== undefined && val !== '') return typeof val;
  return 'string';
}

function formatLabel(key) {
  if (typeof key !== 'string') return String(key);
  return key.replace(/([A-Z])/g, ' $1').replace(/^./, str => str.toUpperCase());
}

function updateData(key, value) {
  updateNodeDataField(`data.${key}`, value);
}
</script>