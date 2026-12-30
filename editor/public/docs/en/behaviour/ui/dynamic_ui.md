---
title: "Dynamic UI & Data Binding"
category: "User Interface"
description: "Bind live variables to HUD text, update fill bars, and spawn data-bound inventory grids."
---

## Overview {#overview}

Dynamic UI and data binding keep HUD labels, health bars, and inventory grids synchronized with live gameplay variables and collections.

:::features
- **Live Text Interpolation**: Bind component variables or global state tokens directly into text labels using `String Format` or variable format bindings.
- **Shape & Sprite Fill Bars**: Update pure-shape progress bars instantly with `UI Bar Set Fill` or tween sprite bars with `Fill Amount`.
- **Prefab Grid Spawning**: Instantiate rows and columns of item slots from a prefab and bind each slot's child elements to an array of data.
:::

## Requirements {#requirements}

| Requirement | Target entity | Purpose |
| --- | --- | --- |
| [Text Renderer](components/renderers/text_renderer) | HUD Labels & Slot Captions | Displays formatted strings, score counters, and interpolated variable tokens. |
| [Sprite Renderer](components/renderers/sprite_renderer) or [Shape Renderer](components/renderers/shape_renderer) | Health Bars & Item Icons | Renders cropped sprite bars (`tweenFillAmount`) or vector shape bars (`uiBarSetFill`). |
| [Variables & Collections](visual_scripting/variables_and_collections) | Logic Graph or Global State | Stores player stats, scores, and inventory item maps read by UI binding nodes. |
| [Entities & Prefabs](components/entities_and_prefabs) | Slot Prefab | Provides the reusable UI slot prefab instantiated by [UI Grid Spawner](node_library/ui_widgets#node-uiGridSpawner). |

## Setup {#setup}

:::steps
1. In your HUD graph, use [Format String](node_library/system_utilities#node-stringFormat) (with template tokens such as **Score: {score}** or **HP: {hp}/{maxHp}**) or bind a variable directly to **Set Text** with `{value}` formatting.
2. Connect the result to **Text** on [Set Text](node_library/game_renderer#node-setText) targeting your HUD label.
3. For a sprite health bar, compute `(hp / maxHp) * 100` and pass it into [Fill Amount](node_library/game_animation#node-tweenFillAmount). For a pure-shape bar, use [UI Bar Set Fill](node_library/game_renderer#node-uiBarSetFill) (or [Shape Draw Rect Batch](node_library/game_renderer#node-shapeDrawRectBatch) for segmented pip bars).
4. To build an inventory grid, design a slot prefab with children named **Icon** and **Count**.
5. Wire [UI Grid Spawner](node_library/ui_widgets#node-uiGridSpawner) with **Prefab Name** and **Data List**, then connect **On Spawn Item** to [UI Prefab Data Binder](node_library/ui_widgets#node-uiPrefabBinder) linking **Spawned Entity**, **Item Data**, and **Item Index**.
:::

## Settings {#settings}

| Setting | Recommended value | Effect |
| --- | --- | --- |
| **Fill %** | `0` to `100` | Visible percentage for sprite (`tweenFillAmount`) or shape (`uiBarSetFill`) bars. |
| **Duration (Fill Amount)** | `0.25` | Smooth tween duration in seconds for sprite fill changes. |
| **Total Count & Columns** | `15` / `5` | Total spawned grid cells and columns per row. |
| **Spacing X & Spacing Y** | `120` / `120` | Pixel spacing between adjacent grid cells. |
| **Bindings (Data Binder)** | Child-to-property map | Maps each child name (or **$self**) to a property (**text**, **sprite**, **color**, **alpha**, **visible**) and data key. |

## Variations {#variations}

| Variation | Configuration |
| --- | --- |
| **Reusable HUD Layer Injection** | Design your HUD or pause menu in a dedicated UI scene and load it at runtime with [Inject Layer](node_library/game_lifecycle#node-injectLayer). |
| **Filtered & Sorted Inventories** | Pre-process data lists using [List Filter By Field](node_library/data_collections#node-listFilterByField) and [List Sort By Field](node_library/data_collections#node-listSortByField) before spawning. |
| **Batch Theme or Opacity Updates** | Pass **Spawned Entities** from [UI Grid Spawner](node_library/ui_widgets#node-uiGridSpawner) into [Batch Set Properties](node_library/game_renderer#node-batchSet) to tint or fade every slot at once. |

## Common issues {#common-issues}

| Problem | Solution |
| --- | --- |
| [Fill Amount](node_library/game_animation#node-tweenFillAmount) stretches instead of cropping | Use a **Sprite Renderer** with a loaded texture for `tweenFillAmount`, or switch to [UI Bar Set Fill](node_library/game_renderer#node-uiBarSetFill) for shape bars. |
| [UI Prefab Data Binder](node_library/ui_widgets#node-uiPrefabBinder) outputs zero bound items | Confirm child entity names in **Bindings** match the exact names inside the prefab hierarchy. |
| Spawned grid items render behind the panel background | Set **Layer ID** on [UI Grid Spawner](node_library/ui_widgets#node-uiGridSpawner) to your UI layer or set the panel as **Parent Entity**. |
| [Format String](node_library/system_utilities#node-stringFormat) leaves `{token}` unchanged | Verify the variable name exists in the connected **Custom Map**, template ports, or global state. |

## Related {#related}

| Page | Use it when |
| --- | --- |
| [Interactive Widgets](behaviour/ui/interactive_widgets) | Add click, hover, slider, switch, and virtual analog interactions. |
| [Text Renderer](components/renderers/text_renderer) | Review inspector properties for font styling. |
| [Variables & Collections](visual_scripting/variables_and_collections) | Build lists, maps, and persistent globals for UI state. |
| [UI Widgets](node_library/ui_widgets) | Check port details for UI Grid Spawner and UI Prefab Data Binder. |
