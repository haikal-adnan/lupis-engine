---
title: "Graph & Node Concepts"
category: "Visual Scripting"
description: "Build game logic by connecting event, action, and data nodes in the graph editor. Learn how execution flow, typed data ports, and edge modifiers work."
---

## Overview {#overview}

Visual scripting in Lupis Engine lets you create gameplay logic by wiring nodes together on an interactive canvas. You create scripts in the **Scripts** panel of the bottom dock, attach them to entities with a [Script Controller](components/script_controller), and edit their node graphs in workspace tabs.

:::features
- **Node Roles**: Combine **Event**, **Action**, and **Pure** nodes to trigger and process game logic.
- **Typed Data Ports**: Pass numbers, strings, booleans, lists, and maps through color-coded pins.
- **Direct & Variable Inputs**: Type values directly, bind a variable, or connect another node's output pin.
- **Edge & Execution Modifiers**: Click any data wire for inline math, string, collection, or boolean transforms, or click any execution wire for **Condition**, **Delay**, and **Cooldown** modifiers (including variable-bound operands and durations).
- **Triggers, Groups & Validation**: Configure **Exec In** triggers directly on action nodes, organize graphs with collapsible **Visual Group Frames**, tune view/snapping in **Graph Settings**, and inspect static **E:\<n\>** / **W:\<n\>** validation badges.
:::

## Key concepts {#key-concepts}

Every node in the [Overview & Architecture](node_library/overview) catalog belongs to one of three roles. A node's role determines whether it starts execution, performs an action in sequence, or calculates data on demand.

| Role | Execution Pins | Purpose | Examples |
| --- | --- | --- | --- |
| Event | Output only (execOut) | Starts an execution chain when an engine lifecycle callback, input, or signal fires. | [On Tick](node_library/game_lifecycle#node-eventTick), [On Scene Start](node_library/game_lifecycle#node-eventSceneStart), [On Key](node_library/input_controls#node-eventOnKey) |
| Action | Input & Output (execIn, execOut) | Updates entity state, plays audio, moves bodies, or routes flow when triggered. | [Branch](node_library/flow_logic#node-logicBranch), [Set Transform](node_library/game_entity#node-setTransform), [Move and Slide](node_library/game_physics#node-moveAndSlide) |
| Pure | None (Data only) | Computes or reads a value on demand whenever a connected Action node runs. | [Add](node_library/math_operations#node-mathAdd), [Compare](node_library/flow_logic#node-logicCompare), [Get Transform](node_library/game_entity#node-getTransform) |

Nodes receive inputs on their left side and send outputs from their right side. Port colors indicate the data type carried by each pin and wire.

| Port Type | Badge | Pin Color | Description |
| --- | --- | --- | --- |
| execution | Execution | White | Directs chronological execution order from one node's **execOut** to the next node's **execIn**. |
| number | Number | Blue | Carries integers and decimals such as speed, health, timers, or coordinates. |
| string | String | Pink | Carries text values, entity IDs, tags, or animation clip names. |
| boolean | Boolean | Red | Carries true or false conditions for branches and state flags. |
| list | Array | Cyan / Green | Carries ordered arrays of items managed with [Variables & Collections](visual_scripting/variables_and_collections). |
| map | Object | Orange | Carries key-value dictionaries for structured data. |
| any | Any | Gray | Accepts or outputs any data type. |

> [!NOTE]
> Selecting a node displays its **Header**, **Exec In** (for action nodes with an **execIn** port), **Parameters**, and **Ports Configuration** sections in the [Property Inspector](interface/property_inspector). In **Parameters**, click the toggle button next to any unconnected input to switch between **Direct Input** and **Variable** binding.
>
> Action nodes accept **multiple incoming execution wires** on **execIn**, while data input ports use **single-wire last-wins** behavior. Setting **Exec In** to **On Tick**, **On Scene Start**, or **On Signal** auto-triggers the node without a wire (a badge appears on the node header, and conflicting wires trigger a warning).
>
> Node **description** fields are pre-filled with an instance-only copy of the blueprint default when placed or reset so edits do not modify the blueprint or other instances.

## How it works {#how-it-works}

When you open a script tab from the **Scripts** panel, the left sidebar switches to **Variables** and **Node Library**, the center displays the graph canvas, and the right panel inspects the selected node or wire.

:::steps
1. In the bottom bar, click **Scripts**, click **+** to create a script, and double-click the script to open its graph tab.
2. In the left sidebar under **Node Library**, search for a node or click **Open Node Library** to browse all 11 categories.
3. Double-click a node or drag it onto the canvas to place it.
4. Drag from a right-side output pin (**execOut** or a data output) to a left-side input pin on another node to connect a wire.
5. Select a node to edit its unconnected input values in the **Parameters** section of the [Property Inspector](interface/property_inspector).
6. Click any wire between two nodes to open the **Edge Modifier** section: on **data wires**, apply inline operations such as **Add (+)**, **Multiply (x)**, **Append (Suffix)**, **Invert (NOT !)**, or list helpers (**at_index**, **first**, **last**, **random**, **count**) with direct or variable-bound operands; on **execution wires**, configure **Condition**, **Delay**, or **Cooldown** with direct or variable-bound durations.
7. Right-click selected nodes and choose **Group Selection** to organize them into a flat **Visual Group Frame** (with **Remove from Group**, **Rename Group**, **Ungroup (Keep Nodes)**, and **Delete Group & Nodes** actions). Double-click a group header or click its **-**/**+** toggle to collapse/expand it into a compact card with trigger summaries and dashed proxy wires.
8. With no node or edge selected, use the **Graph Settings** panel on the right to toggle **hideWires**, **hideWireBadges**, **hideGroups**, **hideGrid**, **hideValidationBadges**, **muteSelectionDimming**, **snapToGrid**, and **preventOverlap** (stored locally in `lupis-graph-prefs`), run bulk group actions (**Expand All**, **Collapse All**, **Ungroup All**), clean up the canvas (**Reset Camera**, **Snap All to Grid**, **Select Orphan Nodes**, **Select Invalid Nodes**), and review **Graph Info**.
:::

> [!TIP]
> Dynamic nodes such as [Switch](node_library/flow_logic#node-logicSwitch), [Add](node_library/math_operations#node-mathAdd), and [Set Transform](node_library/game_entity#node-setTransform) let you add or remove ports in **Parameters** or **Ports Configuration** using **+ Add Case**, **+ Add Value**, or **+ Select property...**. Multi-variable [Get Variable](node_library/system_utilities#node-variableGet) and [Set Variable](node_library/system_utilities#node-variableSet) nodes also support **Add Variable** to read or write multiple variables atomically in one node.
>
> Invalid edges, missing variables, type mismatches, **Exec In** conflicts, syntax errors, and orphan nodes are surfaced directly on node headers via **E:\<n\>** (error) and **W:\<n\>** (warning) badges with hover tooltips.

## Example {#example}

Build a movement graph that reads directional keys every frame, scales the input vector with edge modifiers, and moves the entity.

:::steps
1. Open your script in the graph editor and add an [On Tick](node_library/game_lifecycle#node-eventTick) node from [Scene & Lifecycle](node_library/game_lifecycle).
2. Add a [Calculate Axis 2D](node_library/input_controls#node-calculateAxis2d) node from [Input & Controls](node_library/input_controls) and a [Move and Slide](node_library/game_physics#node-moveAndSlide) node from [Physics & Collision](node_library/game_physics).
3. Connect **execOut** on **On Tick** to **execIn** on **Calculate Axis 2D**, then connect **execOut** on **Calculate Axis 2D** to **execIn** on **Move and Slide**.
4. Drag data wires from **axisX** and **axisY** on **Calculate Axis 2D** to **velocityX** and **velocityY** on **Move and Slide**.
5. Click each green data wire, set **Operation** to **Multiply (x)** in **Edge Modifier**, and set **Operand Value** to **200**.
6. Attach the script to an entity via [Script Controller](components/script_controller#add-the-component) and click **Play** in the [Scene Viewport](interface/scene_viewport) to move with **W**, **A**, **S**, and **D**.
:::

## Related {#related}

| Page | Use it when |
| --- | --- |
| [Script Controller](components/script_controller) | You want to attach scripts to an entity and override local variables in the inspector. |
| [Variables & Collections](visual_scripting/variables_and_collections) | You want to store local or global data, lists, and maps. |
| [Custom Node & Code Panel](visual_scripting/custom_node_and_code) | You want to inspect node code or create custom JavaScript nodes. |
| [Overview & Architecture](node_library/overview) | You want to browse all built-in nodes across the 11 categories. |
| [Shortcuts Reference](interface/shortcuts#visual-scripting-and-code) | You want keyboard and mouse shortcuts for panning, selecting, and editing nodes. |
