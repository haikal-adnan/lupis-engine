---
title: "Movement"
category: "Behaviour"
description: "Build responsive 2D character controllers, enemy patrols, and moving platforms using universal Blueprint nodes and physics components."
---

## Overview {#overview}

Lupis Engine composes movement behaviors from universal nodes across [Input & Controls](node_library/input_controls), [Physics & Collision](node_library/game_physics), [Math & Random](node_library/math_operations), and [UI Widgets](node_library/ui_widgets). Pair a [Physics Body](components/physics_body) and [Multi-Collider](components/multi_collider) with a [Script Controller](components/script_controller) to move player characters, AI enemies, or environmental props.

> [!TIP]
> Use **Platformer (Side-Scroll)** or **Top-Down** motion modes for player characters, and **Custom / Arcade** for moving platforms that should not be pulled by gravity.

## Choose a page {#choose-a-page}

| Page | Use it when |
| --- | --- |
| [Platformer Movement](behaviour/movement/platformer) | You want side-scrolling running, jumping, coyote time, one-way platform drop-through, and animation switching. |
| [Top-Down Movement](behaviour/movement/top_down) | You want 8-directional movement with vector normalization, pointer aiming, virtual analog support, and directional animations. |
| [Patrol & Basic Motion](behaviour/movement/basic_motion) | You want moving platforms, oscillating hazards, or enemies that patrol and chase a tagged target. |

## Related {#related}

| Page | Use it when |
| --- | --- |
| [Physics & Collision](behaviour/physics_and_collision) | You want to configure solid terrain, sloped ramps, triggers, and spatial hitboxes. |
| [Sprite Animator](components/sprite_animator) | You want to create idle, walk, run, and jump animation clips. |
| [Physics Body](components/physics_body) | You want to configure gravity scale, linear drag, max fall speed, floor snap, step height, and coyote time. |
| [Script Controller](components/script_controller) | You want to attach logic graphs and wire movement nodes to entities. |
