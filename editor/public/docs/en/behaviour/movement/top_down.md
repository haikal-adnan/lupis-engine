---
title: "Top-Down Movement"
category: "Movement"
description: "Build an 8-directional top-down character controller with vector normalization, pointer aiming, virtual analog support, and directional animations."
---

## Overview {#overview}

Build 8-directional movement by combining [Calculate Axis 2D](node_library/input_controls#node-calculateAxis2d) (or [Virtual Analog](node_library/ui_widgets#node-virtualAnalog)), [Vector Normalize](node_library/math_operations#node-vectorNormalize), and [Move and Slide](node_library/game_physics#node-moveAndSlide). Drive directional animations with [Play Animation](node_library/game_animation#node-playAnimation) and aim toward the cursor using [Get Pointer Position](node_library/input_controls#node-getPointerPosition) + [Math Trig](node_library/math_operations#node-mathTrig) (`atan2`).

:::features
- **Normalized 8-Way Motion**: Prevent faster diagonal movement using **Vector Normalize**.
- **Keyboard & Touch Input**: Blend **Calculate Axis 2D** with **Virtual Analog** axes seamlessly.
- **World-Space Pointer Aiming**: Compute aim angle toward the cursor with **Get Pointer Position** and `atan2`.
- **Directional Clips**: Play `idle_down`, `walk_up`, `walk_down`, and side clips (with `Transform.flipX`) via **Play Animation**.
:::

## Requirements {#requirements}

| Requirement | Configuration |
| --- | --- |
| [Physics Body](components/physics_body) | Set **Motion Mode** to **Top-Down** and **Linear Drag** to **5.00** or higher (gravity is automatically `0`). |
| [Multi-Collider](components/multi_collider) | Attach a **Solid (Physics)** box or circle collider near the character's feet. |
| [Image Renderer](components/renderers/sprite_renderer) & [Sprite Animator](components/sprite_animator) | Create directional clips (for example `idle_down`, `walk_down`, `walk_up`, `walk_side`). |
| [Script Controller](components/script_controller) | Attach to the character entity to run the movement graph. |

## Setup {#setup}

:::steps
1. Select the character and set **Physics Body > Motion Mode** to **Top-Down**.
2. Open the character script and add [On Tick](node_library/game_lifecycle#node-eventTick).
3. Add [Calculate Axis 2D](node_library/input_controls#node-calculateAxis2d) and normalize `(axisX, axisY)` through [Vector Normalize](node_library/math_operations#node-vectorNormalize).
4. Multiply the normalized X and Y outputs by your movement speed (`180`–`240`) using wire modifiers or [Multiply](node_library/math_operations#node-mathMultiply), then feed them into **velocityX** and **velocityY** on [Move and Slide](node_library/game_physics#node-moveAndSlide).
5. Compare dominant axis values with [Math Unary](node_library/math_operations#node-mathUnary) (`abs`) and [Branch](node_library/flow_logic#node-logicBranch) to call [Play Animation](node_library/game_animation#node-playAnimation) and toggle `flipX` via [Set Transform](node_library/game_entity#node-setTransform).
:::

## Settings {#settings}

| Setting | Recommended value | Effect |
| --- | --- | --- |
| Speed multiplier | `180` to `240` | Base movement speed in pixels per second. |
| Sprint multiplier | `1.4` to `1.7` | Multiply speed while `shift` is held (`Get Key State`). |
| Linear Drag (Physics Body) | `5.00`+ | Controls crisp stopping when input returns to `0`. |

## Variations {#variations}

| Variation | How to build it |
| --- | --- |
| Twin-Stick / Cursor Aim | Read world cursor coordinates with [Get Pointer Position](node_library/input_controls#node-getPointerPosition), compute angle with [Math Trig](node_library/math_operations#node-mathTrig) (`atan2`), and apply rotation via [Set Transform](node_library/game_entity#node-setTransform). |
| Mobile Virtual Joystick | Add [Virtual Analog](node_library/ui_widgets#node-virtualAnalog) on a UI layer and add its `(axisX, axisY)` to `Calculate Axis 2D` before normalizing. |
| Footstep Audio | Gate [Play Audio](node_library/system_utilities#node-playAudio) with an execution wire **Cooldown** modifier while moving. |

## Common issues {#common-issues}

| Problem | Solution |
| --- | --- |
| Character drifts downward when idle | Set **Motion Mode** to **Top-Down** (or **Gravity Scale** to `0`) in **Physics Body**. |
| Diagonal movement is faster than cardinal movement | Pass `(axisX, axisY)` through [Vector Normalize](node_library/math_operations#node-vectorNormalize) before multiplying by speed. |
| Collider snags on narrow doorways | Shrink the **Solid (Physics)** collider to cover only the lower half (feet) of the sprite. |

## Related {#related}

| Page | Use it when |
| --- | --- |
| [Patrol & Basic Motion](behaviour/movement/basic_motion) | You want enemies that patrol and chase your player. |
| [Triggers & Hitboxes](behaviour/physics_and_collision/triggers_and_hitboxes) | You want pickups, interaction zones, and combat. |
| [Sprite Animator](components/sprite_animator) | You want to configure directional walk and idle clips. |
