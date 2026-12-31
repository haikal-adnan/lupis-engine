<template>
  <div
    class="h-full w-full bg-background flex flex-col relative overflow-hidden"
    data-testid="variable-modal"
  >
    <header class="border-b border-border bg-background shrink-0">
      <div class="max-w-5xl mx-auto w-full px-4 sm:px-6 py-3.5 flex flex-col gap-3">
        <div class="flex items-center justify-between gap-3">
          <div class="flex items-center gap-1.5 min-w-0 flex-1 overflow-hidden">
            <h1 class="text-sm font-semibold text-foreground shrink-0">Variables</h1>
            <template v-for="(level, index) in stack.slice(1)" :key="index">
              <ChevronRight class="w-3.5 h-3.5 text-muted-foreground shrink-0" />
              <button
                type="button"
                @click="navigateTo(index + 1)"
                class="flex items-center gap-1.5 px-1.5 py-0.5 rounded text-xs truncate"
                :class="index + 1 === stack.length - 1 ? 'font-medium text-foreground cursor-default' : 'text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer'"
                :disabled="index + 1 === stack.length - 1"
              >
                <span class="w-2 h-2 rounded-full shrink-0" :style="{ backgroundColor: getVarColor(level.type) }"></span>
                <span class="truncate">{{ level.label }}</span>
              </button>
            </template>
            <button
              v-if="!isRootLevel"
              type="button"
              class="ml-2 text-xs text-muted-foreground hover:text-foreground underline underline-offset-2 shrink-0 cursor-pointer"
              @click="navigateTo(0)"
            >
              Back
            </button>
          </div>

          <div class="flex items-center gap-2 shrink-0">
            <BaseSearchInput
              v-model="searchQuery"
              placeholder="Search variables..."
              data-testid="variable-modal-search-input"
              class="w-40 sm:w-56"
            />

            <button
              v-if="!isRootLevel"
              type="button"
              @click="openRawEditor"
              data-testid="variable-modal-raw-editor-btn"
              class="h-8 px-2.5 flex items-center gap-1.5 rounded-md border border-border text-xs text-muted-foreground hover:text-foreground hover:bg-muted cursor-pointer"
              title="Edit Raw JSON"
            >
              <Code class="w-3.5 h-3.5" />
              <span class="hidden sm:inline">JSON</span>
            </button>
          </div>
        </div>

        <div class="flex flex-wrap items-center gap-3">
          <div class="inline-flex items-center bg-muted/60 p-0.5 rounded-md border border-border shrink-0">
            <button
              type="button"
              @click="switchScope('Global')"
              data-testid="variable-modal-scope-global-btn"
              class="px-3 py-1 rounded text-xs font-medium cursor-pointer"
              :class="currentScope === 'Global' ? 'bg-background text-primary font-semibold' : 'text-muted-foreground hover:text-foreground'"
            >
              Global
            </button>
            <button
              type="button"
              @click="switchScope('Local')"
              data-testid="variable-modal-scope-local-btn"
              class="px-3 py-1 rounded text-xs font-medium cursor-pointer"
              :class="currentScope === 'Local' ? 'bg-background text-primary font-semibold' : 'text-muted-foreground hover:text-foreground'"
            >
              Local
            </button>
          </div>

          <div
            v-if="currentScope === 'Local'"
            class="flex items-center gap-2 min-w-0"
          >
            <span class="text-xs text-muted-foreground shrink-0">Script</span>
            <BaseSelect
              v-if="scriptOptions.length > 0"
              :model-value="selectedScriptId"
              :options="scriptOptions"
              placeholder="Select script"
              data-testid="variable-panel-script-select"
              class="w-48 sm:w-56 text-xs"
              @update:model-value="handleSelectScript"
            />
            <span v-else class="text-xs text-muted-foreground">No scripts</span>
          </div>

          <label
            v-if="isRootLevel && currentScope === 'Global'"
            data-testid="variable-modal-always-reset-label"
            class="inline-flex items-center gap-1.5 text-xs text-muted-foreground select-none cursor-pointer"
          >
            <input
              type="checkbox"
              :checked="alwaysResetEnabled"
              data-testid="variable-modal-always-reset-checkbox"
              class="h-3.5 w-3.5 accent-primary cursor-pointer"
              @change="handleToggleAlwaysReset($event.target.checked)"
            />
            <span>Always Reset Persist</span>
          </label>

          <button
            v-if="isRootLevel && currentScope === 'Global' && hasAnySavedGlobal"
            type="button"
            data-testid="variable-modal-reset-all-saved-btn"
            class="h-7 px-2.5 rounded border border-border text-xs text-muted-foreground hover:text-foreground hover:bg-muted cursor-pointer"
            @click="handleResetAllSaved"
          >
            Reset Saved
          </button>
        </div>
      </div>
    </header>

    <div ref="scrollContainerRef" class="w-full flex-1 min-h-0 bg-background overflow-y-auto custom-scroll">
      <div class="max-w-5xl mx-auto w-full px-4 sm:px-6 py-5 pb-16 flex flex-col">
        <div class="overflow-x-auto -mx-4 px-4 sm:mx-0 sm:px-0 custom-scroll" data-testid="variable-modal-scroll-area">
          <div class="min-w-[540px]">
            <div v-if="displayItems.length > 0" class="flex items-center gap-2 pl-9 pr-12 mb-2 text-[10px] font-semibold text-muted-foreground uppercase tracking-wider select-none">
              <div v-if="isRootLevel" class="w-8 text-center shrink-0" title="Expose variable">Panel</div>
              <div v-if="isRootLevel" class="w-40">Variable Name</div>
              <div v-else-if="currentType?.toLowerCase() === 'map'" class="w-36">Map Key</div>
              <div v-else class="w-10 text-center">Index</div>

              <div class="w-32">Type</div>
              <div class="flex-1">Value / Structure</div>
            </div>

            <TransitionGroup name="list-reorder" tag="div" class="flex flex-col gap-2 relative">
          <div
            v-for="(item, idx) in displayItems"
            :key="item.keyId || item.id || idx"
            data-testid="variable-modal-item-row"
            :data-variable-name="item.name"
            :data-variable-type="item.type"
            :data-variable-id="item.id"
            draggable="true"
            @dragstart="onDragStart($event, idx)"
            @dragend="onDragEnd"
            @dragover.prevent
            @dragenter.prevent
            @drop="onDrop($event, idx)"
            class="group flex items-center gap-2 p-2 pr-3 rounded-lg border border-border bg-card hover:border-primary/30 select-none"
            :class="{ 'opacity-40 border-primary/50 bg-primary/5 pointer-events-none': dragIndex === idx }"
          >
            <div class="cursor-grab active:cursor-grabbing p-1 text-muted-foreground group-hover:text-primary/60 shrink-0 select-none">
              <GripVertical class="w-4 h-4" />
            </div>

            <div v-if="isRootLevel" class="w-8 flex justify-center shrink-0" @dragstart.stop>
              <input
                type="checkbox"
                :checked="!!item.isExposed"
                @change="e => handleUpdateField(item, 'isExposed', e.target.checked)"
                data-testid="variable-modal-expose-checkbox"
                class="w-4 h-4 rounded border-border text-primary focus:ring-primary/50 cursor-pointer accent-primary"
              />
            </div>

            <div v-if="isRootLevel" class="w-40 shrink-0 flex items-center gap-1.5" @dragstart.stop>
              <input
                :value="item.name"
                @change="e => handleUpdateField(item, 'name', e.target.value)"
                @keydown.enter="$event.target.blur()"
                data-testid="variable-modal-name-input"
                placeholder="Var Name..."
                class="w-full min-w-0 bg-transparent border-b border-transparent hover:border-border focus:border-primary outline-none font-bold text-xs py-1 text-foreground select-text"
              />
              <span
                v-if="currentScope === 'Global' && item.persist"
                data-testid="variable-modal-persist-badge"
                class="shrink-0 px-1 py-0.5 rounded border border-border bg-muted text-[9px] font-mono uppercase tracking-wider text-foreground"
              >
                Persist
              </span>
            </div>

            <div v-else-if="currentType?.toLowerCase() === 'map'" class="w-36 shrink-0" @dragstart.stop>
              <BaseInput
                :model-value="item.key"
                @update:model-value="val => handleMapKeyChange(item.key, val)"
                placeholder="Key..."
                class="font-mono text-xs select-text"
              />
            </div>

            <div v-else class="w-10 text-[10px] font-mono text-muted-foreground font-bold text-center select-none shrink-0">
              {{ item.index ?? idx }}
            </div>

            <div class="w-32 shrink-0" @dragstart.stop>
              <BaseSelect
                :model-value="item.type"
                :options="typeOptions"
                @update:model-value="val => handleTypeChange(item, val)"
                data-testid="variable-modal-type-select"
                class="w-full text-xs"
              />
            </div>

            <div class="flex-1 min-w-[150px]" @dragstart.stop>
              <BaseButton
                v-if="isCollectionType(item.type)"
                @click="enterNestedLevel(item, idx)"
                data-testid="variable-modal-configure-collection-btn"
                variant="outline"
                class="w-full justify-center border-dashed gap-2 hover:bg-primary/5 hover:border-primary/40 text-xs h-9"
              >
                <Settings2 class="w-3.5 h-3.5 text-primary" />
                <span>Configure {{ item.type.toUpperCase() }}</span>
                <span class="opacity-60 text-[10px]">({{ getNestedCount(item.value) }} items)</span>
              </BaseButton>

              <BaseSelect
                v-else-if="item.type?.toLowerCase() === 'boolean'"
                data-testid="variable-modal-value-bool-select"
                :model-value="item.value"
                @update:model-value="val => handleValueChange(item, val)"
                :options="boolOptions"
              />
              <BaseNumber
                data-testid="variable-modal-value-number-input"
                v-else-if="item.type?.toLowerCase() === 'number'"
                :model-value="item.value"
                @update:model-value="val => handleValueChange(item, val)"
                class="font-mono text-xs select-text"
              />
              <BaseInput
                v-else
                data-testid="variable-modal-value-string-input"
                :model-value="item.value"
                @update:model-value="val => handleValueChange(item, val)"
                placeholder="Value..."
                class="text-xs select-text"
              />

              <div
                v-if="getRuntimeDisplay(item)"
                :data-testid="getRuntimeDisplay(item).kind === 'Live' ? 'variable-modal-live-value' : 'variable-modal-saved-value'"
                :title="getRuntimeDisplay(item).raw"
                class="mt-1 font-mono text-[10px] text-muted-foreground truncate select-text"
              >
                {{ getRuntimeDisplay(item).kind }}: {{ getRuntimeDisplay(item).text }}
              </div>
            </div>

            <div class="flex items-center shrink-0 ml-1" @dragstart.stop>
              <BaseDropdown align="right">
                <template #trigger>
                  <button data-testid="variable-modal-row-menu-trigger" class="p-1.5 rounded text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer">
                    <MoreVertical class="w-4 h-4" />
                  </button>
                </template>

                <template #default="{ close }">
                  <div class="w-auto whitespace-nowrap flex flex-col py-1 text-xs min-w-[140px]">
                    <template v-if="canReorderRows">
                      <button
                        type="button"
                        data-testid="variable-modal-move-up-btn"
                        :disabled="idx === 0"
                        class="flex items-center px-2 py-1.5 hover:bg-accent hover:text-accent-foreground text-left cursor-pointer disabled:opacity-40 disabled:pointer-events-none"
                        @click="handleMoveItem(idx, -1); close()"
                      >
                        Move Up
                      </button>
                      <button
                        type="button"
                        data-testid="variable-modal-move-down-btn"
                        :disabled="idx === displayItems.length - 1"
                        class="flex items-center px-2 py-1.5 hover:bg-accent hover:text-accent-foreground text-left cursor-pointer disabled:opacity-40 disabled:pointer-events-none"
                        @click="handleMoveItem(idx, 1); close()"
                      >
                        Move Down
                      </button>
                      <div class="h-px bg-border my-1"></div>
                    </template>
                    <button @click="handleDuplicate(item); close()" data-testid="variable-modal-duplicate-btn" class="flex items-center px-2 py-1.5 hover:bg-accent hover:text-accent-foreground text-left cursor-pointer">
                      <Copy class="w-3.5 h-3.5 mr-2 text-muted-foreground" /> Duplicate
                    </button>
                    <button
                      v-if="isRootLevel && currentScope === 'Global'"
                      @click="handleUpdateField(item, 'persist', !item.persist); close()"
                      data-testid="variable-modal-persist-btn"
                      class="flex items-center px-2 py-1.5 hover:bg-accent hover:text-accent-foreground text-left cursor-pointer"
                    >
                      {{ item.persist ? 'Disable Persist' : 'Set to Persist' }}
                    </button>
                    <button
                      v-if="isRootLevel && currentScope === 'Global' && item.persist"
                      type="button"
                      data-testid="variable-modal-reset-saved-btn"
                      :disabled="!hasSavedValue(item)"
                      class="flex items-center px-2 py-1.5 hover:bg-accent hover:text-accent-foreground text-left cursor-pointer disabled:opacity-40 disabled:pointer-events-none"
                      @click="handleResetSavedVar(item); close()"
                    >
                      Reset Saved
                    </button>
                    <div class="h-px bg-border my-1"></div>
                    <button @click="handleRemove(item); close()" data-testid="variable-modal-delete-btn" class="flex items-center px-2 py-1.5 hover:bg-destructive/10 text-destructive text-left cursor-pointer">
                      <Trash2 class="w-3.5 h-3.5 mr-2" /> Delete
                    </button>
                  </div>
                </template>
              </BaseDropdown>
            </div>
          </div>
        </TransitionGroup>
          </div>
        </div>

        <div v-if="displayItems.length === 0" class="py-12 text-center border border-dashed border-border rounded-lg bg-muted/5 mb-4 mt-2 select-none">
          <p class="text-sm text-muted-foreground">
            <span v-if="searchQuery">No items matching "{{ searchQuery }}".</span>
            <span v-else>No {{ isRootLevel ? `${currentScope.toLowerCase()} variables` : currentType }} items defined.</span>
          </p>
        </div>

        <BaseButton
          @click="addNewItem"
          data-testid="variable-modal-add-btn"
          variant="outline"
          class="mt-4 w-full py-5 border-dashed border-2 hover:border-primary/50 hover:bg-primary/5 text-primary"
        >
          <Plus class="w-4 h-4 mr-2" />
          <span>Add New {{ isRootLevel ? 'Variable' : (currentType?.toLowerCase() === 'map' ? 'Key-Value Pair' : 'Element') }}</span>
        </BaseButton>
      </div>
    </div>

    <div v-if="isRawEditorOpen" class="absolute inset-0 z-50 flex flex-col bg-card">
      <div class="flex items-center justify-between px-5 py-3 border-b border-border bg-muted/20">
        <div class="flex items-center gap-2 text-sm font-medium text-foreground">
          <Code class="w-4 h-4 text-primary" />
          Raw JSON Editor ({{ stack[stack.length - 1]?.label }})
        </div>
        <button @click="isRawEditorOpen = false" class="w-7 h-7 flex items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer">
          <X class="w-4 h-4" />
        </button>
      </div>
      <div class="flex-1 p-4 bg-muted/5">
        <textarea
          v-model="rawJsonString"
          data-testid="variable-modal-raw-json-textarea"
          class="text-foreground w-full h-full p-4 font-mono text-sm bg-card border border-border rounded-lg resize-none focus:outline-none focus:ring-1 focus:ring-primary/50 custom-scroll"
          placeholder="Paste your JSON here..."
          spellcheck="false"
        ></textarea>
      </div>
      <div class="flex items-center justify-end px-5 py-4 border-t border-border bg-muted/20 gap-3">
        <BaseButton @click="isRawEditorOpen = false" variant="ghost" class="px-5">Cancel</BaseButton>
        <BaseButton @click="saveRawJson" data-testid="variable-modal-raw-json-apply-btn" class="px-8 bg-primary hover:bg-primary/90 text-primary-foreground">Apply JSON</BaseButton>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch, nextTick, onMounted, onActivated, onDeactivated, onBeforeUnmount } from 'vue';
import {
  X, GripVertical, Trash2, Plus, ChevronRight, Settings2,
  Copy, MoreVertical, Code
} from 'lucide-vue-next';
import { usePopAlert } from '@composables/composables.js';
import {
  liveGlobalVarsByProject,
  persistedStorageVersion,
  alwaysResetVersion,
  isAlwaysResetEnabled,
  setAlwaysResetEnabled,
  getSavedGlobalValue,
  formatRuntimeVarValue,
  resetPersistedVariablesForProject
} from '@composables/usePreview.js';
import { useVariableConfig, useVariableLogic } from '@nodes/nodes.js';
import { useWorkspaceStore } from '@workspaces/workspaces.js';
import { useScriptStore } from '@scripts/useScriptStore.js';
import {
  BaseInput,
  BaseNumber,
  BaseSelect,
  BaseButton,
  BaseDropdown,
  BaseSearchInput
} from '@components/components.js';

const props = defineProps({
  initialScope: { type: String, default: '' }
});

const workspaceStore = useWorkspaceStore();
const scriptStore = useScriptStore();
const { showPop } = usePopAlert();
const { getVarColor, typeOptions, isCollectionType, getDefaultValueForType } = useVariableConfig();

const currentScope = ref(props.initialScope || workspaceStore.variableManagerScope || 'Local');
const searchQuery = ref('');

const activeProjectId = computed(() => workspaceStore.activeProjectId || '');

const hasSavedValue = (item) => {
  void persistedStorageVersion.value;
  if (!item?.persist || !activeProjectId.value) return false;
  return getSavedGlobalValue(activeProjectId.value, item.id, item.type).exists;
};

const hasAnySavedGlobal = computed(() => {
  void persistedStorageVersion.value;
  if (!isRootLevel.value || currentScope.value !== 'Global' || !activeProjectId.value) return false;
  return (variables.value || []).some(
    (v) => v.persist && getSavedGlobalValue(activeProjectId.value, v.id, v.type).exists
  );
});

const getRuntimeDisplay = (item) => {
  if (!isRootLevel.value || currentScope.value !== 'Global' || !activeProjectId.value || !item?.id) return null;
  const projectKey = String(activeProjectId.value);
  const liveMap = liveGlobalVarsByProject.value[projectKey];
  if (liveMap && Object.prototype.hasOwnProperty.call(liveMap, item.id)) {
    const val = liveMap[item.id];
    const text = formatRuntimeVarValue(val);
    return { kind: 'Live', text, raw: text };
  }
  if (item.persist) {
    void persistedStorageVersion.value;
    const saved = getSavedGlobalValue(projectKey, item.id, item.type);
    if (saved.exists) {
      const text = formatRuntimeVarValue(saved.value);
      return { kind: 'Saved', text, raw: text };
    }
  }
  return null;
};

const handleResetSavedVar = (item) => {
  if (!activeProjectId.value || !item?.id) return;
  resetPersistedVariablesForProject(activeProjectId.value, [item.id]);
};

const handleResetAllSaved = () => {
  if (!activeProjectId.value) return;
  resetPersistedVariablesForProject(activeProjectId.value, null);
};

const alwaysResetEnabled = computed(() => {
  void alwaysResetVersion.value;
  if (!activeProjectId.value) return false;
  return isAlwaysResetEnabled(activeProjectId.value);
});

const handleToggleAlwaysReset = (checked) => {
  if (!activeProjectId.value) return;
  setAlwaysResetEnabled(activeProjectId.value, Boolean(checked));
};

const scriptOptions = computed(() =>
  (scriptStore.scripts || []).map(s => ({
    label: s.scriptId || s.id,
    value: s.id
  }))
);

const selectedScriptId = computed(() =>
  scriptStore.activeScript?.id || scriptOptions.value[0]?.value || ''
);

const handleSelectScript = (scriptId) => {
  const target = scriptStore.scripts?.find(s => s.id === scriptId);
  if (!target) return;
  commitCurrentChanges();
  scriptStore.setActiveScript(target);
  searchQuery.value = '';
  isRawEditorOpen.value = false;
  initStack();
};

const ensureActiveScript = () => {
  if (!scriptStore.activeScript && scriptStore.scripts?.length > 0) {
    scriptStore.setActiveScript(scriptStore.scripts[0]);
  }
};

const {
  variables,
  addVariable,
  updateVariable,
  duplicateVariable,
  deleteVariable,
  reorderVariables
} = useVariableLogic(() => currentScope.value);

const stack = ref([{
  label: 'Root',
  type: 'Root',
  targetRef: variables.value
}]);
const dragIndex = ref(null);
const scrollContainerRef = ref(null);

const isRawEditorOpen = ref(false);
const rawJsonString = ref('');

const boolOptions = [
  { label: 'False', value: false },
  { label: 'True', value: true }
];

const isRootLevel = computed(() => stack.value.length === 1);
const currentLevel = computed(() => stack.value[stack.value.length - 1] || {});
const currentType = computed(() => currentLevel.value.type);

const detectTypeFromValue = (val) => {
  if (Array.isArray(val)) return 'list';
  if (val !== null && typeof val === 'object') return 'map';
  if (typeof val === 'number') return 'number';
  if (typeof val === 'boolean') return 'boolean';
  return 'string';
};

const displayItems = computed(() => {
  let items = [];

  if (isRootLevel.value) {
    items = (variables.value || []).map(v => ({
      ...v,
      type: (v.type || 'string').toLowerCase(),
      value: v.defaultValue
    }));
  } else {
    const parentRef = currentLevel.value.targetRef;
    const cType = currentType.value?.toLowerCase();

    if (cType === 'list' && Array.isArray(parentRef)) {
      items = parentRef.map((val, idx) => ({
        keyId: `list_${idx}`,
        index: idx,
        type: detectTypeFromValue(val),
        value: val
      }));
    } else if (cType === 'map' && parentRef && typeof parentRef === 'object') {
      items = Object.entries(parentRef).map(([k, val]) => ({
        keyId: `map_${k}`,
        key: k,
        type: detectTypeFromValue(val),
        value: val
      }));
    }
  }

  const query = searchQuery.value.trim().toLowerCase();
  if (!query) return items;

  return items.filter(item => {
    const nameMatch = item.name ? item.name.toLowerCase().includes(query) : false;
    const keyMatch = item.key ? item.key.toLowerCase().includes(query) : false;
    const valueMatch = (typeof item.value === 'string') ? item.value.toLowerCase().includes(query) : false;
    return nameMatch || keyMatch || valueMatch;
  });
});

const getNestedCount = (val) => {
  if (Array.isArray(val)) return val.length;
  if (val && typeof val === 'object') return Object.keys(val).length;
  return 0;
};

const initStack = () => {
  stack.value = [{
    label: 'Root',
    type: 'Root',
    targetRef: variables.value
  }];
};

const syncScope = (scope) => {
  if (scope && (scope === 'Global' || scope === 'Local')) {
    currentScope.value = scope;
  }
  if (currentScope.value === 'Local') {
    ensureActiveScript();
  }
  searchQuery.value = '';
  isRawEditorOpen.value = false;
  initStack();
};

watch(() => props.initialScope, (newScope) => {
  if (newScope) syncScope(newScope);
});

watch(() => workspaceStore.variableManagerScope, (newScope) => {
  if (newScope) syncScope(newScope);
});

onMounted(() => syncScope(props.initialScope || workspaceStore.variableManagerScope || 'Local'));
onActivated(() => syncScope(props.initialScope || workspaceStore.variableManagerScope || currentScope.value));
onDeactivated(() => commitCurrentChanges());
onBeforeUnmount(() => commitCurrentChanges());

const switchScope = (newScope) => {
  if (currentScope.value === newScope) return;
  commitCurrentChanges();
  currentScope.value = newScope;
  if (newScope === 'Local') {
    ensureActiveScript();
  }
  searchQuery.value = '';
  initStack();
};

const navigateTo = (index) => {
  commitCurrentChanges();
  stack.value = stack.value.slice(0, index + 1);
  searchQuery.value = '';
};

const commitCurrentChanges = () => {
  if (isRootLevel.value) return;
  const firstNestedLevel = stack.value[1];
  if (!firstNestedLevel?.rootVarId) return;

  updateVariable(firstNestedLevel.rootVarId, 'defaultValue', firstNestedLevel.targetRef);
};

const enterNestedLevel = (item, idx) => {
  let val = item.value;
  const isMap = currentType.value?.toLowerCase() === 'map';
  const targetType = (item.type || 'string').toLowerCase();

  if (!val || (targetType === 'list' && !Array.isArray(val)) || (targetType === 'map' && typeof val !== 'object')) {
    val = getDefaultValueForType(targetType);
    handleValueChange(item, val);
  }

  const label = isRootLevel.value
    ? (item.name || 'Unnamed Var')
    : (isMap ? (item.key || 'EmptyKey') : `Idx ${idx}`);

  searchQuery.value = '';
  const rootVarId = isRootLevel.value ? item.id : stack.value[stack.value.length - 1]?.rootVarId;
  stack.value.push({
    label,
    type: targetType,
    targetRef: val,
    rootVarId
  });
};

const addNewItem = async () => {
  if (isRootLevel.value) {
    addVariable();
  } else {
    const parentRef = currentLevel.value.targetRef;
    const cType = currentType.value?.toLowerCase();

    if (cType === 'list' && Array.isArray(parentRef)) {
      parentRef.push('');
      commitCurrentChanges();
    } else if (cType === 'map' && parentRef && typeof parentRef === 'object') {
      let newKey = '';

      if (newKey in parentRef) {
        let count = 1;
        newKey = `key_${count}`;
        while (newKey in parentRef) {
          count++;
          newKey = `key_${count}`;
        }
      }

      parentRef[newKey] = '';
      commitCurrentChanges();
    }
  }

  await nextTick();
  if (scrollContainerRef.value) {
    scrollContainerRef.value.scrollTo({ top: scrollContainerRef.value.scrollHeight, behavior: 'smooth' });
  }
};

const handleUpdateField = (item, key, value) => {
  if (isRootLevel.value) {
    updateVariable(item.id, key, value);
  }
};

const handleMapKeyChange = (oldKey, newKey) => {
  if (oldKey === newKey) return;

  const parentRef = currentLevel.value.targetRef;
  if (!parentRef || typeof parentRef !== 'object' || Array.isArray(parentRef)) return;

  if (newKey !== '' && newKey in parentRef && newKey !== oldKey) {
    showPop({
      title: 'Duplicate Key',
      message: `Key "${newKey}" already exists in this Map.`,
      type: 'warning',
      duration: 2500
    });
    return;
  }

  const val = parentRef[oldKey];
  delete parentRef[oldKey];
  parentRef[newKey] = val;
  commitCurrentChanges();
};

const handleTypeChange = (item, newType) => {
  const cleanType = String(newType).toLowerCase();
  const newVal = getDefaultValueForType(cleanType);

  if (isRootLevel.value) {
    updateVariable(item.id, 'type', cleanType);
  } else {
    handleValueChange(item, newVal);
  }
};

const handleValueChange = (item, val) => {
  if (isRootLevel.value) {
    updateVariable(item.id, 'defaultValue', val);
  } else {
    const parentRef = currentLevel.value.targetRef;
    const cType = currentType.value?.toLowerCase();

    if (cType === 'list' && Array.isArray(parentRef)) {
      const listIdx = typeof item.index === 'number' ? item.index : parentRef.indexOf(item.value);
      if (listIdx !== -1) {
        parentRef[listIdx] = val;
      }
    } else if (cType === 'map' && parentRef && typeof parentRef === 'object') {
      parentRef[item.key] = val;
    }
    commitCurrentChanges();
  }
};

const handleDuplicate = (item) => {
  if (isRootLevel.value) {
    duplicateVariable(item.id);
  } else {
    const parentRef = currentLevel.value.targetRef;
    const cType = currentType.value?.toLowerCase();

    if (cType === 'list' && Array.isArray(parentRef)) {
      const listIdx = typeof item.index === 'number' ? item.index : parentRef.indexOf(item.value);
      if (listIdx !== -1) {
        const copyVal = JSON.parse(JSON.stringify(parentRef[listIdx]));
        parentRef.splice(listIdx + 1, 0, copyVal);
        commitCurrentChanges();
      }
    } else if (cType === 'map' && parentRef && typeof parentRef === 'object') {
      const copyVal = JSON.parse(JSON.stringify(parentRef[item.key]));
      let newKey = `${item.key}_copy`;
      let count = 1;
      while (newKey in parentRef) {
        newKey = `${item.key}_copy_${count++}`;
      }
      parentRef[newKey] = copyVal;
      commitCurrentChanges();
    }
  }
};

const handleRemove = (item) => {
  if (isRootLevel.value) {
    deleteVariable(item.id);
  } else {
    const parentRef = currentLevel.value.targetRef;
    const cType = currentType.value?.toLowerCase();

    if (cType === 'list' && Array.isArray(parentRef)) {
      const listIdx = typeof item.index === 'number' ? item.index : parentRef.indexOf(item.value);
      if (listIdx !== -1) {
        parentRef.splice(listIdx, 1);
        commitCurrentChanges();
      }
    } else if (cType === 'map' && parentRef && typeof parentRef === 'object') {
      delete parentRef[item.key];
      commitCurrentChanges();
    }
  }
};

const onDragStart = (e, idx) => {
  window.getSelection()?.removeAllRanges();
  dragIndex.value = idx;
  e.dataTransfer.effectAllowed = 'move';
};

const onDragEnd = () => {
  dragIndex.value = null;
  window.getSelection()?.removeAllRanges();
};

const canReorderRows = computed(() => isRootLevel.value || currentType.value?.toLowerCase() === 'list');

const handleMoveItem = (displayIdx, delta) => {
  const targetDisplayIdx = displayIdx + delta;
  if (targetDisplayIdx < 0 || targetDisplayIdx >= displayItems.value.length) return;

  const fromItem = displayItems.value[displayIdx];
  const toItem = displayItems.value[targetDisplayIdx];
  if (!fromItem || !toItem) return;

  if (isRootLevel.value) {
    const fromRealIdx = variables.value.findIndex(v => v.id === fromItem.id);
    const toRealIdx = variables.value.findIndex(v => v.id === toItem.id);
    if (fromRealIdx !== -1 && toRealIdx !== -1 && fromRealIdx !== toRealIdx) {
      reorderVariables(fromRealIdx, toRealIdx);
    }
  } else {
    const parentRef = currentLevel.value.targetRef;
    if (Array.isArray(parentRef)) {
      const fromRealIdx = typeof fromItem.index === 'number' ? fromItem.index : parentRef.indexOf(fromItem.value);
      const toRealIdx = typeof toItem.index === 'number' ? toItem.index : parentRef.indexOf(toItem.value);
      if (fromRealIdx !== -1 && toRealIdx !== -1 && fromRealIdx !== toRealIdx) {
        const moved = parentRef.splice(fromRealIdx, 1)[0];
        parentRef.splice(toRealIdx, 0, moved);
        commitCurrentChanges();
      }
    }
  }
};

const onDrop = (e, dropIndex) => {
  if (dragIndex.value === null || dragIndex.value === dropIndex) {
    dragIndex.value = null;
    return;
  }

  const fromItem = displayItems.value[dragIndex.value];
  const toItem = displayItems.value[dropIndex];

  if (!fromItem || !toItem) {
    dragIndex.value = null;
    return;
  }

  if (isRootLevel.value) {
    const fromRealIdx = variables.value.findIndex(v => v.id === fromItem.id);
    const toRealIdx = variables.value.findIndex(v => v.id === toItem.id);
    if (fromRealIdx !== -1 && toRealIdx !== -1 && fromRealIdx !== toRealIdx) {
      reorderVariables(fromRealIdx, toRealIdx);
    }
  } else {
    const parentRef = currentLevel.value.targetRef;
    if (Array.isArray(parentRef)) {
      const fromRealIdx = typeof fromItem.index === 'number' ? fromItem.index : parentRef.indexOf(fromItem.value);
      const toRealIdx = typeof toItem.index === 'number' ? toItem.index : parentRef.indexOf(toItem.value);
      if (fromRealIdx !== -1 && toRealIdx !== -1 && fromRealIdx !== toRealIdx) {
        const item = parentRef.splice(fromRealIdx, 1)[0];
        parentRef.splice(toRealIdx, 0, item);
        commitCurrentChanges();
      }
    }
  }
  dragIndex.value = null;
  window.getSelection()?.removeAllRanges();
};

const openRawEditor = () => {
  rawJsonString.value = JSON.stringify(currentLevel.value.targetRef, null, 2);
  isRawEditorOpen.value = true;
};

const saveRawJson = () => {
  try {
    const parsed = JSON.parse(rawJsonString.value);
    const target = currentLevel.value.targetRef;

    if (Array.isArray(target)) {
      if (!Array.isArray(parsed)) throw new Error('JSON format must be an Array.');
      target.length = 0;
      parsed.forEach(item => target.push(item));
    } else if (typeof target === 'object') {
      if (typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('JSON format must be an Object Map.');
      Object.keys(target).forEach(k => delete target[k]);
      Object.assign(target, parsed);
    }

    commitCurrentChanges();
    isRawEditorOpen.value = false;
    showPop({ title: 'Success', message: 'JSON successfully applied.', type: 'success', duration: 1500 });
  } catch (err) {
    showPop({ title: 'JSON Error', message: err.message, type: 'error' });
  }
};
</script>

<style scoped>
.list-reorder-move { transition: transform 0.4s cubic-bezier(0.25, 1, 0.5, 1); }
.list-reorder-enter-active, .list-reorder-leave-active { transition: all 0.3s ease; }
.list-reorder-enter-from, .list-reorder-leave-to { opacity: 0; transform: translateX(20px); }
.list-reorder-leave-active { position: absolute; width: 100%; }
.custom-scroll { scrollbar-width: thin; scrollbar-color: rgba(156, 163, 175, 0.3) transparent; }
.custom-scroll::-webkit-scrollbar { width: 6px; height: 6px; }
.custom-scroll::-webkit-scrollbar-track { background: transparent; margin-block: 4px; }
.custom-scroll::-webkit-scrollbar-thumb { background-color: rgba(156, 163, 175, 0.3); border-radius: 9999px; border: 1px solid transparent; background-clip: padding-box; }
.custom-scroll::-webkit-scrollbar-thumb:hover { background-color: rgba(156, 163, 175, 0.6); }
</style>
