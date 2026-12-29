<template>
  <div class="flex flex-col w-full outline-none select-none" data-testid="graph-settings-panel">
    <PropertySection
      title="Quick Actions"
      test-id="graph-quick-actions-section"
      :default-open="true"
      :show-menu="false"
    >
      <div class="flex flex-col gap-2 py-0.5">
        <BaseCheckbox v-model="graphPrefs.hideWires" label="Hide All Wires" text-size="text-xs" data-testid="graph-pref-hide-wires" />
        <BaseCheckbox v-model="graphPrefs.hideWireBadges" label="Hide Wire Badges" text-size="text-xs" data-testid="graph-pref-hide-wire-badges" />
        <BaseCheckbox v-model="graphPrefs.hideGroups" label="Hide Groups" text-size="text-xs" data-testid="graph-pref-hide-groups" />
        <BaseCheckbox v-model="graphPrefs.hideGrid" label="Hide Grid" text-size="text-xs" data-testid="graph-pref-hide-grid" />
        <BaseCheckbox v-model="graphPrefs.hideValidationBadges" label="Hide Validation Badges" text-size="text-xs" data-testid="graph-pref-hide-validation-badges" />
        <BaseCheckbox v-model="graphPrefs.muteSelectionDimming" label="Disable Dimming" text-size="text-xs" data-testid="graph-pref-mute-dimming" />
        <BaseCheckbox v-model="graphPrefs.snapToGrid" label="Snap to Grid" text-size="text-xs" data-testid="graph-pref-snap-to-grid" />
        <BaseCheckbox v-model="graphPrefs.preventOverlap" label="Prevent Node Overlap" text-size="text-xs" data-testid="graph-pref-prevent-overlap" />
      </div>
    </PropertySection>

    <PropertySection
      title="Groups"
      test-id="graph-groups-actions-section"
      :default-open="true"
      :show-menu="false"
    >
      <div class="flex flex-col gap-1.5 py-0.5">
        <div class="grid grid-cols-2 gap-1.5">
          <BaseButton
            height-class="h-7"
            :disabled="!hasCollapsedGroups"
            @click="handleSetAllGroupsCollapsed(false)"
            data-testid="graph-action-expand-all-groups"
          >
            Expand All
          </BaseButton>
          <BaseButton
            height-class="h-7"
            :disabled="!hasExpandedGroups"
            @click="handleSetAllGroupsCollapsed(true)"
            data-testid="graph-action-collapse-all-groups"
          >
            Collapse All
          </BaseButton>
        </div>
        <BaseButton
          height-class="h-7"
          variant="ghost"
          class="w-full"
          :disabled="groupCount === 0"
          @click="handleUngroupAll"
          data-testid="graph-action-ungroup-all"
        >
          Ungroup All
        </BaseButton>
      </div>
    </PropertySection>

    <PropertySection
      title="Canvas & Cleanup"
      test-id="graph-canvas-actions-section"
      :default-open="true"
      :show-menu="false"
    >
      <div class="flex flex-col gap-1.5 py-0.5">
        <BaseButton
          height-class="h-7"
          class="w-full"
          @click="scriptStore.resetCamera()"
          data-testid="graph-action-reset-camera"
        >
          Reset Camera
        </BaseButton>
        <BaseButton
          height-class="h-7"
          variant="ghost"
          class="w-full"
          :disabled="nodeCount === 0"
          @click="handleSnapAllToGrid"
          data-testid="graph-action-snap-all"
        >
          Snap All to Grid
        </BaseButton>
        <BaseButton
          height-class="h-7"
          variant="ghost"
          class="w-full"
          :disabled="orphanNodeIds.length === 0"
          @click="handleSelectOrphans"
          data-testid="graph-action-select-orphans"
        >
          Select Orphan Nodes ({{ orphanNodeIds.length }})
        </BaseButton>
        <BaseButton
          height-class="h-7"
          variant="ghost"
          class="w-full"
          :disabled="invalidNodeIds.length === 0"
          @click="handleSelectInvalid"
          data-testid="graph-action-select-invalid"
        >
          Select Invalid Nodes ({{ invalidNodeIds.length }})
        </BaseButton>
      </div>
    </PropertySection>

    <PropertySection
      title="Graph Info"
      test-id="graph-info-section"
      :default-open="true"
      :show-menu="false"
    >
      <div class="flex flex-col gap-1 py-0.5 text-xs">
        <PropertyRow label="Script ID">
          <span class="font-mono text-[11px] text-foreground truncate block text-right" data-testid="graph-info-script-id">
            {{ activeScript?.scriptId || '-' }}
          </span>
        </PropertyRow>
        <PropertyRow label="Type">
          <span class="font-mono text-[11px] text-muted-foreground block text-right" data-testid="graph-info-type">
            {{ activeScript?.type || '-' }}
          </span>
        </PropertyRow>
        <PropertyRow label="Nodes">
          <span class="font-mono text-[11px] tabular-nums block text-right" data-testid="graph-info-nodes">
            {{ nodeCount }}
          </span>
        </PropertyRow>
        <PropertyRow label="Edges">
          <span class="font-mono text-[11px] tabular-nums block text-right" data-testid="graph-info-edges">
            {{ edgeCount }}
          </span>
        </PropertyRow>
        <PropertyRow label="Groups">
          <span class="font-mono text-[11px] tabular-nums block text-right" data-testid="graph-info-groups">
            {{ groupCount }}
          </span>
        </PropertyRow>
        <PropertyRow label="Issues">
          <span class="font-mono text-[11px] tabular-nums block text-right" data-testid="graph-info-issues">
            {{ issueCount }}
          </span>
        </PropertyRow>
      </div>
    </PropertySection>
  </div>
</template>

<script setup>
import { computed } from 'vue';
import { useScriptStore } from '@scripts/scripts.js';
import { useProjectStore } from '@projects/projects.js';
import { useSceneStore } from '@scenes/scenes.js';
import { useScriptHistory } from '@historys/historys.js';
import { useConfirm } from '@composables/composables.js';
import { validateScriptGraph } from '@core/Script/ScriptValidator.js';
import { useGraphPreferences } from '@nodes/graph/composables/useGraphPreferences.js';
import { computeSnapAllMoves, getOrphanNodeIds } from '@nodes/graph/composables/useGraphEditor.js';
import {
  PropertySection,
  PropertyRow,
  BaseCheckbox,
  BaseButton
} from '@components/components.js';

const scriptStore = useScriptStore();
const projectStore = useProjectStore();
const sceneStore = useSceneStore();
const scriptHistory = useScriptHistory();
const { confirm } = useConfirm();
const { graphPrefs } = useGraphPreferences();

const activeScript = computed(() => scriptStore.activeScript);
const nodes = computed(() => activeScript.value?.nodes || []);
const edges = computed(() => activeScript.value?.edges || []);
const groups = computed(() => activeScript.value?.groups || []);

const nodeCount = computed(() => nodes.value.length);
const edgeCount = computed(() => edges.value.length);
const groupCount = computed(() => groups.value.length);

const hasCollapsedGroups = computed(() => groups.value.some(g => Boolean(g.collapsed)));
const hasExpandedGroups = computed(() => groups.value.some(g => !g.collapsed));

const orphanNodeIds = computed(() => getOrphanNodeIds(nodes.value, edges.value));

const validationReport = computed(() => {
  if (!activeScript.value) return null;
  return validateScriptGraph(activeScript.value, {
    variables: projectStore.activeProject?.globalVariables || [],
    sceneEntities: sceneStore.activeScene?.entities
  });
});

const invalidNodeIds = computed(() => {
  const byNodeId = validationReport.value?.byNodeId;
  return byNodeId ? Array.from(byNodeId.keys()) : [];
});

const issueCount = computed(() => {
  const report = validationReport.value;
  if (!report) return 0;
  return (report.errors?.length || 0) + (report.warnings?.length || 0);
});

function handleSetAllGroupsCollapsed(collapsed) {
  const result = scriptStore.setAllGroupsCollapsedInActive(collapsed);
  if (result && scriptHistory?.recordBulkUpdateGroups) {
    scriptHistory.recordBulkUpdateGroups(
      result.previousGroups,
      result.nextGroups,
      collapsed ? 'Collapse all groups' : 'Expand all groups'
    );
  }
}

async function handleUngroupAll() {
  if (groupCount.value === 0) return;
  const ok = await confirm({
    title: 'Ungroup All',
    message: `Remove all ${groupCount.value} group frame(s) and keep their nodes?`,
    confirmText: 'Ungroup'
  });
  if (!ok) return;

  const result = scriptStore.clearAllGroupsInActive();
  if (result && scriptHistory?.recordBulkUpdateGroups) {
    scriptHistory.recordBulkUpdateGroups(result.previousGroups, result.nextGroups, 'Ungroup all');
  }
}

function handleSnapAllToGrid() {
  const moves = computeSnapAllMoves(nodes.value);
  if (moves.length === 0) return;

  for (let i = 0; i < moves.length; i++) {
    const m = moves[i];
    scriptStore.updateNodeInActive(m.id, { position: { ...m.newPos } }, { deferSave: true });
  }
  if (typeof scriptStore.scheduleSaveActiveScript === 'function') {
    scriptStore.scheduleSaveActiveScript(250);
  } else {
    scriptStore.saveActiveScript();
  }
  if (scriptHistory?.recordMoveNodes) {
    scriptHistory.recordMoveNodes(moves);
  }
}

function handleSelectOrphans() {
  if (orphanNodeIds.value.length === 0) return;
  scriptStore.setSelectedNodes([...orphanNodeIds.value]);
}

function handleSelectInvalid() {
  if (invalidNodeIds.value.length === 0) return;
  scriptStore.setSelectedNodes([...invalidNodeIds.value]);
}
</script>
