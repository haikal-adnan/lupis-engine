import { describe, it, expect, beforeEach, vi } from 'vitest';
import { mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { useMobileEditor } from '@/composables/useMobileEditor.js';
import BottomOverlay from '@/layouts/parts/BottomOverlay.vue';
import EditorLayout from '@/layouts/EditorLayout.vue';
import TopBar from '@/layouts/parts/TopBar.vue';
import { useWorkspaceStore } from '@workspaces/workspaces.js';
import { useSceneStore } from '@scenes/scenes.js';
import { useScriptStore } from '@scripts/scripts.js';
import TransformTool from '@core/Editor/TransformTool.js';
import { TransformRenderer } from '@core/Editor/Transform/TransformRenderer.js';

function mockMatchMedia({ narrow = false, phone = false }) {
  window.matchMedia = vi.fn((query) => {
    const isPhoneQuery = query.includes('pointer: coarse');
    const matches = isPhoneQuery ? phone : narrow;
    return {
      matches,
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn()
    };
  });
}

describe('Mobile Editor Phase E2 — Prefs, Floating Toolbar & Responsive Layout', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    localStorage.clear();
    mockMatchMedia({ narrow: false, phone: false });
    const mobile = useMobileEditor();
    mobile.resetPrefs();
  });

  it('derives floating toolbar and mobile layout from authoringMobileMode (disable / partial / full)', () => {
    mockMatchMedia({ narrow: false, phone: false });
    const mobile = useMobileEditor();
    mobile.syncMediaQueries();

    mobile.mobilePrefs.authoringMobileMode = 'disable';
    expect(mobile.showFloatingToolbar.value).toBe(false);
    expect(mobile.isMobileLayout.value).toBe(false);

    mobile.mobilePrefs.authoringMobileMode = 'partial';
    expect(mobile.showFloatingToolbar.value).toBe(true);
    expect(mobile.isMobileLayout.value).toBe(false);

    mobile.mobilePrefs.authoringMobileMode = 'full';
    expect(mobile.showFloatingToolbar.value).toBe(true);
    expect(mobile.isMobileLayout.value).toBe(true);
  });

  it('replaces autoContextMenu button with move and resize buttons in BottomOverlay', async () => {
    const mobile = useMobileEditor();
    mobile.mobilePrefs.authoringMobileMode = 'partial';

    const workspaceStore = useWorkspaceStore();
    workspaceStore.tabs = [
      { id: 'scene_1', type: 'scene', title: 'Main' },
      { id: 'script_1', type: 'diagram', title: 'Graph' }
    ];
    workspaceStore.activeTabId = 'scene_1';

    const wrapper = mount(BottomOverlay);
    expect(wrapper.find('[data-testid="mobile-tool-auto-context"]').exists()).toBe(false);
    expect(wrapper.find('[data-testid="mobile-tool-move"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="mobile-tool-resize"]').exists()).toBe(true);

    await wrapper.find('[data-testid="mobile-tool-move"]').trigger('click');
    expect(mobile.activeMobileTool.value).toBe('move');

    await wrapper.find('[data-testid="mobile-tool-resize"]').trigger('click');
    expect(mobile.activeMobileTool.value).toBe('resize');

    workspaceStore.activeTabId = 'script_1';
    await wrapper.vm.$nextTick();
    expect(wrapper.find('[data-testid="mobile-tool-move"]').exists()).toBe(false);
    expect(wrapper.find('[data-testid="mobile-tool-resize"]').exists()).toBe(false);
  });

  it('renders contextual mobile tools inside BottomOverlay for scene vs diagram tabs', async () => {
    const mobile = useMobileEditor();
    mobile.mobilePrefs.authoringMobileMode = 'partial';

    const workspaceStore = useWorkspaceStore();
    const sceneStore = useSceneStore();
    const scriptStore = useScriptStore();

    workspaceStore.tabs = [
      { id: 'scene_1', type: 'scene', title: 'Main' },
      { id: 'script_1', type: 'diagram', title: 'Graph' }
    ];
    workspaceStore.activeTabId = 'scene_1';
    sceneStore.selectedEntityIds = [];
    scriptStore.selectedNodeIds = [];

    const wrapper = mount(BottomOverlay);
    expect(wrapper.find('[data-testid="viewport-overlay-container"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="mobile-floating-toolbar"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="mobile-tool-select"]').exists()).toBe(false);
    expect(wrapper.find('[data-testid="mobile-tool-fit"]').exists()).toBe(false);
    expect(wrapper.find('[data-testid="mobile-tool-pan"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="mobile-tool-move"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="mobile-tool-resize"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="mobile-tool-add"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="mobile-tool-delete"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="mobile-tool-auto-context"]').exists()).toBe(false);
    expect(wrapper.find('[data-testid="mobile-tool-connect"]').exists()).toBe(false);
    expect(wrapper.find('[data-testid="mobile-tool-undo"]').exists()).toBe(false);
    expect(wrapper.find('[data-testid="mobile-tool-redo"]').exists()).toBe(false);
    expect(wrapper.find('[data-testid="viewport-overlay-play-button"]').exists()).toBe(true);

    const toolEventSpy = vi.fn();
    window.addEventListener('lupis:mobile-tool', toolEventSpy);
    await wrapper.find('[data-testid="mobile-tool-pan"]').trigger('click');
    expect(mobile.activeMobileTool.value).toBe('pan');
    expect(toolEventSpy).toHaveBeenCalledTimes(1);
    window.removeEventListener('lupis:mobile-tool', toolEventSpy);

    // Switch to Blueprint diagram tab
    workspaceStore.activeTabId = 'script_1';
    await wrapper.vm.$nextTick();
    expect(wrapper.find('[data-testid="mobile-tool-connect"]').exists()).toBe(true);

    // Hidden when Authoring Mobile is Disable
    mobile.mobilePrefs.authoringMobileMode = 'disable';
    await wrapper.vm.$nextTick();
    expect(wrapper.find('[data-testid="mobile-floating-toolbar"]').exists()).toBe(false);
    expect(wrapper.find('[data-testid="viewport-overlay-play-button"]').exists()).toBe(true);
  });

  it('renders mobile drawer toggles and backdrop on narrow screens in EditorLayout', async () => {
    mockMatchMedia({ narrow: true, phone: true });
    const mobile = useMobileEditor();
    mobile.syncMediaQueries();

    const wrapper = mount(EditorLayout, {
      props: {
        isLeftCollapsed: true,
        isRightCollapsed: true,
        hideLeft: false,
        hideRight: false,
        hideBottom: false
      }
    });

    expect(wrapper.find('[data-testid="mobile-open-left-drawer"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="mobile-open-right-drawer"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="mobile-drawer-backdrop"]').exists()).toBe(false);

    await wrapper.find('[data-testid="mobile-open-left-drawer"]').trigger('click');
    expect(wrapper.emitted('update:isLeftCollapsed')?.[0]).toEqual([false]);

    await wrapper.setProps({ isLeftCollapsed: false });
    expect(wrapper.find('[data-testid="mobile-drawer-backdrop"]').exists()).toBe(true);

    await wrapper.find('[data-testid="mobile-drawer-backdrop"]').trigger('click');
    expect(wrapper.emitted('update:isLeftCollapsed')?.[1]).toEqual([true]);
  });

  it('keeps desktop layout clean without mobile drawer buttons on wide screens', () => {
    mockMatchMedia({ narrow: false, phone: false });
    const mobile = useMobileEditor();
    mobile.syncMediaQueries();

    const wrapper = mount(EditorLayout, {
      props: {
        isLeftCollapsed: true,
        isRightCollapsed: true,
        hideLeft: false,
        hideRight: false,
        hideBottom: false
      }
    });

    expect(wrapper.find('[data-testid="mobile-open-left-drawer"]').exists()).toBe(false);
    expect(wrapper.find('[data-testid="mobile-open-right-drawer"]').exists()).toBe(false);
    expect(wrapper.find('[data-testid="mobile-drawer-backdrop"]').exists()).toBe(false);
  });

  it('locks browser pinch-zoom only when authoringMobileMode is full', async () => {
    let meta = document.querySelector('meta[name="viewport"]');
    if (!meta) {
      meta = document.createElement('meta');
      meta.name = 'viewport';
      document.head.appendChild(meta);
    }

    const mobile = useMobileEditor();
    mobile.mobilePrefs.authoringMobileMode = 'full';
    await new Promise((r) => setTimeout(r, 0));

    expect(meta.getAttribute('content')).toContain('user-scalable=no');
    expect(meta.getAttribute('content')).toContain('interactive-widget=resizes-visual');
    expect(document.documentElement.classList.contains('mobile-lock-zoom')).toBe(true);

    const multiTouch = new Event('touchmove', { cancelable: true });
    multiTouch.touches = [{ clientX: 0, clientY: 0 }, { clientX: 50, clientY: 50 }];
    document.dispatchEvent(multiTouch);
    expect(multiTouch.defaultPrevented).toBe(true);

    const singleTouch = new Event('touchmove', { cancelable: true });
    singleTouch.touches = [{ clientX: 0, clientY: 0 }];
    document.dispatchEvent(singleTouch);
    expect(singleTouch.defaultPrevented).toBe(false);

    // Full mode blocks native contextmenu (long-press) outside text inputs
    const div = document.createElement('div');
    document.body.appendChild(div);
    const ctxEvent = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });
    div.dispatchEvent(ctxEvent);
    expect(ctxEvent.defaultPrevented).toBe(true);

    const input = document.createElement('input');
    document.body.appendChild(input);
    const inputCtxEvent = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });
    input.dispatchEvent(inputCtxEvent);
    expect(inputCtxEvent.defaultPrevented).toBe(false);

    mobile.mobilePrefs.authoringMobileMode = 'disable';
    await new Promise((r) => setTimeout(r, 0));
    expect(meta.getAttribute('content')).not.toContain('user-scalable=no');
    expect(meta.getAttribute('content')).toContain('interactive-widget=resizes-visual');
    expect(document.documentElement.classList.contains('mobile-lock-zoom')).toBe(false);

    const allowedCtxEvent = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });
    div.dispatchEvent(allowedCtxEvent);
    expect(allowedCtxEvent.defaultPrevented).toBe(false);
    div.remove();
    input.remove();
  });

  it('toggles editor fullscreen from TopBar button when supported', async () => {
    const reqMock = vi.fn(() => Promise.resolve());
    const origReq = document.documentElement.requestFullscreen;
    const origEnabled = document.fullscreenEnabled;
    document.documentElement.requestFullscreen = reqMock;
    Object.defineProperty(document, 'fullscreenEnabled', { value: true, configurable: true });
    Object.defineProperty(document, 'fullscreenElement', { value: null, configurable: true });

    const wrapper = mount(TopBar, {
      global: {
        stubs: {
          HeaderProjectMenu: true,
          HeaderTabs: true
        }
      }
    });
    await wrapper.vm.$nextTick();

    const btn = wrapper.find('[data-testid="topbar-fullscreen-btn"]');
    expect(btn.exists()).toBe(true);
    await btn.trigger('click');
    expect(reqMock).toHaveBeenCalledTimes(1);
    expect(reqMock).toHaveBeenCalledWith({ navigationUI: 'show' });

    document.documentElement.requestFullscreen = origReq;
    Object.defineProperty(document, 'fullscreenEnabled', { value: origEnabled, configurable: true });
  });

  it('renders undo and redo buttons in TopBar left of fullscreen across all modes', async () => {
    const mobile = useMobileEditor();
    Object.defineProperty(document, 'fullscreenEnabled', { value: true, configurable: true });

    const wrapper = mount(TopBar, {
      global: {
        stubs: {
          HeaderProjectMenu: true,
          HeaderTabs: true
        }
      }
    });
    await wrapper.vm.$nextTick();

    for (const mode of ['disable', 'partial', 'full']) {
      mobile.mobilePrefs.authoringMobileMode = mode;
      await wrapper.vm.$nextTick();

      const buttons = wrapper.findAll('button');
      const undoIdx = buttons.findIndex((b) => b.attributes('data-testid') === 'topbar-undo-btn');
      const redoIdx = buttons.findIndex((b) => b.attributes('data-testid') === 'topbar-redo-btn');
      const fsIdx = buttons.findIndex((b) => b.attributes('data-testid') === 'topbar-fullscreen-btn');

      expect(undoIdx).toBeGreaterThanOrEqual(0);
      expect(redoIdx).toBe(undoIdx + 1);
      expect(fsIdx).toBe(redoIdx + 1);
    }
  });

  it('enforces move-only and resize-only modes in TransformTool and TransformRenderer', () => {
    const entity = {
      id: 'ent_1',
      active: true,
      visible: true,
      components: { Transform: { x: 0, y: 0, width: 100, height: 100, scaleX: 1, scaleY: 1, rotation: 0 } }
    };
    const world = { layersWorld: [{ id: 'l1', active: true, visible: true, entities: [entity] }], layersUI: [], _editors: { activeTabId: 'scene', tabs: [] } };
    const game = { camera: { x: 0, y: 0, scale: 1 }, world };
    const selection = {
      selectedList: [entity],
      attachTransform(t) { this.transform = t; },
      toWorld: (x, y) => ({ x, y })
    };
    const tool = new TransformTool(selection, world, game, document.createElement('canvas'), null, {
      getPointer: () => ({ x: 0, y: 0, down: false })
    });
    const renderer = new TransformRenderer(game, selection);
    const shape = { drawLine: vi.fn(), drawParametricShape: vi.fn() };

    tool.computeHandles();
    expect(tool.geometry.handles.length).toBeGreaterThan(0);
    const firstHandle = { ...tool.geometry.handles[0] };

    // Move mode: clears and hides resize handles and blocks resize
    tool.mode = 'move';
    expect(tool.getHoverHandle(firstHandle.x, firstHandle.y)).toBeNull();
    tool.computeHandles();
    expect(tool.geometry.handles).toEqual([]);
    expect(tool.geometry.groupBounds).toBeNull();
    renderer.draw(shape, null, tool.geometry);
    expect(shape.drawLine).not.toHaveBeenCalled();
    expect(shape.drawParametricShape).not.toHaveBeenCalled();
    tool.beginResize({ mode: 'resize', type: 'se' }, 0, 0);
    expect(tool.draggingResize).toBe(false);
    tool.beginMove(0, 0);
    expect(tool.draggingMove).toBe(true);
    tool.resetDrag();
    expect(tool.mode).toBe('move');
    expect(tool.geometry.handles).toEqual([]);

    // Resize mode: shows resize handles and blocks move
    tool.mode = 'resize';
    tool.resetDrag();
    expect(tool.mode).toBe('resize');
    tool.computeHandles();
    expect(tool.geometry.handles.length).toBeGreaterThan(0);
    renderer.draw(shape, null, tool.geometry);
    expect(shape.drawLine).toHaveBeenCalled();
    expect(shape.drawParametricShape).toHaveBeenCalled();
    tool.beginMove(0, 0);
    expect(tool.draggingMove).toBe(false);
    tool.beginResize({ mode: 'resize', type: 'se' }, 0, 0);
    expect(tool.draggingResize).toBe(true);
  });
});
