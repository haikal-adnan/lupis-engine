# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

---

## [Unreleased]

### Added

#### Blueprint & Node Scripting
- **Universal Blueprint Nodes:** Added `listFill`, `listFilterByField`, and `listSortByField` (`BlueprintCollections.js`); `shapeDrawRectBatch`, `shapeClearElements`, `shapeSetTint`, and `uiBarSetFill` (`BlueprintRenderer.js`); `findEntitiesInRadius` (`BlueprintPhysics.js`, backed by `context.collider.findInRadius`); and `stateMachineGuard` (`BlueprintFlow.js`).
- **`Global Pointer` Event Node:** Added `eventGlobalPointer` in `BlueprintInput.js` using `dynamicMode: 'outputProperty'` (initial output `execOut`; optional outputs `onMove`, `onPressed`, `onHold`, `onDrag`, `onReleased`, `worldX`, `worldY`, `screenX`, `screenY`, `deltaX`, `deltaY`, `isDown`).
- **`Exec In` Trigger Configuration:** Added an `Exec In` section in `NodePanel.vue` for nodes with an `execIn` port (`Wire (Manual)`, `On Tick`, `On Scene Start`, `On Signal`), with a conditional `Signal Name` input supporting direct or variable binding (`VariableInputGroup`). Stored on `node.data.execInMode` / `execInSignal` (ignored in generic `NodeData.vue` rows, preserved in `compileScript` and `saveCustomBlueprintToLibrary`) and executed in `ScriptRunner.js` via `_execInTickListeners`, `scene:start`, and `events.on` with cleanup on `destroy()`.
- **`Exec In` Trigger Badges:** Added visual indicators in `GraphNode.vue` (`tick`, `scene`, `sig:<name>`, dimmed pin when auto-triggered, and red highlight on unset `sig:?`).
- **Execution Wire Modifiers:** Added `Condition` (variable comparison with direct/variable second operand, two-way `number` operator filtering, `NOT SET` indicators, strict boolean check, and condition snapshots in `executeFlow`), `Delay` (`_edgeDelays`), and `Cooldown` (`_edgeCooldowns`) in `NodeEdge.vue`, `useGraphEditor.js`, and `ScriptRunner.js`. Driven by `dt` in `update(dt)` with cleanup on `destroy()`, plus canvas badges (`<var> <op> <value/var>`, `delay Xs`, `cd Xs`).
- **Storage & Audio Nodes:** Added `storageGet`, `storageSet`, `storageRemove`, `pauseAudio`, `resumeAudio`, `seekAudio`, and `getAudioPosition` to `BlueprintSystem.js`.
- **AI & Dialogue Controls:** Added `movementMode: '1d' | '2d'` to `AIHelper.js` / `BlueprintAI.js`; added `jumpToId`, `allowInput`, and `isTyping` to `vnDialogueRunner`, plus `allowInput` and `isCompleted` to `vnChoicePresenter` (`DialogueRunnerHelper.js` / `BlueprintDialogue.js`).
- **Visual Group Frames:** Added flat, non-invasive node grouping stored in `groups[]` on script root (`createScriptGroup` in `scriptSchema.js` and `useGroupFrames.js` helpers: `computeGroupBounds`, `computeCollapsedCardBounds`, `summarizeGroupTriggers`, `findGroupForNode`). Enforces single-group ownership and auto-cleanup on `removeNodeFromActive` via `useScriptStore.js` (`createGroupInActive`, `updateGroupInActive`, `deleteGroupInActive`, `ungroupNodeIdsInActive`); renders `z-0` frames in `GraphPanel.vue` (collective drag via header/card using `startDragGroupHeader`, double-click header (or collapsed card) to expand/collapse, and UI-only `-`/`+` toggle displaying member count, derived triggers, and dashed proxy wires for cross-group edges without mutating `edges`); adds context menu actions in `useNodeMenu.js` (`Group Selection`, `Remove from Group`, `Rename Group`, `Ungroup (Keep Nodes)`, `Delete Group & Nodes`); and records undo/redo in `useScriptHistory.js` (`recordAddGroup`, `recordUpdateGroup`, `recordRemoveGroup`, and group snapshot restoration in `recordRemoveNodes`). Leaves `ScriptRunner.js` unchanged.
- **Graph Settings QoL Panel:** Added `GraphSettings.vue` (rendered inside `NodePanel.vue` when no node or edge is selected and an active script is loaded outside `code_editor`, preserving `data-testid="node-inspector-empty-selection-state"`), backed by `localStorage`-persisted editor preferences (`useGraphPreferences.js`, key `lupis-graph-prefs`, `flush: 'sync'`, SSR-safe fallback). Added `Quick Actions` toggles (`hideWires`, `hideWireBadges`, `hideGroups` keeping collapsed cards visible, `hideGrid`, `hideValidationBadges`, `muteSelectionDimming`, `snapToGrid`, `preventOverlap`), wired into `GraphPanel.vue` (keeping temporary connect wires visible) and `useGraphEditor.js` (integer pixel fallback when `snapToGrid` is off and best-first AABB `resolveNodeOverlap()` on drag release ignoring same-collapsed-group pairs). Added `Groups` bulk actions (`Expand All`, `Collapse All`, confirmed `Ungroup All`) via `setAllGroupsCollapsedInActive`, `clearAllGroupsInActive` (`useScriptStore.js`), and `recordBulkUpdateGroups` (`useScriptHistory.js`); `Canvas & Cleanup` actions (`Reset Camera`, `Snap All to Grid` via `computeSnapAllMoves`, `Select Orphan Nodes` via `getOrphanNodeIds`, `Select Invalid Nodes` via `validateScriptGraph`); and a read-only `Graph Info` summary (`Script ID`, `Type`, `Nodes`, `Edges`, `Groups`, `Issues`). Replaced scene pointer coordinates in the `diagram` tab's desktop `BottomOverlay.vue` (`useTab.js`, `showGraphTools: true`) with `Snap to Grid`, `Hide/Show Wires`, and `Prevent Overlap` toggles synced with `graphPrefs`. Leaves `scriptSchema.js` and `ScriptRunner.js` unchanged.

#### Validation & Tooling
- **Static Script Validator:** Added pure validator `core/Script/ScriptValidator.js` (`validateScriptGraph`, `validateProjectData`) checking `BROKEN_EDGE`, `INVALID_JS_SYNTAX`, `EXEC_IN_CONFLICT`, `TARGET_ENTITY_NOT_FOUND`, `VARIABLE_NOT_FOUND`, `VARIABLE_TYPE_MISMATCH` (allowing formatted `string` bindings), `CONTEXT_STATE_SCOPE`, `ORPHAN_NODE`, non-fatal group checks (`EMPTY_GROUP`, `GROUP_ORPHAN_NODE`, `GROUP_DUPLICATE_NODE`), and optional `NODE_OVERLAP`.
- **Canvas Validation Badges:** Integrated reactive validation in `GraphPanel.vue` and `E:<n>` / `W:<n>` header badges with tooltips in `GraphNode.vue`.
- **Headless Project Validator CLI:** Added `service/scripts/validateProject.mjs` (`node service/scripts/validateProject.mjs <file.lupisproject> [--smoke]`), using `LupisPackageHelper`, `validateProjectData`, `Entity`, `VariableManager`, `ContextSystem`, and `ScriptSystem` (resolving script owners via `ScriptController.data` for 10-frame smoke testing).

#### Runtime & Context APIs
- **Shape Draw Helper:** Added `core/Script/Context/ShapeContextHandler.js` (`context.shape` with pixel-space `rect`, `circle`, `grid`, `clear`, `getElements`, and `commit`), emitting fresh array references to keep `_topologyCache` accurate.
- **Cross-Platform Storage & Persistent Globals:** Added `core/Script/Context/StorageContextHandler.js` (`context.storage` with `get`, `set`, `remove`, `has`, per-project `lupis:<projectId>:` namespacing, safe `string`/`number`/`boolean`/`json` typing, and in-memory fallback when `localStorage` is blocked or full). Added `persist` support to `VariableManager.js` (auto-load on `resetGlobals()`, auto-save on `setGlobal()` via `var:<variableId>`), plus `Set to Persist` / `Disable Persist` actions and a `Persist` badge in `VariableManagerModal.vue`, `VariablePanel.vue`, and `useVariableLogic.js`.
- **Audio Clock & Transport:** Added `getCurrentTime()`, `getPlaybackPosition()`, `getDuration()`, `pause()`, `resume()`, `seek()`, `playAt()`, `options.offset`/`options.when`, `pausedNodes`, and `nodeId`-aware `stop()` to `AudioSystem.js` and `AudioContextHandler.js`.
- **World-Space Pointer:** Added `getPointerWorld()` to `InputManager.js` and `InputContextHandler.js`, converting canvas coordinates via camera offset and zoom.
- **Keyboard Timestamps:** Added `pressTimestamps`, `releaseTimestamps`, `getPressTime(key)`, and `getReleaseTime(key)` to `Keyboard.js` and `InputContextHandler.js`.
- **Circle Spatial Queries:** Added `findEntitiesInRadius`, `findNearestInRadius`, and `separateByTag` (squared-distance spatial-grid queries) to `ColliderSystem.js` and exposed them on `context.collider`.

#### Physics & Performance Foundations
- **Physics Constants:** Added `core/System/PhysicsConstants.js` centralizing native physics/collision constants and helpers (`getMinFloorNormalY`, `getAdaptiveStepSize`, `tickKnockback`).
- **Universal Physics Fields:** Added `maxFallSpeed`, `floorSnapLength`, `stepHeight`, and `coyoteTime` in `componentSchema.js` and `EditorPhysics.vue` (`Max Slope (°)` shown independently of `alignToSlope`).
- **Transform Interpolation:** Added runtime interpolation using `entity._prevTransform` and `alpha` in `WorldRenderer.js` for root entities with enabled `Physics`.
- **Spatial Grid & World Lookups:** Added a 2D Spatial Hash Grid (`128px` cells, pooled buckets), union AABB broadphase fast-reject, and static SAT scratch buffers in `ColliderSystem.js`; added permanent `entityMap`, `uiLayerIds`, and `layer._orderDirty` invalidation in `World.js`.
- **Active Tick Runner List:** Added `ScriptSystem.tickRunners`, driven by `ScriptRunner.needsUpdate()` and `_markNeedsUpdate()` (`LifecycleContextHandler.onTick`).
- **Preview Loop Pause:** Added `GameLoop.wake()` and `GameLoop.setExternalPause(paused)` integrated with `usePreview.js` to pause the main editor loop during mobile in-page preview.
- **Tilemap Numeric Helpers & Caching:** Added `packCoord`, `packChunkCoord`, `getTileFast`, `updateCell`, and packed-int `_tileIndex` lookup in `TilemapMath.js`, plus per-chunk `Float32Array` UV/grid render caching in `TilemapRenderer.js`.
- **Dirty Tracking:** Added `editor/src/features/projects/dirtyTracker.js` isolating `dirtySceneIds`, `dirtyScriptIds`, and `dirtyPrefabIds` from `useProjectActions.js`.

#### Editor & Mobile Authoring
- **Hierarchy & Graph Culling:** Added virtual scrolling (`ROW_HEIGHT = 28`, `OVERSCAN = 12`, threshold `> 60`) in `SceneTree.vue` / `SceneNode.vue`, and viewport culling with O(1) `nodeMap` lookup in `GraphPanel.vue`.
- **Mobile Tilemap Authoring:** Added 2-finger pinch/pan (`useTilemapNavigation.js`, `useTilemapLogic.js`), automatic `cancelStroke()` on multi-touch pinch (`TilemapTool.js`), explicit `Marquee` toggle (`TilemapToolbar.vue`, `useWorkspaceStore.js`), `@pointercancel` handling (`TilemapPalette.vue`), and cell-diff history (`computeDeltas`, `recordTilemapDelta` in `useTilemapHistory.js`).
- **Mobile Node Graph Controls:** Added explicit `Marquee` tool (`BottomOverlay.vue`, `useMobileEditor.js`), single-tap `+` add buttons (`NodeLibrary.vue`, `NodeListItem.vue`, `NodeBlueprintModal.vue`), and header action buttons (`Code` and context menu) on `GraphNode.vue`.
- **Shape Draft Actions:** Added explicit `Commit` / `Cancel` buttons in `ShapeToolbar.vue`, wired via `editor:shape:commit-draft` and `editor:shape:cancel-draft` (`SyncComponent.js`) to `ShapeTool.commitDraft()` / `cancelDraft()`.
- **Animator Touch Navigation:** Added touch pan and 2-finger pinch-zoom in `AnimatorPanel.vue` using Pointer Events and cached `ResizeObserver` rect, plus atomic `recordClipDataChange` in `useAnimatorHistory.js`.

#### Archive & Tests
- **Box2D Archive:** Added `experiment/box2d/` archiving the Box2D physics experiment (WASM assets, runtime integration, unit tests, and `tracked-changes.patch`).
- **Grouped Experiment Archive:** Added `experiment/flappy_bird/test_flappybird_ver4_grouped.lupisproject` (22 non-overlapping Visual Group Frames across 5 scripts, `112/116` nodes grouped) and `experiment/plan/roadmap_group_node.md`.
- **Graph QoL Roadmap:** Added `experiment/plan/roadmap_graph_qol.md`.
- **Unit Tests:** Added `p0BugFixes.spec.js`, `modifierVariableBinding.spec.js`, `globalPointer.spec.js`, `storageAndPersist.spec.js`, `audioTransport.spec.js`, `shapeContextHandler.spec.js`, `inputAndSpatialHelpers.spec.js`, `multiExecIn.spec.js`, `scriptValidator.spec.js`, `multiVariableNode.spec.js`, `universalBlueprintNodes.spec.js`, `visualGroups.spec.js`, `graphSettings.spec.js`, `mobileOptPhase1.spec.js`, `mobileOptPhase2.spec.js`, `mobileOptPhase34.spec.js`, `mobileOptPhase5.spec.js`, and `mobileOptPhase6.spec.js`.

### Changed

#### Node Script & Inspectors
- **Multi-Variable `variableGet` / `variableSet`:** Extended `NodeData.vue` to support adding/removing multiple variables (`Add Variable`, automatic port/binding/edge re-indexing on removal, and atomic generated code). Single-item nodes keep existing port IDs (`value` / `valueOut`), labels, and header colors.
- **Execution & Data Port Wiring:** Allowed multiple incoming wires on `execution` input ports (`execIn`) while keeping single-wire last-wins behavior for data ports across `ScriptRunner._buildAdjacencyIndices()`, `useScriptStore.addEdgeToActive()`, and `useGraphEditor.js` (drag-connect and quick-connect). Pulling a connected input pin routes through `edge_click_or_drag` to reconnect it, deleting only when dropped in empty space.
- **Variable Binding for Modifiers:** Extended `ValueModifier.js` (`applyModifier` / `applyModifiers` with optional `resolveVariable`) and `ScriptRunner.js` (`_resolveEdgeDuration`, `_resolveModifierVariable`) so `delay` / `cooldown` support `durationMode: 'variable'` (`durationVariableId`) and data/variable modifiers support `valueMode: 'variable'` (`valueVariableId`). Updated `NodeEdge.vue`, `VariableInputGroup.vue` (exposing `string` modifiers while preserving `format`), and `useGraphEditor.js` canvas badges (including `at_index`, `first`, `last`, `random`, `count`).
- **Edge Modifier Replacement:** Replaced `edge.modifier` instead of merging in `useScriptStore.updateEdgeModifier()` so switching modifier types does not retain stale fields.
- **String Variable Binding:** Added variable binding toggles (`useNodeInspector` + `VariableInputGroup`) to `StringFormatInspector.vue` (`format`/`format0..`, `{var}` template ports, `data-testid="string-format-add-template-btn"`) and `BatchSetInspector.vue` (`targetEntity0..`, `value0..`).
- **Node Descriptions:** Pre-filled `settings.description` on newly added nodes (and on `Reset Node`) with an instance-only copy of the blueprint default so edits do not affect the blueprint or other instances.
- **`On Key Event` (`eventOnKey`):** Converted to an `event`-only node with no input ports, driven by `data.mappings` (Key Mapping Config) and synced with `KeyboardMapperInspector`.
- **DAS/ARR Split (`KeyboardMapperInspector`):** Kept `threshold` as `Delay (ms)` and added optional `repeatRate` (`Repeat (ms)`, defaulting to `0` to fall back to `threshold`).
- **Top-Down `faceMouse`:** Updated `TopDownHelper.js` to aim using `context.input.getPointerWorld(target)` with camera-space fallback.

#### Physics & Runtime
- **Frame-Rate Independent Physics:** Switched drag damping (with per-tick `_skipDragX` / `_skipDragY` for active controllers and `applyKnockback`), slope angle lerp, and `applyKnockback` friction decay (`BlueprintPhysics.js`) to exponential / `dt`-scaled math, with half-step gravity (velocity Verlet).
- **Generalized Physics & Collision:** Respected `phys.type` (`static`/`kinematic`/`dynamic`), decoupled `floorSnapLength` and slope tangent projection from `alignToSlope`, computed ground sensor inset from capsule chord geometry, gated `stepHeight` behind `isGrounded`, separated `_coyoteTimer` from `_groundedGraceTimer`, enabled adaptive sub-stepping (`getAdaptiveStepSize`), and unified slope thresholds via `getMinFloorNormalY(phys)`.
- **Runtime Loop Order:** Updated `Game.js` loop order to `scriptSystem` → `physicsSystem` → `animatorSystem`.
- **`worldBounds` Setting:** Clarified `worldBounds` in `SettingsTabPhysics.vue` as camera viewport limits.

#### Rendering, Tilemap & Scalability
- **Event-Driven Editor Loop:** Switched editor `GameLoop.js` to on-demand rendering (removed the `250ms` forced idle render and idle `rAF` scheduling), woken by `Game.markEditorDirty()` from `Mouse.js`, `Touch.js`, `RendererManager.js`, and `AssetSyncHandler.js`.
- **WebGL Batching & Memory:** Switched `ImageRenderer.js` and `TextRenderer.js` to indexed quads (`ELEMENT_ARRAY_BUFFER` `Uint16Array`, 4 vertices / 32 floats per quad, `gl.drawElements`, `2048` initial capacity growing `2x` to `16384`; `8192` verts for `ShapeRenderer.js`). Deferred collider debug overlays to `debugQueue` and reused `_transPool` objects (`WorldRenderer.js`, `UIRenderer.js`). Added LRU caching (max `256`) in `HexToVec4.js`, cached `FontMath.measureText()` on `TextRenderer._measureCache` (`RenderUtils.js`), and switched `GLImageResource.js` to `createImageBitmap` with `MAX_TEXTURE_SIZE` downscaling and post-upload reference release.
- **100+ Entity Scalability:** Replaced `localeCompare` with char-code comparison (`RenderUtils.js`); cached `layer._sortedEntities`; memoized `_absTransform`, `_effActive`, and `_effVisible` per `world._frameId`; refreshed `inactiveLayers` and the 2D spatial grid once per tick (`PhysicsSystem.js`); used `RenderUtils.findEntityById` and cached layer order (`PointerRaycast.js`, `SelectionHit.js`); synced `entityMap` / `uiLayerIds` / `_orderDirty` across `SceneLoader.js`, `SceneSystem.js`, `EntitySystem.js`, `SyncComponent.js`, `EntitySyncHandler.js`, `LayerSyncHandler.js`, and `AssetSyncHandler.js`; and reused `_processedEntities` plus clip lookup cache (`AnimatorSystem.js`).
- **Tilemap Optimization:** Mutated `tm.data` in-place during active strokes and deferred delta emission until `endStroke()` (`TilemapOperations.js`); switched flood fill to a flat numeric stack and packed-int `visited` `Set`; removed full clone on drag move (`TilemapSelection.js`); used packed-int lookups in `ColliderSystem._getTilemapHitBounds()` and `TilemapSystem.getTile()`; batched tilemaps into the `"image"` queue (`{ deferFlush: true }` in `WorldRenderer.js` / `RenderUtils.js`); and invalidated tilemap bounds on sync (`EntitySyncHandler.js`).

#### Editor Performance & Responsiveness
- **Node Script Editor:**
  - Precomputed `renderedEdges` once per visible edge (`GraphPanel.vue`), replaced `grayscale` dimming with `opacity`, and added O(1) `selectedNodeIdSet`, `relatedIdSet`, `connectedInputPortSet`, and `variableNameMap` (`useGraphEditor.js`).
  - Applied pan/pinch/wheel transforms directly to GPU-composited layers (`worldLayerRef`, `gridLayerRef` with `translate3d`, and `cameraBadgeRef.textContent`) via `rAF` with deferred culling (`>= 200px` drift or `>= 10%` zoom, committed on release / wheel idle). Added `.gpu-layer`, `.is-interacting` (disabling shadows/transitions), and removed per-node `translateZ(0)` (`GraphNode.vue`).
  - Pre-filtered wire snap checks against `visibleNodes` bounding boxes; replaced per-node store hooks and `<Teleport>` tooltips in `GraphNode.vue` with centralized props and a single shared tooltip in `GraphPanel.vue` (disabled on touch).
  - Added `WeakMap` caches, direct `toRaw()` serialization, and metadata-hash skipping for `syncScriptsMetaToOPFS()` (`useScriptStore.js`); switched `useScriptHistory.js` and `useNodeInspector.js` to `scheduleSaveActiveScript()`, `structuredClone` / fast equality checks, and allocation-free port lookups; made `NodeBlueprintModal.vue` responsive (`flex-col md:flex-row`).
- **Pinia, History & Bridge:**
  - Used `getEntityById()` and removed `JSON.parse(JSON.stringify(comp))` / object replacements in `useEntityActions.js` (preserving `markRaw` on `Tilemap.data`); replaced eager `pointerdown` deep-clones and `JSON.stringify` compares with lazy primitive transform snapshots (`CanvasView.vue`).
  - Removed duplicate `engineBridge.updateComponentProp()` / `updateEntityProp()` calls (`useInspectorBinding.js`, `useTilemapLogic.js`, `useCanvasLogic.js`, `useTilemapHistory.js`), shallow-mapped `workspaceStore.tabs` (`useEditorToEngine.js`), and isolated `useHierarchyLogic.js` `treeData` from `e.components` mutations.
  - Moved `historyStore` out of Vue `reactive({})` using a `shallowRef` revision counter (`ENABLE_LOGS = false`, mobile `maxHistory = 25` in `useHistory.js`) and switched scrub listeners to Pointer Events (`useSceneHistory.js`, `useTilemapHistory.js`).
  - Switched `syncProject` / `saveProjectToServer()` (`useProjectActions.js`, `useProjectStore.js`) to incremental dirty-file OPFS writes over `toRaw(...)`, skipping thumbnails on auto-save (async `toBlob` for manual save), and added `scheduleSaveActiveScript` debounce in `useScriptStore.js`.
- **Shape, Animator & Tilemap Tabs:**
  - **Shape:** Switched `ShapeTool.js` and `ShapeMath.js` to `input.getPointer()` with 2-finger pinch cancel, `world.getEntityById()`, cached element refs during drag, and deferred `ShapeOperations.notifyUpdate()` on release; removed duplicate bridge calls, deep `watch`, and linear `.find()` in `useShapeEditorLogic.js`; added `WeakMap` topology cache (`pointMap` / `usedPointIds`) in `ShapeRenderer.drawCustomShape()`.
  - **Animator:** Isolated local `previewFrameIndex` with `rAF` playback in `useAnimatorLogic.js` (no per-tick `patchComponent()` or dirty marking), dropped deep `watch` and redundant `engineBridge.patchComponent` (`useAnimatorActions.js`), mutated `toggleCategory()` in-place, migrated scrub listeners to Pointer Events, combined `addFrame` / `autoFill` / `handleCreateSource` into atomic `recordClipDataChange` entries (`useAnimatorHistory.js`), memoized `frameStyleMap`, stacked layout on `< 768px`, and kept remove-frame controls visible on touch (`AnimatorTimeline.vue`).
  - **Tilemap:** Switched `hasPaintedTiles` to O(1) early-exit (`TilemapPreview.vue`) and removed selection box transition lag (`TilemapPalette.vue`).

### Removed
- Removed deprecated `eventPointerDrag` (`Global Mouse Drag`) from `BlueprintInput.js` (superseded by `eventGlobalPointer`), and updated `mobilePhase1.spec.js` to validate `eventGlobalPointer`.
- Removed unused legacy subgraph grouping files `editor/src/features/nodes/graph/composables/useGroupNodes.js` and `editor/tests/unit/features/nodes/groupNodes.spec.js`.

### Fixed

#### Scripting & Inspectors
- **Stale `valueModes` (`useNodeInspector`):** Resolved the `node` computed from the live `scriptStore.activeScript.nodes` entry when `props.node.id` exists so sequential binding toggles do not overwrite previous modes.
- **Empty-String Resolution (`StringFormatInspector`):** Handled empty string `""` values properly when resolving `{local:...}` / `{global:...}` placeholders.
- **Pure-Signal Loop Protection (`BUG-01`):** Reset `_flowDepth` and `_flowStepsInFrame` for all runners in `this.runners` at the start of `ScriptSystem.update(dt)` (before the `tickRunners.length === 0` early return) so signal-only scripts do not accumulate steps across frames.
- **Silent `execIn` Conflict (`BUG-02`):** Emitted `console:warn` and `console.warn` in `ScriptRunner._registerExecInTrigger()` when a node has both an incoming `execIn` wire and a non-`'wire'` `execInMode`.
- **`KeyboardMapperInspector` & `Keyboard`:** Replaced nonexistent `isJustDown` / `isJustUp` calls with `isPressed` / `isReleased`, implemented `hold` `threshold` (ms) and `repeat` behavior, preserved/shifted output edges on mapping removal, cleared legacy input ports on sync, and normalized `' '` to `'space'` in `Keyboard.isDown` / `isPressed` / `isReleased`.

#### Physics, Collision & World
- **Child Entity Collider Bounds (`BUG-06`):** Used `RenderUtils.getGlobalTransform()` in `ColliderSystem.getBounds()` and `checkHitbox()` fallback bounds when `entity.parentId` is set (preserving local `flipX` / `flipY`).
- **`ColliderSystem` Cleanup:** Removed hot-loop `console.log` calls, dead `_normalizeStuck`, duplicate one-way `_obbIntersect` checks, and static `-24` vertical slope push clamp; based X-flip strictly on `Transform.flipX` instead of `facingDirection`.
- **Physics & Toolkit Helpers:** Used solid collider bounds instead of a `2×2` `Transform` sensor for one-way tilemap drop-through early-exit, routed `dropNudge` and combat knockback nudges through `moveAndSlide`, centralized `_knockback.duration` decrement via `tickKnockback`, and changed `dt` fallbacks from `0.016` to `1 / 60`.
- **Inactive Layers Lookup:** Fixed `ColliderSystem._getInactiveLayers()` mapping `l._id` instead of `l.id` (now `l.id ?? l._id` using a reusable `_inactiveLayersSet`).
- **Stale `entityMap`:** Cleared `world.entityMap` and `world.uiLayerIds` in `SceneLoader.loadScene()`, `SceneSystem.loadScene()`, `EntitySystem.destroyEntity()`, and `AssetSyncHandler.onSceneReload()`.
- **Metroidvania Example:** Updated `player.Physics` in `examples/Metroidvania.zip` from `maxSlopeAngle: 5` / `slopeAdaptSpeed: 232` to `60` / `12`.

#### Audio, Camera, Dialogue & Rendering
- **`AudioSystem.play()` Options Merge:** Merged `overrideAudioData` onto `entity.components.Audio` instead of replacing it so passing `{}` or `{ offset, when }` preserves `assetId` and settings; guarded `source.onended` so stopping during `pause` / `seek` does not delete the entry.
- **Camera Follow First-Frame Flicker:** Snapped camera position immediately (with `worldBounds` clamping when `world` and `canvas` are available) in `Camera.setTarget()`, and synced once after `scriptSystem.startAll()` in `SceneSystem.loadScene()`.
- **Dialogue Toolkit Casing & Stale State (`BUG-04`, `BUG-05`):** Normalized `'Space'` / `'Enter'` / `'KeyZ'` checks to lowercase `'space'` / `'enter'` / `'z'` in `DialogueRunnerHelper.js`, cleared/consumed `state.vnNextDialogId` on external `dialogId` changes or `jumpToId`, and guarded `onTick` advances with `allowInput` and `state.choiceCompleted`.
- **`ShapeRenderer` WebGL2 Guard:** Guarded `typeof WebGL2RenderingContext !== "undefined"` before `instanceof` in `ShapeRenderer.js`.

## [0.1.1] - 2026-12-23

### Added
- **Lock to Transform Shape** option (`lockToTransform`) in `ShapeRenderer` component and Shape Inspector. When enabled, the shape renders and collides as a polygon matching the entity's `Transform` dimensions, pivot, scale, flip, and rotation; disables the `Open Shape Editor` button as well as `Segment Physics` and `Circle Physics` checkboxes.
