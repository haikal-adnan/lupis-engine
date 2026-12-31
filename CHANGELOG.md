# Changelog

## [0.3.0] - Unreleased

### Added
- **Project Settings Tab:** Project Settings now opens as an editor tab instead of a modal.
- **Diagram Bottom Bar:** Enabled the bottom bar on `diagram` tabs with **Nodes** and **Console**.
- **Variables Tab:** Variable Manager now opens as its own editor tab.
- **Local Script Switcher:** Added a script selector in the **Variables** tab under `Local` scope.
- **Quick-Switch Scripts:** Replaced `NodeLibrary` in the `diagram` left sidebar with **Scripts** cards to switch between graphs.

### Changed
- Changed default **Grid** (`grid.visible`) and **World Bounds** (`worldBounds.active`) to `false`.
- Refined the **Variables** tab header and margins (title, search, `Global`/`Local` toggle, and script selector aligned with the variable list).
- Renamed `+ Add Custom Node` / `+ Custom Node` button labels to **Custom Script**.
- Enabled drag-and-drop from bottom bar node items onto the graph.

### Removed
- `Project Settings`, `Node Blueprint Library`, and `Variable Manager` modals.
- **Add Get to Graph** / **Add Set to Graph** row menu items and canvas double-click shortcuts from the **Variables** tab.
