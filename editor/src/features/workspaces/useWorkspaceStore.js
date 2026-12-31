// Workspace layout, document tabs, dock navigation, and tool selections.

import { defineStore } from 'pinia';
import { markRaw } from 'vue'; 
import { useSceneStore } from '@scenes/scenes.js'; 

const TAB_SPECIFIC_BOTTOM_TABS = {
  animator: ['timeline'],
  diagram: ['nodes']
}

export const useWorkspaceStore = defineStore('workspace', {
  state: () => ({
    engine: null, 
    
    isLoading: false,
    isSaving: false,
    loadingMessage: '',
    error: null,

    activeProjectId: localStorage.getItem('lupis_activeProjectId') || null,
    
    clipboard: {
      type: null, 
      data: null, 
      mode: null,
      cutId: null,
      originalZIndex: null
    },
    config: {
      cdnUrl: import.meta.env.VITE_STORAGE_URL || '',
      backendUrl: (typeof window !== 'undefined' && window.electronAPI?.backendUrl) || import.meta.env.VITE_BACKEND_URL || 'http://localhost:37602',
      isDebug: import.meta.env.VITE_GAME_DEBUG === 'true'
    },
    
    activeTool: 'select', 
    tileSelection: null,
    canvas: { zoom: 1 },

    tilemapContext: { showOthers: true, opacity: 0.3, showGrid: true, marqueeMode: false },

    isResizeModalOpen: false, 
    isPlayMode: false,
    isPaused: false,
    variableManagerScope: 'Local',

    activeTabId: 'scene',
    tabs: [
      { id: 'scene', name: 'Scene Editor', type: 'scene', fixed: true },
    ],

    activeBottomTabId: 'assets', 
    isBottomBarOpen: false,
  }),

  getters: {
    isEngineReady: (state) => state.engine !== null, 

    assetBaseUrl: (state) => {
      if (!state.activeProjectId) return '';
      return `${state.config.cdnUrl}/projects/${state.activeProjectId}/`;
    },

    activeTab: (state) => {
      return state.tabs.find(t => t.id === state.activeTabId) || state.tabs[0];
    },

    currentBottomTab: (state) => state.activeBottomTabId,
    hasClipboardData: (state) => !!state.clipboard.data,
    hasTileSelection: (state) => !!state.tileSelection,
    backendBaseUrl: (state) => state.config.backendUrl,
  },

  actions: {
    setLoading(status, message = '') {
      this.isLoading = status;
      this.loadingMessage = status ? message : '';
    },

    setSaving(status, message = '') {
      this.isSaving = status;
      if (status) {
        this.isLoading = true;
        this.loadingMessage = message;
      } else {
        this.isLoading = false;
        this.loadingMessage = '';
      }
    },

    setError(errMessage) {
      this.error = errMessage;
    },

    clearError() {
      this.error = null;
    },

    setEngine(instance) {
      this.engine = instance ? markRaw(instance) : null;
    },

    // Updates active project ID and persists to localStorage
    setProjectId(id) {
      this.activeProjectId = id;
      if (id) {
        localStorage.setItem('lupis_activeProjectId', id);
      } else {
        localStorage.removeItem('lupis_activeProjectId');
      }
    },
    
    setTool(toolName) {
      if ((toolName === 'brush' || toolName === 'bucket') && !this.tileSelection) {
        return;
      }
      this.activeTool = toolName;
    },
    
    setZoom(value) {
      this.canvas.zoom = Math.max(0.1, Math.min(value, 5));
    },
    
    resetCanvas() {
      this.canvas.zoom = 1;
    },

    setActiveBottomTab(id) {
      this.activeBottomTabId = id;
      this.isBottomBarOpen = true; 
    },

    toggleBottomBar() {
      this.isBottomBarOpen = !this.isBottomBarOpen;
    },

    toggleContextVisibility() {
      this.tilemapContext.showOthers = !this.tilemapContext.showOthers;
    },

    toggleGridVisibility() {
      const current = this.tilemapContext.showGrid ?? true;
      this.tilemapContext.showGrid = !current;
    },

    setGridVisibility(val) {
      this.tilemapContext.showGrid = !!val;
    },

    toggleMarqueeMode() {
      this.tilemapContext.marqueeMode = !this.tilemapContext.marqueeMode;
    },

    setMarqueeMode(val) {
      this.tilemapContext.marqueeMode = !!val;
    },

    setContextOpacity(val) {
      this.tilemapContext.opacity = Math.max(0, Math.min(val, 1));
    },

    openResizeModal() {
      this.isResizeModalOpen = true;
    },

    closeResizeModal() {
      this.isResizeModalOpen = false;
    },

    openProjectSettingsTab() {
      this.openTab({
        id: 'project_settings',
        name: 'Project Settings',
        type: 'settings'
      });
    },

    openVariableManagerTab(scope = 'Local') {
      this.variableManagerScope = scope;
      this.openTab({
        id: 'variable_manager',
        name: 'Variables',
        type: 'variables'
      });
    },

    // Switches active tab and resets tab-specific bottom panels
    setActiveTab(id) {
      const currentTab = this.tabs.find(t => t.id === this.activeTabId);
      const nextTab = this.tabs.find(t => t.id === id);

      if (!nextTab) return;

      if (nextTab.type === 'animator') {
        const sceneStore = useSceneStore();
        const entity = sceneStore.activeScene?.entities?.find(e => e.id === nextTab.id);
        if (!entity || entity.prefabId || !entity.components?.SpriteAnimator) {
          this.closeTab(nextTab.id);
          return;
        }
      }

      if (currentTab && currentTab.type !== nextTab.type) {
        const specificTabs = TAB_SPECIFIC_BOTTOM_TABS[currentTab.type] || [];

        if (specificTabs.includes(this.activeBottomTabId)) {
          this.isBottomBarOpen = false;
          this.activeBottomTabId = 'assets';
        }
        if (nextTab.type === 'diagram' && !['nodes', 'console'].includes(this.activeBottomTabId)) {
          this.isBottomBarOpen = false;
          this.activeBottomTabId = 'nodes';
        }
      }

      this.activeTabId = id;
    },
  
    closeTab(id) {
      const index = this.tabs.findIndex(t => t.id === id);
      if (index !== -1 && !this.tabs[index].fixed) {
        if (this.activeTabId === id) {
          const nextTab = this.tabs[index - 1] || this.tabs[index + 1] || this.tabs[0];
          this.setActiveTab(nextTab.id);
        }
        this.tabs.splice(index, 1);
      }
    },
  
    openTab(tabData) {
      const existing = this.tabs.find(t => t.id === tabData.id);
      if (existing) {
        this.setActiveTab(existing.id);
      } else {
        this.tabs.push({
          id: tabData.id,
          name: tabData.name,
          type: tabData.type,
          fixed: false
        });
        this.setActiveTab(tabData.id);
      }
    },

    // Updates tile selection rect and switches tool to brush
    setTileSelection(rect) {
      this.tileSelection = rect;
      if (rect) this.activeTool = 'brush';
    },
    
    clearTileSelection() {
      this.tileSelection = null;
      if (this.activeTool === 'brush' || this.activeTool === 'bucket') {
        this.activeTool = 'select';
      }
    },

    setClipboard(type, data, mode = 'copy') {
      this.clipboard = {
        type,
        data: JSON.parse(JSON.stringify(data)), 
        mode
      };
    },

    clearClipboard() {
      this.clipboard = { type: null, data: null, mode: null };
    }
  }
});
