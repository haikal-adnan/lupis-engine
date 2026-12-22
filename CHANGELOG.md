# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

---

## [Unreleased]

### Changed
- Pre-fill `settings.description` on newly added nodes (and on `Reset Node`) using the blueprint's default `description` as an instance-only copy, so editing one node's description does not affect the blueprint or other node instances.
- Convert `On Key Event` (`eventOnKey`) to an `event`-only node with no input ports, driven by `data.mappings` (Key Mapping Config) and synced with `KeyboardMapperInspector`.

### Fixed
- **Camera Follow first-frame flicker**: Snap camera position immediately (and apply `worldBounds` clamping when `world` and `canvas` are available) in `Camera.setTarget()`, and sync the camera once after `scriptSystem.startAll()` in `SceneSystem.loadScene()` so the first rendered frame does not flash at the default scene camera position.
- **KeyboardMapperInspector & Keyboard**: Replace nonexistent `isJustDown`/`isJustUp` calls with `isPressed`/`isReleased`, implement `hold` `threshold` (ms) and `repeat` behavior, preserve/shift output edges properly on mapping removal, clear legacy input ports on sync, and normalize `' '` to `'space'` in `Keyboard.isDown`/`isPressed`/`isReleased`.

## [0.1.1] - 2026-12-23

### Added
- **Lock to Transform Shape** option (`lockToTransform`) in `ShapeRenderer` component and Shape Inspector. When enabled, the shape renders and collides as a polygon matching the entity's `Transform` dimensions, pivot, scale, flip, and rotation; disables the `Open Shape Editor` button as well as `Segment Physics` and `Circle Physics` checkboxes.
