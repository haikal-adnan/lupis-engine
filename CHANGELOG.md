# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

---

## [Unreleased]

### Added
- Execution wire modifiers in `NodeEdge.vue`, `useGraphEditor.js`, and `ScriptRunner.js`: `Condition` (variable comparison with direct/variable binding for the second operand, two-way `number` operator filtering, `NOT SET` indicators, strict boolean comparison, and condition snapshots in `executeFlow`), `Delay` (`_edgeDelays`), and `Cooldown` (`_edgeCooldowns`) driven by `dt` in `update(dt)` with cleanup on `destroy()`, plus canvas badges (`<var> <op> <value/var>`, `delay Xs`, `cd Xs`).
- Visual `Exec In` trigger indicator in `GraphNode.vue` (`tick`, `scene`, `sig:<name>`, dimmed pin when auto-triggered, and red highlight on `sig:?` when unset).
- `Exec In` trigger section in `NodePanel.vue` for all nodes with an `execIn` port (`Wire (Manual)`, `On Tick`, `On Scene Start`, `On Signal`), including conditional `Signal Name` input with direct/variable binding toggle (`VariableInputGroup`). Stored on `node.data.execInMode`/`execInSignal` (ignored in generic `NodeData.vue` rows, preserved in `compileScript` and `saveCustomBlueprintToLibrary`) and executed in `ScriptRunner.js` via a dedicated `_execInTickListeners` map, `scene:start`, and `events.on` with automatic cleanup on `destroy()`.
- `experiment/box2d/` directory archiving the Box2D physics experiment (WASM assets, runtime integration, unit tests, and `tracked-changes.patch`).
- `core/System/PhysicsConstants.js` centralizing native physics and collision constants and shared helpers (`getMinFloorNormalY`, `getAdaptiveStepSize`, `tickKnockback`).
- Universal `Physics` component fields in `componentSchema.js` and `EditorPhysics.vue`: `maxFallSpeed`, `floorSnapLength`, `stepHeight`, and `coyoteTime` (with `Max Slope (°)` shown independently of `alignToSlope`).
- Runtime transform interpolation using `entity._prevTransform` and `alpha` in `WorldRenderer.js` for root entities with enabled `Physics`.

### Changed
- Replace `edge.modifier` instead of merging in `useScriptStore.updateEdgeModifier()` so switching modifier types does not retain stale fields.
- Enforce a single incoming wire per input port (last attached wire wins) across `useGraphEditor.js`, `useScriptStore.addEdgeToActive()`, and `ScriptRunner._buildAdjacencyIndices()`, and route dragging a connected input pin through `edge_click_or_drag` so pulling a wire reconnects it or deletes it only when dropped in empty space.
- Pre-fill `settings.description` on newly added nodes (and on `Reset Node`) using the blueprint's default `description` as an instance-only copy, so editing one node's description does not affect the blueprint or other node instances.
- Convert `On Key Event` (`eventOnKey`) to an `event`-only node with no input ports, driven by `data.mappings` (Key Mapping Config) and synced with `KeyboardMapperInspector`.
- Make native physics `dt`-independent: exponential drag damping with per-tick `_skipDragX`/`_skipDragY` for active controllers and `applyKnockback`, half-step gravity (velocity Verlet), exponential slope angle lerp, and `dt`-scaled `applyKnockback` friction decay in `BlueprintPhysics.js`.
- Generalize native physics and collision: respect `phys.type` (`static`/`kinematic`/`dynamic`), decouple `floorSnapLength` and slope tangent projection from `alignToSlope`, compute ground sensor inset from capsule chord geometry, gate `stepHeight` behind `isGrounded`, separate jump `_coyoteTimer` from animation `_groundedGraceTimer`, use adaptive sub-stepping (`getAdaptiveStepSize`), unify slope thresholds via `getMinFloorNormalY(phys)`, and update runtime loop order in `Game.js` to `scriptSystem` → `physicsSystem` → `animatorSystem`.
- Clarify `worldBounds` description in `SettingsTabPhysics.vue` as camera viewport limits.

### Fixed
- **Camera Follow first-frame flicker**: Snap camera position immediately (and apply `worldBounds` clamping when `world` and `canvas` are available) in `Camera.setTarget()`, and sync the camera once after `scriptSystem.startAll()` in `SceneSystem.loadScene()` so the first rendered frame does not flash at the default scene camera position.
- **KeyboardMapperInspector & Keyboard**: Replace nonexistent `isJustDown`/`isJustUp` calls with `isPressed`/`isReleased`, implement `hold` `threshold` (ms) and `repeat` behavior, preserve/shift output edges properly on mapping removal, clear legacy input ports on sync, and normalize `' '` to `'space'` in `Keyboard.isDown`/`isPressed`/`isReleased`.
- **ColliderSystem**: Remove hot-loop `console.log` calls, dead `_normalizeStuck`, duplicate one-way `_obbIntersect` checks, and static `-24` vertical slope push clamp; base X-flip strictly on `Transform.flipX` instead of `facingDirection`.
- **Physics & Toolkit helpers**: Use solid collider bounds instead of a `2×2` `Transform` sensor for one-way tilemap drop-through early-exit, route `dropNudge` and combat knockback nudges through `moveAndSlide`, centralize `_knockback.duration` decrement via `tickKnockback`, and change `dt` fallbacks from `0.016` to `1 / 60`.
- **Metroidvania example**: Update `player.Physics` in `examples/Metroidvania.zip` from `maxSlopeAngle: 5` / `slopeAdaptSpeed: 232` to `60` / `12`.

## [0.1.1] - 2026-12-23

### Added
- **Lock to Transform Shape** option (`lockToTransform`) in `ShapeRenderer` component and Shape Inspector. When enabled, the shape renders and collides as a polygon matching the entity's `Transform` dimensions, pivot, scale, flip, and rotation; disables the `Open Shape Editor` button as well as `Segment Physics` and `Circle Physics` checkboxes.
