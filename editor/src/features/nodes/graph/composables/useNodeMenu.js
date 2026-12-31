import { ref } from 'vue'
import { Copy, Scissors, ClipboardPaste, Trash2, Code, RotateCcw, RefreshCw, Cpu, Save } from 'lucide-vue-next'
import { GenerateUUID } from '@utils/utils.js'
import { useScriptStore } from '@scripts/scripts.js'
import { useWorkspaceStore } from '@workspaces/workspaces.js'
import { useScriptHistory } from '@historys/historys.js'
import { useProjectStore } from '@projects/projects.js'
import { usePopAlert, usePrompt, useConfirm } from '@composables/composables.js'
import { resetNodeToDefault, overrideNodeFromBlueprint } from '@nodes/library/composables/useNodeOverride.js'
import { createCustomNodeInstance } from '@nodes/library/composables/useNodeBlueprint.js'
import { isUserCustomNode, saveCustomBlueprintToLibrary } from '../../inspector/layouts/custom/index.js'
import { findGroupForNode } from '@nodes/graph/composables/useGroupFrames.js'
import { GRAPH_GRID_SIZE } from '../../nodeConstants.js'

// Manages context menus for canvas nodes and background actions
export function useNodeMenu(actions = {}) {
  const { copySelectedNodes, cutSelectedNodes, pasteNodes } = actions
  const store = useScriptStore()
  const workspaceStore = useWorkspaceStore()
  const scriptHistory = useScriptHistory()
  const projectStore = useProjectStore()
  const popAlertComposable = typeof usePopAlert === 'function' ? usePopAlert() : null
  const showPop = popAlertComposable?.showPop || (() => {})
  const promptComposable = typeof usePrompt === 'function' ? usePrompt() : null
  const prompt = promptComposable?.prompt || (async () => null)
  const confirmComposable = typeof useConfirm === 'function' ? useConfirm() : null
  const confirm = confirmComposable?.confirm || (async () => true)
  const contextMenu = ref({ visible: false, x: 0, y: 0, items: [], nodeId: null })

  const handlers = {
    // Clones selected or target nodes with position offset
    duplicateNode: (nodeId) => {
      const targetIds = store.selectedNodeIds.length > 0 ? [...store.selectedNodeIds] : [nodeId]
      const newIds = []

      targetIds.forEach(id => {
        const originalNode = store.activeScript.nodes.find(n => n.id === id)
        if (!originalNode) return

        const newNode = JSON.parse(JSON.stringify(originalNode))
        newNode.id = GenerateUUID()
        newNode.position.x += GRAPH_GRID_SIZE
        newNode.position.y += GRAPH_GRID_SIZE
        
        store.addNodeToActive(newNode)
        scriptHistory.recordAddNode(newNode)
        newIds.push(newNode.id)
      })

      if (newIds.length > 0) {
        store.setSelectedNodes(newIds)
      }
    },
    
    // Removes selected nodes and connected edges, recording undo history
    deleteSelectedNodes: (nodeId) => {
      const targetIds = store.selectedNodeIds.length > 0 ? [...store.selectedNodeIds] : [nodeId]

      if (targetIds.length === 0) return

      const nodesToDelete = store.activeScript.nodes.filter(n => targetIds.includes(n.id))
      
      const connectedEdges = store.activeScript.edges.filter(e => 
        targetIds.includes(e.source) || targetIds.includes(e.target)
      )

      scriptHistory.recordRemoveNodes(nodesToDelete, connectedEdges)

      targetIds.forEach(id => {
        store.removeNodeFromActive(id)
      })

      store.setSelectedNodes([])
      store.setSelectedNode(null)
      store.saveActiveScript()
    },

    // Resets selected nodes to their blueprint default state
    resetNode: (nodeId) => {
      const targetIds = store.selectedNodeIds.length > 0 ? [...store.selectedNodeIds] : [nodeId]
      if (!store.activeScript) return

      const oldNodes = JSON.parse(JSON.stringify(store.activeScript.nodes))
      const oldEdges = JSON.parse(JSON.stringify(store.activeScript.edges))

      targetIds.forEach(id => {
        const targetNode = store.activeScript.nodes.find(n => n.id === id)
        if (!targetNode) return
        resetNodeToDefault(targetNode, store.activeScript)
      })

      const newNodes = JSON.parse(JSON.stringify(store.activeScript.nodes))
      const newEdges = JSON.parse(JSON.stringify(store.activeScript.edges))

      if (scriptHistory?.recordOverrideNodes) {
        scriptHistory.recordOverrideNodes(oldNodes, oldEdges, newNodes, newEdges, 'Reset Node')
      }
      store.saveActiveScript()
    },

    // Syncs selected nodes with updated blueprint definitions
    applyUpdateToNode: (nodeId) => {
      const targetIds = store.selectedNodeIds.length > 0 ? [...store.selectedNodeIds] : [nodeId]
      if (!store.activeScript) return

      const oldNodes = JSON.parse(JSON.stringify(store.activeScript.nodes))
      const oldEdges = JSON.parse(JSON.stringify(store.activeScript.edges))

      targetIds.forEach(id => {
        const targetNode = store.activeScript.nodes.find(n => n.id === id)
        if (!targetNode) return
        overrideNodeFromBlueprint(targetNode, store.activeScript)
      })

      const newNodes = JSON.parse(JSON.stringify(store.activeScript.nodes))
      const newEdges = JSON.parse(JSON.stringify(store.activeScript.edges))

      if (scriptHistory?.recordOverrideNodes) {
        scriptHistory.recordOverrideNodes(oldNodes, oldEdges, newNodes, newEdges, 'Apply update to Node')
      }
      store.saveActiveScript()
    },

    openCodeEditor: (node) => {
      if (!node || !node.id) return
      const nodeTitle = node.settings?.headerTitle || 'Node'

      workspaceStore.openTab({
        id: `code_${node.id}`,
        name: `${nodeTitle}`,
        type: 'code_editor'
      })
    },

    groupSelectedNodes: async () => {
      if (!store.activeScript) return
      const targetIds = [...store.selectedNodeIds]
      if (targetIds.length < 2) return

      const rawTitle = await prompt({
        title: 'Group Selection',
        message: 'Group name',
        defaultValue: 'Group'
      })
      if (rawTitle === null) return

      const targetSet = new Set(targetIds)
      const prevAffected = Array.isArray(store.activeScript.groups)
        ? JSON.parse(JSON.stringify(
            store.activeScript.groups.filter(g => g.nodeIds.some(id => targetSet.has(id)))
          ))
        : []

      const created = store.createGroupInActive(targetIds, rawTitle.trim() || 'Group')
      if (created && scriptHistory?.recordAddGroup) {
        scriptHistory.recordAddGroup(created, prevAffected)
      }
    },

    renameGroup: async (group) => {
      if (!group) return
      const rawTitle = await prompt({
        title: 'Rename Group',
        message: 'Group name',
        defaultValue: group.title || 'Group'
      })
      if (rawTitle === null) return
      const nextTitle = rawTitle.trim()
      const prevTitle = group.title || 'Group'
      if (!nextTitle || nextTitle === prevTitle) return

      store.updateGroupInActive(group.id, { title: nextTitle })
      if (scriptHistory?.recordUpdateGroup) {
        scriptHistory.recordUpdateGroup(group.id, { title: prevTitle }, { title: nextTitle })
      }
    },

    ungroupKeepNodes: (group) => {
      if (!group) return
      const snapshot = JSON.parse(JSON.stringify(group))
      const removed = store.deleteGroupInActive(group.id)
      if (removed && scriptHistory?.recordRemoveGroup) {
        scriptHistory.recordRemoveGroup(snapshot)
      }
    },

    deleteGroupAndNodes: async (group) => {
      if (!group || !store.activeScript) return
      const ok = await confirm({
        title: 'Delete Group & Nodes',
        message: `Delete "${group.title || 'Group'}" and its nodes?`,
        confirmText: 'Delete'
      })
      if (!ok) return

      const memberSet = new Set(Array.isArray(group.nodeIds) ? group.nodeIds : [])
      const nodesToDelete = store.activeScript.nodes.filter(n => memberSet.has(n.id))
      if (nodesToDelete.length === 0) {
        handlers.ungroupKeepNodes(group)
        return
      }
      const connectedEdges = store.activeScript.edges.filter(e =>
        memberSet.has(e.source) || memberSet.has(e.target)
      )

      scriptHistory.recordRemoveNodes(nodesToDelete, connectedEdges)
      store.removeNodeFromActive(nodesToDelete.map(n => n.id))
      store.setSelectedNodes([])
      store.setSelectedNode(null)
    },

    removeNodeFromGroup: (nodeId) => {
      if (!store.activeScript || !Array.isArray(store.activeScript.groups)) return
      const targetIds = store.selectedNodeIds.includes(nodeId)
        ? [...store.selectedNodeIds]
        : [nodeId]
      const targetSet = new Set(targetIds)

      const affectedBefore = store.activeScript.groups
        .filter(g => g.nodeIds.some(id => targetSet.has(id)))
        .map(g => JSON.parse(JSON.stringify(g)))

      if (affectedBefore.length === 0) return

      const changed = store.ungroupNodeIdsInActive(targetIds)
      if (!changed) return

      affectedBefore.forEach(before => {
        const after = store.activeScript.groups.find(g => g.id === before.id)
        if (!after) {
          if (scriptHistory?.recordRemoveGroup) {
            scriptHistory.recordRemoveGroup(before)
          }
        } else if (scriptHistory?.recordUpdateGroup) {
          scriptHistory.recordUpdateGroup(
            before.id,
            { nodeIds: before.nodeIds },
            { nodeIds: [...after.nodeIds] }
          )
        }
      })
    }
  }

  const openMenu = (event, node) => {
    if (!store.selectedNodeIds.includes(node.id)) {
      store.setSelectedNode(node.id)
    }

    const count = store.selectedNodeIds.length
    const deleteLabel = count > 1 ? `Delete Selected (${count})` : 'Delete Node'
    const duplicateLabel = count > 1 ? `Duplicate Selected (${count})` : 'Duplicate Node'
    const resetLabel = count > 1 ? `Reset Selected (${count})` : 'Reset Node'
    const updateLabel = count > 1 ? `Apply update to Selected (${count})` : 'Apply update to Node'

    const items = [
      { 
        label: 'Edit Code', 
        icon: Code, 
        action: () => handlers.openCodeEditor(node) 
      }
    ]

    if (isUserCustomNode(node)) {
      items.push({
        label: 'Save as Blueprint',
        icon: Save,
        action: async () => {
          await saveCustomBlueprintToLibrary(node, projectStore, { prompt, showPop })
        }
      })
    }

    items.push(
      { separator: true },
      {
        label: updateLabel,
        icon: RefreshCw,
        action: () => handlers.applyUpdateToNode(node.id)
      },
      {
        label: resetLabel,
        icon: RotateCcw,
        action: () => handlers.resetNode(node.id)
      },
      { separator: true },
      ...(typeof copySelectedNodes === 'function' ? [{
        label: count > 1 ? `Copy Selected (${count})` : 'Copy Node',
        icon: Copy,
        shortcut: 'Ctrl+C',
        action: () => copySelectedNodes()
      }] : []),
      ...(typeof cutSelectedNodes === 'function' ? [{
        label: count > 1 ? `Cut Selected (${count})` : 'Cut Node',
        icon: Scissors,
        shortcut: 'Ctrl+X',
        action: () => cutSelectedNodes()
      }] : []),
      { 
        label: duplicateLabel, 
        icon: Copy, 
        shortcut: 'Ctrl+D', 
        action: () => handlers.duplicateNode(node.id) 
      }
    )

    const inGroup = Boolean(findGroupForNode(store.activeScript?.groups, node.id))
    if (count >= 2 || inGroup) {
      items.push({ separator: true })
      if (count >= 2) {
        items.push({
          label: 'Group Selection',
          action: () => handlers.groupSelectedNodes()
        })
      }
      if (inGroup) {
        items.push({
          label: 'Remove from Group',
          action: () => handlers.removeNodeFromGroup(node.id)
        })
      }
    }

    items.push(
      { separator: true },
      { 
        label: deleteLabel, 
        icon: Trash2, 
        shortcut: 'Del / Backspace', 
        action: () => handlers.deleteSelectedNodes(node.id) 
      }
    )

    contextMenu.value = {
      visible: true,
      x: event.clientX,
      y: event.clientY,
      items,
      nodeId: node.id
    }
  }

  // Opens canvas background menu for adding nodes at coordinates
  const openBackgroundMenu = (event, graphPos) => {
    const items = [
      { 
        label: 'Add Custom Node', 
        icon: Cpu, 
        action: () => {
          const newNode = createCustomNodeInstance(graphPos)
          store.addNodeToActive(newNode)
          scriptHistory.recordAddNode(newNode)
          store.setSelectedNode(newNode.id)
          showPop({
            title: 'Custom Node Added',
            message: 'A new custom node template has been added to the graph canvas.',
            type: 'success'
          })
        } 
      }
    ]

    if (typeof pasteNodes === 'function') {
      items.push(
        { separator: true },
        {
          label: 'Paste',
          icon: ClipboardPaste,
          shortcut: 'Ctrl+V',
          disabled: workspaceStore.clipboard?.type !== 'graph_nodes',
          action: () => pasteNodes()
        }
      )
    }

    contextMenu.value = {
      visible: true,
      x: event.clientX,
      y: event.clientY,
      items,
      nodeId: null
    }
  }

  const openGroupMenu = (event, group) => {
    if (!group) return
    const items = [
      {
        label: 'Rename Group',
        action: () => handlers.renameGroup(group)
      },
      {
        label: 'Ungroup (Keep Nodes)',
        action: () => handlers.ungroupKeepNodes(group)
      },
      { separator: true },
      {
        label: 'Delete Group & Nodes',
        icon: Trash2,
        action: () => handlers.deleteGroupAndNodes(group)
      }
    ]

    if (typeof pasteNodes === 'function') {
      items.push(
        { separator: true },
        {
          label: 'Paste',
          icon: ClipboardPaste,
          shortcut: 'Ctrl+V',
          disabled: workspaceStore.clipboard?.type !== 'graph_nodes',
          action: () => pasteNodes()
        }
      )
    }

    contextMenu.value = {
      visible: true,
      x: event.clientX,
      y: event.clientY,
      items,
      nodeId: null
    }
  }

  const closeMenu = () => {
    contextMenu.value.visible = false
  }

  return {
    contextMenu,
    openMenu,
    openGroupMenu,
    openBackgroundMenu,
    closeMenu,
    copySelectedNodes,
    cutSelectedNodes,
    pasteNodes
  }
}
