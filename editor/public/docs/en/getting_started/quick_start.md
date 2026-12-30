---
title: "Quick Start"
category: "Getting Started"
description: "Create your first project, place a player and ground in the scene, wire universal movement nodes, and playtest your game in under five minutes."
---

## Overview {#overview}

This guide walks you through building a playable 2D scene from scratch. In a few minutes, you will create a project, add physical entities, wire universal movement nodes, and test your character in the viewport.

:::features
- **Create a Project**: Initialize a new game workspace from the **My Projects** dashboard.
- **Build the Scene**: Place a solid ground floor and an active player entity in the viewport.
- **Wire Movement**: Connect **On Tick** (or **Exec In: On Tick**) with **Calculate Axis 2D** and **Move and Slide** for instant keyboard controls.
- **Play & Save**: Run the live simulation in the editor and save your project to storage.
:::

## Create a project {#create-a-project}

Start on the **Dashboard** (**My Projects**) to create a new project container.

:::steps
1. On the **My Projects** page, click **New** next to the heading (or click **Create First Project** if your project list is empty).
2. In the **New Project** dialog, enter a **Project Name** such as **My First Game** and an optional **Description**.
3. Click **Create**. The editor opens your new project in the [Editor Overview](interface/editor_overview) workspace.
:::

## Place entities in the scene {#place-entities-in-the-scene}

Next, create a solid floor and a player character using the [Scene Hierarchy](interface/scene_hierarchy), [Scene Viewport](interface/scene_viewport), and [Property Inspector](interface/property_inspector).

:::steps
1. In the **Scene Hierarchy** on the left, locate **World Layer** under **World**. Right-click **World Layer**, choose **Add Entity** > **Shape**, and rename it to **Ground** (**F2**).
2. With **Ground** selected, set **Size** to **800 x 40** in **Transform** and place it near the bottom of the camera view.
3. Click **Add Component...** > **Collider** ([Multi-Collider](components/multi_collider)) and ensure **Type** is **Solid (Physics)**.
4. Create another **Shape** entity, rename it to **Player**, and position it directly above **Ground**.
5. Add [Physics Body](components/physics_body) (**Motion Mode**: **Platformer (Side-Scroll)**) and **Collider** (**Solid (Physics)**, check **Lock World Rotation (Stay Upright)**) to **Player**.
:::

## Add movement logic {#add-movement-logic}

Attach a visual script to **Player** using universal Blueprint nodes.

:::steps
1. Select **Player** and add [Script Controller](components/script_controller) via **Add Component...**.
2. In the bottom dock, open **Scripts**, click **+**, name the script **PlayerMovement**, and click **Create**.
3. Right-click `PlayerMovement` and choose **Add to Player**, then double-click it to open the graph editor ([Graph & Node Concepts](visual_scripting/graph_concepts)).
4. Add [On Tick](node_library/game_lifecycle#node-eventTick), [Calculate Axis 2D](node_library/input_controls#node-calculateAxis2d), and [Move and Slide](node_library/game_physics#node-moveAndSlide) (or set **Exec In** on **Move and Slide** to **On Tick** directly in the inspector).
5. Connect **execOut** from **On Tick** -> **Calculate Axis 2D** -> **Move and Slide**.
6. Wire **axisX** from **Calculate Axis 2D** to **velocityX** on **Move and Slide**, click the data wire, and add a **Multiply (x)** edge modifier with value **260**.
7. To jump, add [On Key](node_library/input_controls#node-eventOnKey) configured for `space` (`pressed`), check `isGrounded` from [Get Physics Info](node_library/game_physics#node-getPhysics) with [Branch](node_library/flow_logic#node-logicBranch), and trigger [Apply Impulse](node_library/game_physics#node-applyImpulse) with a negative Y impulse (for example `-520`).
:::

## Play and save {#play-and-save}

Test your scene directly inside the viewport and save your changes to storage.

:::steps
1. Click **Play** in the top bar. **Player** falls onto **Ground**.
2. Press **A** and **D** (or **Left** / **Right** arrow keys) to move horizontally, and press **Space** to jump.
3. Click **Stop** to return to edit mode, then press **Ctrl + S** to save your project.
:::

:::shortcuts
- `Ctrl` + `S`: Save the project
- `Ctrl` + `Z`: Undo the last action
- `Space` + `Left Click`: Pan the Scene Viewport
- `Scroll`: Zoom the Scene Viewport
:::

> [!TIP]
> Check the status dot in the top bar: green means saved, red means unsaved changes.

## Related {#related}

| Page | Use it when |
| --- | --- |
| [Platformer Movement](behaviour/movement/platformer) | You want sprite animations, one-way platforms, coyote time, and slopes. |
| [Top-Down Movement](behaviour/movement/top_down) | You want 8-directional movement with touch virtual analog support. |
| [Project & Export](getting_started/project_and_export) | You want to configure canvas resolution, resource presets, or export your game. |
| [Shortcuts Reference](interface/shortcuts) | You want the full list of keyboard shortcuts for every editor panel. |
