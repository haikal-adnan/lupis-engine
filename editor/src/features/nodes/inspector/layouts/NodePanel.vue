<template>
  <div class="h-full flex flex-col bg-background text-foreground border-l border-border" data-testid="node-inspector-panel">
    <!-- SINGLE NODE SELECTED -->
    <ScrollArea v-if="targetInspectorNode" class="flex-1" data-testid="node-inspector-single-node-content">
      <div class="p-2 space-y-1">
        <NodeHeader />
        <div
          v-if="nodeValidationIssues.length > 0"
          data-testid="node-inspector-validation-list"
          class="rounded-md border border-border bg-muted/30 p-2 flex flex-col gap-1"
        >
          <div
            v-for="(issue, idx) in nodeValidationIssues"
            :key="idx"
            data-testid="node-inspector-validation-item"
            class="flex items-start gap-1.5 text-[11px] leading-snug"
            :class="issue.severity === 'error' ? 'text-red-500' : 'text-amber-500'"
          >
            <span class="font-mono font-bold uppercase shrink-0">{{ issue.severity === 'error' ? 'ERR' : 'WARN' }}</span>
            <span class="text-foreground break-words">{{ issue.message }}</span>
          </div>
        </div>
        <PropertySection
          v-if="hasExecInPort"
          title="Exec In"
          data-testid="node-inspector-exec-in-section"
        >
          <PropertyRow label="Trigger" data-testid="node-inspector-exec-in-row">
            <template #actions>
              <span
                v-if="isExecInConnected"
                class="text-[9px] font-mono text-green-400 font-bold"
                data-testid="node-inspector-exec-in-linked-badge"
              >
                LINKED
              </span>
            </template>

            <div :class="{ 'opacity-40 pointer-events-none filter grayscale': isExecInConnected }">
              <BaseSelect
                :model-value="execInMode"
                :options="execInOptions"
                :disabled="isExecInConnected"
                @update:model-value="updateExecInMode"
                data-testid="node-inspector-exec-in-mode-select"
              />
            </div>
          </PropertyRow>

          <PropertyRow
            v-if="execInMode === 'onSignal'"
            label="Signal Name"
            data-testid="node-inspector-exec-in-signal-row"
          >
            <template #actions>
              <span
                v-if="!isExecInConnected && isErrorNotSet('execInSignal', execInSignal)"
                class="text-[9px] font-mono text-red-500 font-bold uppercase tracking-tighter"
              >
                NOT SET
              </span>
            </template>

            <div
              class="flex items-start gap-1.5 w-full rounded-md transition-all"
              :class="{
                'opacity-40 pointer-events-none filter grayscale': isExecInConnected,
                'ring-1 ring-red-500/30': !isExecInConnected && isErrorNotSet('execInSignal', execInSignal)
              }"
            >
              <IconButton
                @click="toggleMode('execInSignal')"
                :disabled="isExecInConnected"
                :active="getMode('execInSignal') === 'variable'"
                :tooltip="getMode('execInSignal') === 'variable' ? 'Switch to Direct Input' : 'Switch to Variable'"
                class="shrink-0"
                data-testid="node-inspector-exec-in-signal-mode-toggle"
              >
                <Variable v-if="getMode('execInSignal') === 'variable'" class="w-3.5 h-3.5 text-purple-400" />
                <Edit3 v-else class="w-3.5 h-3.5" />
              </IconButton>

              <div
                v-if="getMode('execInSignal') === 'variable'"
                class="flex-1 min-w-0"
                data-testid="node-inspector-exec-in-signal-variable-group"
              >
                <VariableInputGroup
                  :binding-value="getVariableBinding('execInSignal')"
                  data-type="string"
                  :modifier="getVariableModifier('execInSignal')"
                  :custom-text="execInSignalCustomText"
                  :disabled="isExecInConnected"
                  @update:binding-value="setVariableBinding('execInSignal', $event)"
                  @update:modifier="setVariableModifier('execInSignal', $event)"
                  @update:custom-text="setExecInSignalCustomText"
                  @clear:modifier="clearVariableModifier('execInSignal')"
                />
              </div>

              <div v-else class="flex-1 min-w-0">
                <BaseInput
                  :model-value="execInSignal"
                  :model-value-live="execInSignal"
                  :disabled="isExecInConnected"
                  placeholder="Signal name"
                  class="w-full"
                  @update:model-value="updateNodeDataField('data.execInSignal', $event)"
                  data-testid="node-inspector-exec-in-signal-input"
                />
              </div>
            </div>
          </PropertyRow>
        </PropertySection>
        <component 
          v-if="customInspectorComponent" 
          :is="customInspectorComponent" 
          :node="targetInspectorNode" 
        />
        <NodeData v-else />
        <NodePorts />
      </div>
    </ScrollArea>

    <!-- MULTIPLE NODES SELECTED -->
    <div 
      v-else-if="selectedNodeIds.length > 1 && !isCodeEditorTab" 
      class="flex-1 flex flex-col items-center justify-center text-muted-foreground p-4 text-center select-none"
      data-testid="node-inspector-multi-selected-state"
    >
      <div class="w-12 h-12 rounded-full border border-blue-500 flex items-center justify-center mb-3 text-blue-500">
        <Layers class="w-6 h-6" />
      </div>
      <p class="text-xs font-semibold text-foreground" data-testid="node-inspector-multi-selected-count">
        {{ selectedNodeIds.length }} Nodes Selected
      </p>
      <p class="text-[10px] text-muted-foreground/70 mt-1 max-w-[180px]">
        Node settings nonaktif ketika lebih dari 1 node dipilih.
      </p>
    </div>

    <!-- EDGE SELECTED -->
    <ScrollArea v-else-if="selectedEdgeId && !isCodeEditorTab" class="flex-1" data-testid="node-inspector-edge-content">
      <div class="p-2 space-y-1">
        <NodeEdge />
      </div>
    </ScrollArea>

    <!-- EMPTY STATE / GRAPH SETTINGS -->
    <ScrollArea
      v-else-if="scriptStore.activeScript && !isCodeEditorTab"
      class="flex-1"
      data-testid="node-inspector-empty-selection-state"
    >
      <div class="p-2 space-y-1 pb-10">
        <GraphSettings />
      </div>
    </ScrollArea>

    <div v-else class="flex-1 flex flex-col items-center justify-center text-muted-foreground p-4 text-center" data-testid="node-inspector-empty-selection-state">
      <div class="w-12 h-12 rounded-full bg-muted/30 flex items-center justify-center mb-3">
        <Workflow class="w-6 h-6 opacity-50" />
      </div>
      <p class="text-xs font-medium">Select a node or edge to edit</p>
      <p class="text-[10px] text-muted-foreground/60 mt-1">Click a node or wire in the graph</p>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue';
import { Workflow, Layers, Variable, Edit3 } from 'lucide-vue-next';
import {
  NodeHeader,
  NodeData,
  NodePorts,
  NodeEdge,
  GraphSettings,
  VariableInputGroup,
  useNodeLogic,
  useNodeInspector
} from '@nodes/nodes.js';
import {
  ScrollArea,
  PropertySection,
  PropertyRow,
  BaseSelect,
  BaseInput,
  IconButton
} from '@components/components.js';
import { useWorkspaceStore } from '@workspaces/workspaces.js';
import { useProjectStore } from '@projects/projects.js';
import { useSceneStore } from '@scenes/scenes.js';
import { validateScriptGraph } from '@core/Script/ScriptValidator.js';
import { getCustomInspectorForNode } from './custom/index.js';

const workspaceStore = useWorkspaceStore();
const projectStore = useProjectStore();
const sceneStore = useSceneStore();
const { selectedNode, scriptStore } = useNodeLogic();

const selectedNodeIds = computed(() => scriptStore.selectedNodeIds);
const selectedEdgeId = computed(() => scriptStore.selectedEdgeId);

const activeTab = computed(() => workspaceStore.activeTab);
const isCodeEditorTab = computed(() => activeTab.value?.type === 'code_editor');

const targetInspectorNode = computed(() => {
  if (isCodeEditorTab.value) {
    const tabNodeId = activeTab.value?.nodeId || activeTab.value?.id?.replace('code_', '');
    if (!scriptStore.activeScript || !tabNodeId) return null;
    return scriptStore.activeScript.nodes.find(n => n.id === tabNodeId);
  }
  return selectedNode.value;
});

const nodeValidationIssues = computed(() => {
  const active = scriptStore.activeScript;
  const node = targetInspectorNode.value;
  if (!active || !node?.id) return [];
  const list = validateScriptGraph(active, {
    variables: projectStore.activeProject?.globalVariables || [],
    sceneEntities: sceneStore.activeScene?.entities
  }).byNodeId?.get(node.id) || [];
  return list.filter(i => i.severity === 'error' || i.severity === 'warn');
});

const {
  isInputConnected,
  isErrorNotSet,
  getMode,
  toggleMode,
  getVariableBinding,
  setVariableBinding,
  getVariableModifier,
  setVariableModifier,
  clearVariableModifier,
  updateNodeDataField
} = useNodeInspector({
  get node() {
    return targetInspectorNode.value;
  }
});

const execInOptions = [
  { label: 'Wire (Manual)', value: 'wire' },
  { label: 'On Tick', value: 'onTick' },
  { label: 'On Scene Start', value: 'onSceneStart' },
  { label: 'On Signal', value: 'onSignal' }
];

const hasExecInPort = computed(() => {
  return Boolean(
    targetInspectorNode.value?.inputs?.some(
      p => p.id === 'execIn' && String(p.dataType || '').toLowerCase() === 'execution'
    )
  );
});

const isExecInConnected = computed(() => isInputConnected('execIn'));
const execInMode = computed(() => targetInspectorNode.value?.data?.execInMode || 'wire');
const execInSignal = computed(() => targetInspectorNode.value?.data?.execInSignal ?? '');
const execInSignalCustomText = computed(
  () => targetInspectorNode.value?.data?.variableModifiers?.execInSignal?.format || ''
);

function updateExecInMode(mode) {
  updateNodeDataField('data.execInMode', mode || 'wire');
}

function setExecInSignalCustomText(text) {
  const currentMods = targetInspectorNode.value?.data?.variableModifiers || {};
  const existing = currentMods.execInSignal || { type: 'none', value: 0 };
  updateNodeDataField('data.variableModifiers', {
    ...currentMods,
    execInSignal: { ...existing, format: text }
  });
}

const customInspectorComponent = computed(() => {
  return getCustomInspectorForNode(targetInspectorNode.value);
});
</script>