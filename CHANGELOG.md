# Changelog

## [0.3.0] - Unreleased

### Added
- **Project Settings Tab:** Project Settings now opens as an editor tab instead of a modal.
- **Diagram Bottom Bar:** Enabled the bottom bar on `diagram` tabs with **Nodes** and **Console**.
- **Variables Tab:** Variable Manager now opens as its own editor tab.
- **Local Script Switcher:** Added a script selector in the **Variables** tab under `Local` scope.
- **Quick-Switch Scripts:** Replaced `NodeLibrary` in the `diagram` left sidebar with **Scripts** cards to switch between graphs.
- **Project Templates:** Added 12 zero-asset, light-theme starter templates generated from built-in blueprints (zero `customScript`, 73 unique node types across all 11 categories) in `editor/src/features/projects/templates/`:
  - **Basic:** `Empty Project`, `Project with Button`, `Project with Virtual Analog`, `Menu & Scene Flow`, `Keyboard & Camera Starter`, `Pointer & Drag-Drop Starter`.
  - **Playground:** `Physics & Sensor Playground`, `Puzzle Grid`.
  - **Game Genres:** `Platformer`, `Top-Down Adventure`, `Visual Novel`, `Arcade Shooter`.
- **Template Thumbnails:** Added WebGL snapshot generator (`experiment/example/generateTemplateThumbnails.mjs`) and 12 static 16:9 WebP thumbnails under `editor/public/assets/templates/`.
- **Template Tests:** Added automated checks for zero-asset, zero-`customScript`, `camelCase` naming, parent-child integrity, light-theme contrast, `1920x1080` bounds, static graph validation, node coverage, and headless smoke tests.

### Changed
- Changed default **Grid** (`grid.visible`) and **World Bounds** (`worldBounds.active`) to `false`.
- Refined the **Variables** tab header and margins (title, search, `Global`/`Local` toggle, and script selector aligned with the variable list).
- Renamed `+ Add Custom Node` / `+ Custom Node` button labels to **Custom Script**.
- Enabled drag-and-drop from bottom bar node items onto the graph.
- **New Project Modal:** Replaced the simple dialog in `CreateNewProjectPop.vue` with a 3-area responsive template browser (level sidebar with counts, searchable template list with thumbnails, and right pane ordered as Thumbnail -> Inputs -> Description) using existing atomic components and theme tokens.
- **Project Creation Flow:** Updated `useProjectActions.createProject` and `DashboardPage.vue` to accept `templateId` and scaffold scenes, prefabs, scripts, and folders from the selected template to OPFS.
- **Live Create Button Validation:** Enabled the `Create` button on `@input` in `CreateNewProjectPop.vue` as soon as `Project Name` contains at least one non-whitespace character.
- **Template Defaults:** Standardized template identifiers to `camelCase`, default empty scene name to `mainScene` (`worldLayer`, `uiLayer`), parent-child entity hierarchies, full `1920x1080` centered light backgrounds, proper `circle` shape elements, and `layer.scriptId` targets on prefab spawners (`uiLayer` / `worldLayer`).

### Fixed
- **Custom Node Parameters & Port Deletion Sync:** Hidden system dynamic port controls (`+ Add Value`, `+ Add Case`, `+ Add Key`, `Add Property`, and `outputProperty` rows) inside **Parameters** (`NodeData.vue`) for custom nodes, forwarded `:node` from `CustomScriptInspector.vue` to keep `code_editor` tab inspection in sync, allowed deleting core port IDs without paired system-node deletion or `syncDynamicInputsAndCode` re-indexing/code overwrites on custom nodes, and cleaned up removed input metadata (`values`, `valueModes`, `variableBindings`, `variableModifiers`).

### Removed
- `Project Settings`, `Node Blueprint Library`, and `Variable Manager` modals.
- **Add Get to Graph** / **Add Set to Graph** row menu items and canvas double-click shortcuts from the **Variables** tab.