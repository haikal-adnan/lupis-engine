import { test, expect } from '../fixtures.js';

test.use({
  projectOptions: {
    prefix: 'v0.2.0 Features E2E',
    description: 'End-to-end verification of v0.2.0 Graph Settings, Exec In triggers, Wire Modifiers, Persist globals, Resources presets, and Lock to Transform Shape',
  },
});

test.describe('v0.2.0 Core Features E2E', () => {

  test('renders Graph Settings panel, toggles view preferences, and displays validation badges', async ({
    page,
    nodeGraphCrud,
    nodeGraph,
  }) => {
    await nodeGraphCrud.openGraphForEntity({
      entityName: 'GraphV020Entity',
      scriptName: 'GraphV020Script',
    });

    const nodeA = await nodeGraph.spawnNodeViaStore('eventGameStart', 'Game Start', { x: 120, y: 120 });
    const nodeB = await nodeGraph.spawnNodeViaStore('uiNotification', 'Notification', { x: 360, y: 120 });
    await nodeGraph.connectPortsViaStore(nodeA, 'execOut', nodeB, 'execIn');
    await nodeGraph._evaluateStore((store, id) => {
      store.updateNodeInActive(id, { data: { execInMode: 'onTick' } });
    }, nodeB);

    // Click empty canvas space to clear selection and render Graph Settings QoL panel
    await nodeGraph.canvas.click({ position: { x: 40, y: 40 } });
    await expect(page.getByTestId('graph-settings-panel')).toBeVisible();
    await expect(page.getByTestId('graph-info-nodes')).toHaveText('2');
    await expect(page.getByTestId('graph-info-groups')).toHaveText('0');
    await expect(nodeGraph.nodeById(nodeB).getByTestId('graph-node-validation-badge')).toBeVisible();

    // Toggle Hide Grid and verify Snap to Grid toggle is accessible
    await page.getByTestId('graph-pref-hide-grid').click();
    await expect(page.getByTestId('graph-pref-snap-to-grid')).toBeVisible();

    // Verify right-click node menu exposes Edit Code
    await nodeGraph.nodeById(nodeA).click({ button: 'right' });
    await expect(page.getByText('Edit Code')).toBeVisible();
    await page.keyboard.press('Escape');
  });

  test('configures Exec In trigger mode and execution wire Flow Rule modifier', async ({
    page,
    nodeGraphCrud,
    nodeGraph,
    controls,
  }) => {
    await nodeGraphCrud.openGraphForEntity({
      entityName: 'ExecModEntity',
      scriptName: 'ExecModScript',
    });

    const startId = await nodeGraph.spawnNodeViaStore('eventGameStart', 'Game Start', { x: 120, y: 120 });
    const notifId = await nodeGraph.spawnNodeViaStore('uiNotification', 'Notification', { x: 360, y: 120 });

    // Configure Exec In trigger mode on unlinked action node
    await nodeGraph.selectNodeById(notifId);
    await expect(page.getByTestId('node-inspector-exec-in-section')).toBeVisible();
    const execInRow = page.getByTestId('node-inspector-exec-in-row');
    await controls.selectOption('node-inspector-exec-in-mode-select', 'On Signal', execInRow);
    await expect(page.getByTestId('node-inspector-exec-in-signal-row')).toBeVisible();
    await controls.selectOption('node-inspector-exec-in-mode-select', 'Wire (Manual)', execInRow);

    // Connect execution wire and configure Delay flow rule
    const edgeId = await nodeGraph.connectPortsViaStore(startId, 'execOut', notifId, 'execIn');
    expect(edgeId).toBeTruthy();

    await nodeGraph.selectEdgeById(edgeId);
    const flowRuleRow = page.getByTestId('node-inspector-edge-flow-rule-row');
    await expect(page.getByTestId('node-inspector-edge-flow-rule-select')).toBeVisible();
    await controls.selectOption('node-inspector-edge-flow-rule-select', 'Delay (Seconds)', flowRuleRow);
    await expect(page.getByTestId('node-inspector-edge-flow-rule-select')).toContainText('Delay (Seconds)');
  });

  test('persists global variable badge, switches Resources presets, and locks Shape to Transform', async ({
    page,
    hierarchy,
    popup,
    controls,
    nodeGraphCrud,
    variablePage,
    settingsModal,
  }) => {
    // 1. Lock to Transform Shape disables Open Shape Editor
    const worldLayer = hierarchy.nodeByName('worldLayer');
    const shapeNode = await hierarchy.addEntity(popup, worldLayer, ['Add Entity', 'Shape']);
    await shapeNode.click();
    const lockToggle = page.getByTestId('shape-renderer-lock-to-transform');
    await expect(lockToggle).toBeVisible();
    await lockToggle.click();
    await expect(page.getByTestId('shape-renderer-open-editor-btn')).toBeDisabled();

    // 2. Global Persist variable toggle and badge
    await nodeGraphCrud.openGraphForEntity({
      entityName: 'PersistEntity',
      scriptName: 'PersistScript',
    });
    await variablePage.openManager();
    await variablePage.switchModalScope('Global');
    await variablePage.createVariable({ name: 'SavedFlag', type: 'boolean', scope: 'Global' });
    await variablePage.openRowMenu('SavedFlag');
    await page.getByTestId('variable-modal-persist-btn').click();
    await expect(page.getByTestId('variable-modal-persist-badge')).toBeVisible();
    await variablePage.closeManager();

    // 3. Settings > Resources tab shows Editor and Preview; Publish & Export shows Runtime profile
    await settingsModal.openFromMenu();
    await settingsModal.switchTab('resources');
    await expect(page.getByTestId('resources-section-editor')).toBeVisible();
    await expect(page.getByTestId('resources-section-preview')).toBeVisible();
    const editorSection = page.getByTestId('resources-section-editor');
    await controls.selectOption('resource-editor-preset', 'Low Quality', editorSection);
    await expect(page.getByTestId('resource-editor-preset')).toContainText('Low Quality');

    await settingsModal.switchTab('publish');
    await expect(page.getByTestId('resources-section-runtime')).toBeVisible();
  });
});
