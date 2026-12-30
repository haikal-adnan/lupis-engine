---
title: "Platformer Movement"
category: "Movement"
description: "Create a responsive 2D platformer character with universal input, physics, coyote time, one-way drop-through, and animation nodes."
---

## Overview {#overview}

Build side-scrolling movement using [Calculate Axis 2D](node_library/input_controls#node-calculateAxis2d), [Move and Slide](node_library/game_physics#node-moveAndSlide), [Apply Impulse](node_library/game_physics#node-applyImpulse), [Get Physics Info](node_library/game_physics#node-getPhysics), and [Play Animation](node_library/game_animation#node-playAnimation). Native **Physics Body** features such as **Max Fall Speed**, **Floor Snap (px)**, **Step Height (px)**, and **Coyote Time (s)** work directly with these universal nodes.

:::features
- **Walk & Jump**: Smooth horizontal motion with `Move and Slide` and crisp upward impulses via `Apply Impulse`.
- **One-Way Drop**: Pass `oneWayTag` into `Move and Slide` to jump up through platforms and drop down cleanly.
- **Native Grounding**: Rely on built-in `coyoteTime`, `floorSnapLength`, `stepHeight`, and `maxFallSpeed` in **Physics Body**.
- **Flip & Animation**: Flip sprites with `Transform.flipX` and switch clips via `Play Animation` or `Set Animator`.
:::

## Requirements {#requirements}

| Requirement | Configuration |
| --- | --- |
| [Image Renderer](components/renderers/sprite_renderer) & [Sprite Animator](components/sprite_animator) | Attach both to the player and create clips such as **idle**, **run**, **jump**, and **fall**. |
| [Physics Body](components/physics_body) | Set **Motion Mode** to **Platformer (Side-Scroll)**, **Gravity Scale** `1.5`–`2.5`, **Max Fall Speed** `1200`, **Floor Snap (px)** `6`, **Step Height (px)** `8`, and **Coyote Time (s)** `0.1`. |
| [Multi-Collider](components/multi_collider) | Attach a **Solid (Physics)** collider with rounded **Corner Radius (Capsule)** and **Lock World Rotation (Stay Upright)** enabled. |
| [Script Controller](components/script_controller) | Attach to the player entity to run the platformer graph. |

## Setup {#setup}

:::steps
1. Open the player script and add [On Tick](node_library/game_lifecycle#node-eventTick) (or set **Exec In** on action nodes to **On Tick**).
2. Add [Calculate Axis 2D](node_library/input_controls#node-calculateAxis2d) (or combine with [Virtual Analog](node_library/ui_widgets#node-virtualAnalog) for touch controls) and connect **axisX** to **velocityX** on [Move and Slide](node_library/game_physics#node-moveAndSlide) with a **Multiply (x)** wire modifier (`260`).
3. Set the optional `oneWayTag` input on **Move and Slide** to `platform` if your level uses one-way platforms.
4. Add [On Key](node_library/input_controls#node-eventOnKey) (`space`, `pressed`), read `isGrounded` from [Get Physics Info](node_library/game_physics#node-getPhysics), gate with [Branch](node_library/flow_logic#node-logicBranch), and fire [Apply Impulse](node_library/game_physics#node-applyImpulse) (`y`: `-520`).
5. Update `flipX` via [Set Transform](node_library/game_entity#node-setTransform) based on horizontal input sign, and drive animation clips with [Play Animation](node_library/game_animation#node-playAnimation) based on `isGrounded`, `velocityX`, and `velocityY`.
6. Use [Visual Group Frames](visual_scripting/graph_concepts) (**Group Selection**) to organize `Movement`, `Jump`, and `Animation` sections cleanly in the graph.
:::

## Settings {#settings}

| Setting | Recommended value | Effect |
| --- | --- | --- |
| Move speed modifier | `220` to `300` | Horizontal speed in pixels per second applied to `velocityX`. |
| Jump impulse (`applyImpulse`) | `-480` to `-600` | Instant upward velocity. Pair with higher **Gravity Scale** for snappy jumps. |
| `oneWayTag` (`moveAndSlide`) | `platform` | Entity tag for one-way platforms that allow upward pass-through and drop-through. |
| `coyoteTime` (Physics Body) | `0.08` to `0.15` | Grace window in seconds after leaving a ledge where jumping still works. |
| `floorSnapLength` (Physics Body) | `6` | Keeps the character snapped down when walking over flat seams or gentle slopes. |

## Variations {#variations}

| Variation | How to build it |
| --- | --- |
| Smooth Camera Follow | Connect **Exec In: On Scene Start** on [Camera Follow](node_library/game_renderer#node-actionCameraFollow) targeting the player entity. |
| Touch Controls | Place a [Virtual Analog](node_library/ui_widgets#node-virtualAnalog) joystick and multi-touch jump/drop UI buttons on a screen-space UI layer. |
| Melee Attacks | Use [Overlap Area](node_library/game_physics#node-overlapArea) or [Manage Collider](node_library/game_physics#node-manageCollider) triggered by `On Key` and animation frames. |

## Common issues {#common-issues}

| Problem | Solution |
| --- | --- |
| Character cannot jump when pressing **Space** | Ensure the floor has a **Solid (Physics)** collider and check that `isGrounded` is read before `applyImpulse`. |
| Character snags on tilemap seams | Increase **Corner Radius (Capsule)** on the player's **Solid (Physics)** collider. |
| Jump feels floaty | Raise **Gravity Scale** on **Physics Body** (e.g. `2.0`–`2.5`) and adjust jump impulse accordingly. |

## Related {#related}

| Page | Use it when |
| --- | --- |
| [Physics & Slopes](behaviour/physics_and_collision/physics_and_slopes) | You want smooth movement across angled ramps and one-way platforms. |
| [Triggers & Hitboxes](behaviour/physics_and_collision/triggers_and_hitboxes) | You want pickups, hazards, and melee combat using universal spatial nodes. |
| [Physics Body](components/physics_body) | You want the full Physics Body property reference. |
| [Sprite Animator](components/sprite_animator) | You want to configure idle, run, jump, and fall clips. |
