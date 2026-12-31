// lokasi: tests/e2e/pages/NodeGraphPage.js
import { expect } from '@playwright/test';
import { BaseControlHelper } from '../helpers/BaseControlHelper.js';

export class NodeGraphPage {
  /** @param {import('@playwright/test').Page} page */
  constructor(page) {
    this.page = page;
    this.controls = new BaseControlHelper(page);

    // Canvas & Graph Locators
    this.canvas = page.getByTestId('graph-canvas-panel');
    this.edges = page.getByTestId('graph-canvas-edge');
    this.nodes = page.getByTestId('graph-node');

    // Inspector Edge Locators
    this.edgeInspectorSection = page.getByTestId('node-inspector-edge-section');
    this.edgeOperationSelect = page.getByTestId('node-inspector-edge-operation-select');
    this.edgeOperandNumberInput = page.locator(
      '[data-testid="node-inspector-edge-operand-number-input"] input, ' +
      'input[data-testid="node-inspector-edge-operand-number-input"]'
    ).first();
    this.edgeOperandTextInput = page.locator(
      '[data-testid="node-inspector-edge-operand-text-input"] input, ' +
      'input[data-testid="node-inspector-edge-operand-text-input"]'
    ).first();
    this.edgeDeleteBtn = page.getByTestId('node-inspector-edge-delete-btn');

    // Node Library (bottom-bar Nodes panel) Locators
    this.openModalBtn = page.getByTestId('bottom-tab-nodes');
    this.modal = page.getByTestId('node-library-panel');
    this.sidebarSearchInput = page.getByTestId('node-library-panel-search-input');
    this.sidebarSearchClearBtn = page.getByTestId('node-library-panel-search-clear-button');
    this.sidebarNoResults = page.getByTestId('node-library-panel-empty');
    this.sidebarSearchResults = this.modal;
    this.sidebarSearchItems = this.modal.locator('[data-testid="node-library-item"]');

    this.modalCloseBtn = this.openModalBtn;
    this.modalSearchInput = this.sidebarSearchInput;
    this.modalSearchClearBtn = this.sidebarSearchClearBtn;
    this.modalBackBtn = this.modal.getByTestId('node-library-panel-category-all');
    this.modalNoResults = this.sidebarNoResults;
    this.modalCategoryCards = this.modal.getByTestId('node-library-panel-category-btn');
    this.modalCategoryItems = this.modal.getByTestId('node-library-panel-items');
    this.modalSearchResults = this.modalCategoryItems;
    this.modalItems = this.sidebarSearchItems;
    this.recentCategoryBtn = this.modal.getByTestId('node-library-panel-category-recent');
    this.allCategoryBtn = this.modal.getByTestId('node-library-panel-category-all');
    this.addCustomNodeBtn = page.getByTestId('node-library-panel-add-custom-btn');
    this.modalAddCustomNodeBtn = this.addCustomNodeBtn;
  }

  async openNodesPanel() {
    if (!(await this.modal.isVisible())) {
      await this.openModalBtn.scrollIntoViewIfNeeded();
      await this.openModalBtn.click();
    }
    await expect(this.modal).toBeVisible();
  }

  async addCustomNodeViaLibrary() {
    await this.openNodesPanel();
    await expect(this.addCustomNodeBtn).toBeVisible();
    await this.addCustomNodeBtn.click();
  }

  async addCustomNodeViaModal() {
    await this.addCustomNodeViaLibrary();
  }

  collectPageErrors() {
    const errors = [];
    this.page.on('pageerror', (exception) => errors.push(exception.message));
    this.page.on('console', (msg) => {
      if (msg.type() === 'error') {
        errors.push(msg.text());
      }
    });
    return errors;
  }

  async ensureReady() {
    await expect(this.canvas).toBeVisible();
  }

  async _evaluateStore(fn, arg) {
    return this.page.evaluate(({ actionFnStr, payload }) => {
      const app = document.querySelector('#app')?.__vue_app__;
      const pinia = app?.config?.globalProperties?.$pinia;
      const scriptStore = pinia?._s?.get('script');
      if (!scriptStore) throw new Error('Pinia scriptStore was not found on the app window');

      const action = eval(`(${actionFnStr})`);
      return action(scriptStore, payload);
    }, { actionFnStr: fn.toString(), payload: arg });
  }

  nodesByType(type) {
    return this.page.locator(`[data-testid="graph-node"][data-node-type="${type}"]`);
  }

  firstNodeByType(type) {
    return this.nodesByType(type).first();
  }

  nodeById(id) {
    return this.page.locator(`[data-testid="graph-node"][data-node-id="${id}"]`);
  }

  edgeById(id) {
    return this.page.locator(`[data-testid="graph-canvas-edge"][data-edge-id="${id}"]`);
  }

  async spawnNodeViaStore(type, label = type, position = { x: 300, y: 200 }, options = {}) {
    const nodeId = await this._evaluateStore((store, { type, label, position, options }) => {
      const extraData = { ...(options.data || {}) };
      if (options.data?.variableName) {
        extraData.variableName = options.data.variableName;
        extraData.variableId = options.data.variableName;
      }

      const id = store.spawnNodeByType(type, label, position, extraData);
      if (!id) {
        throw new Error(`[NodeGraphPage] Failed to create a node of type "${type}" through scriptStore.`);
      }
      return id;
    }, { type, label, position, options });

    await expect(this.nodeById(nodeId)).toBeVisible();
    return nodeId;
  }

  async dropVariableToCanvas(varName, mode = 'get', position = { x: 200, y: 200 }) {
    const type = mode === 'get' ? 'variable_get' : 'variable_set';
    const label = `${mode === 'get' ? 'Get' : 'Set'} ${varName}`;
    const nodeId = await this.spawnNodeViaStore(type, label, position, {
      data: { variableName: varName, variableId: varName }
    });
    return this.nodeById(nodeId);
  }

  async dropFromSidebarToCanvas(sourceLocator, targetPosition = { x: 450, y: 180 }) {
    await sourceLocator.dragTo(this.canvas, { targetPosition });
  }

  async selectNodeById(nodeId) {
    const node = this.nodeById(nodeId);
    await expect(node).toBeVisible();
    await node.click();
    await expect(this.page.getByTestId('node-inspector-single-node-content')).toBeVisible();
  }

  async moveNodeById(nodeId, newPosition) {
    await this._evaluateStore((store, { id, pos }) => {
      store.updateNodeInActive(id, { position: pos });
    }, { id: nodeId, pos: newPosition });
  }

  async deleteNodeById(nodeId) {
    await this._evaluateStore((store, id) => {
      store.removeNodeFromActive(id);
    }, nodeId);

    await expect(this.nodeById(nodeId)).toHaveCount(0);
  }

  async connectPortsViaStore(sourceId, sourceHandle, targetId, targetHandle) {
    const edgeId = await this._evaluateStore((store, { source, sourceHandle, target, targetHandle }) => {
      const nodes = store.activeScript?.nodes || [];
      const srcNode = nodes.find(n => n.id === source);
      const tgtNode = nodes.find(n => n.id === target);

      let realSourceHandle = sourceHandle;
      if (srcNode && srcNode.outputs && srcNode.outputs.length > 0) {
        const found = srcNode.outputs.find(p => p.id === sourceHandle) || srcNode.outputs[0];
        realSourceHandle = found.id;
      }

      let realTargetHandle = targetHandle;
      if (tgtNode && tgtNode.inputs && tgtNode.inputs.length > 0) {
        const nonExecInputs = tgtNode.inputs.filter(p => p.dataType !== 'execution');
        const found = tgtNode.inputs.find(p => p.id === targetHandle) || nonExecInputs[0] || tgtNode.inputs[0];
        realTargetHandle = found.id;
      }

      const id = `e_${Date.now()}_${Math.random().toString(36).substring(2, 5)}`;
      store.addEdgeToActive({
        id,
        source,
        sourceHandle: realSourceHandle,
        target,
        targetHandle: realTargetHandle
      });
      return id;
    }, { source: sourceId, sourceHandle, target: targetId, targetHandle });

    const isAdded = await this._evaluateStore((store, id) => {
      return store.activeScript?.edges?.some(e => e.id === id);
    }, edgeId);

    if (isAdded) {
      await expect(this.edgeById(edgeId)).toBeAttached();
    }
    return edgeId;
  }

  async selectEdgeById(edgeId) {
    await this._evaluateStore((store, id) => {
      store.setSelectedEdge(id);
    }, edgeId);

    await expect(this.edgeInspectorSection).toBeVisible();
  }

  async deleteEdgeById(edgeId) {
    await this._evaluateStore((store, id) => {
      store.removeEdgeFromActive(edgeId);
    }, edgeId);

    await expect(this.edgeById(edgeId)).toHaveCount(0);
  }

  async setEdgeOperation(operationValue) {
    await expect(this.edgeInspectorSection).toBeVisible();
    await this.controls.selectOption(
      'node-inspector-edge-operation-select',
      operationValue,
      this.edgeInspectorSection
    );
  }

  async setEdgeOperandValue(value, isNumber = true) {
    await expect(this.edgeInspectorSection).toBeVisible();
    if (isNumber) {
      const input = this.edgeInspectorSection
        .locator('[data-testid="node-inspector-edge-operand-number-input"] input, input[data-testid="node-inspector-edge-operand-number-input"]')
        .first();
      await input.fill(String(value));
      await input.press('Enter');
      await expect(input).toHaveValue(String(value));
    } else {
      const input = this.edgeInspectorSection
        .locator('[data-testid="node-inspector-edge-operand-text-input"] input, input[data-testid="node-inspector-edge-operand-text-input"]')
        .first();
      await input.fill(String(value));
      await input.blur();
      await expect(input).toHaveValue(String(value));
    }
  }

  async deleteSelectedEdgeViaInspector() {
    await expect(this.edgeDeleteBtn).toBeVisible();
    await this.edgeDeleteBtn.click();
    await expect(this.edgeInspectorSection).toBeHidden();
  }

  async openModal() {
    await this.openNodesPanel();
  }

  async closeModal() {
    if (await this.modal.isVisible()) {
      await this.openModalBtn.click();
    }
    await expect(this.modal).toBeHidden();
  }

  async searchInModal(query) {
    await this.openNodesPanel();
    await this.modalSearchInput.fill(query);
    await expect(this.modalSearchInput).toHaveValue(query);
  }

  async clearModalSearch() {
    if ((await this.modalSearchClearBtn.count()) > 0) {
      await this.modalSearchClearBtn.click();
    } else {
      await this.modalSearchInput.fill('');
    }
    await expect(this.modalSearchInput).toHaveValue('');
  }

  async ensureCategoryList() {
    await this.openNodesPanel();
    if ((await this.modalSearchInput.inputValue()) !== '') {
      await this.clearModalSearch();
    }
    await expect(this.modalCategoryCards.first()).toBeVisible();
  }

  modalCategoryCardByLabel(categoryLabel) {
    return this.modal.locator(
      `[data-testid="node-library-panel-category-btn"][data-category-label="${categoryLabel}" i]`
    );
  }

  async openCategory(categoryLabel) {
    await this.ensureCategoryList();
    const card = this.modalCategoryCardByLabel(categoryLabel);
    await expect(card).toBeVisible();
    await card.click();
  }

  modalItemByType(nodeType) {
    return this.modalItems.and(this.page.locator(`[data-node-type="${nodeType}"]`)).first();
  }

  async firstModalItemLabel() {
    const item = this.modalItems.first();
    await expect(item).toBeVisible();
    return item.getAttribute('data-node-label');
  }

  modalItemByLabel(label) {
    return this.modalItems.filter({ hasText: label }).first();
  }

  modalRecentItemByType(nodeType) {
    return this.modal
      .locator(`[data-testid="node-library-item"][data-node-type="${nodeType}"]`)
      .first();
  }

  async addFirstFromModalCategory(categoryLabel) {
    await this.openCategory(categoryLabel);

    const item = this.modalItems.first();
    await expect(item).toBeVisible();
    const type = await item.getAttribute('data-node-type');

    await item.dblclick();
    return type;
  }

  async searchInSidebar(query) {
    await this.openNodesPanel();
    await this.sidebarSearchInput.fill(query);
    await expect(this.sidebarSearchInput).toHaveValue(query);
  }

  async clearSidebarSearch() {
    await this.clearModalSearch();
  }

  sidebarSearchItemByType(nodeType) {
    return this.modal
      .locator(`[data-testid="node-library-item"][data-node-type="${nodeType}"]`)
      .first();
  }

  sidebarRecentItemByType(nodeType) {
    return this.modalRecentItemByType(nodeType);
  }

  async addFromSidebarGroup(groupLabel, index = 0) {
    await this.openCategory(groupLabel);
    const item = this.modalItems.nth(index);
    await expect(item).toBeVisible();

    const type = await item.getAttribute('data-node-type');
    await item.dblclick();
    return type;
  }

  async sidebarGroupTypes(groupLabel) {
    await this.openCategory(groupLabel);
    await expect(this.modalItems.first()).toBeVisible();
    return this.modalItems.evaluateAll((els) => els.map((el) => el.dataset.nodeType));
  }
}