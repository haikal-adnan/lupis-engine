---
title: "Patrol & Basic Motion"
category: "Movement"
description: "Move platforms, hazards, and patrolling enemies using universal math, transform, tween, and spatial query nodes."
---

## Overview {#overview}

Build moving platforms, oscillating hazards, and simple patrol/chase AI by combining universal nodes from [Math & Random](node_library/math_operations), [Entity & Transform](node_library/game_entity), [Physics & Collision](node_library/game_physics), and [Animation](node_library/game_animation).

:::features
- **Oscillating Platforms**: Drive smooth back-and-forth motion with **Math Ping Pong** or **Math Trig** (`sin` / `cos`) and **Set Transform**.
- **Target Tracking & Chase**: Detect nearby tagged targets with **Find Entities In Radius**, normalize direction with **Vector Normalize**, and move via **Move and Slide**.
- **Eased Transitions**: Animate doors, elevators, and traps with **Move To**, **Rotate To**, and **Scale To** tweens.
:::

## Requirements {#requirements}

| Entity Type | Required Components |
| --- | --- |
| Moving Platform / Hazard | [Transform & UI Transform](components/transform), a visual renderer, [Script Controller](components/script_controller), and a [Multi-Collider](components/multi_collider) (plus a **Custom / Arcade** [Physics Body](components/physics_body) if solid). |
| Patrolling / Chasing Enemy | **Physics Body** (**Platformer** or **Top-Down**), **Multi-Collider** (**Solid**), **Script Controller**, and a player entity tagged **player**. |

## Setup {#setup}

Build a horizontal moving platform using [Math Ping Pong](node_library/math_operations#node-mathPingPong) and a local timer variable.

:::steps
1. Open the platform script and create a **Local** **number** variable named `time` (default `0`).
2. Add [On Tick](node_library/game_lifecycle#node-eventTick) and increment `time` by `deltaTime` using [Set Variable](node_library/system_utilities#node-variableSet) (or a data wire modifier).
3. Pass `time * speed` into [Math Ping Pong](node_library/math_operations#node-mathPingPong) with `length` set to `300`.
4. Add your starting X coordinate (`originX`) to the ping-pong result using [Add](node_library/math_operations#node-mathAdd).
5. Feed the resulting X position into [Set Transform](node_library/game_entity#node-setTransform) (`targetEntity`: **self**) to glide continuously between `originX` and `originX + 300`.
:::

To build a simple chasing enemy:

:::steps
1. Tag your player entity `player` in the **Object** section of the **Property Inspector**.
2. On the enemy graph, run [Find Entities In Radius](node_library/game_physics#node-findEntitiesInRadius) every tick (`filterTag`: `player`, `radius`: `250`).
3. If the returned list length is greater than `0` ([List Length](node_library/data_collections#node-listLength) + [Branch](node_library/flow_logic#node-logicBranch)), read both positions with [Get Transform](node_library/game_entity#node-getTransform).
4. Subtract enemy position from player position, normalize the vector with [Vector Normalize](node_library/math_operations#node-vectorNormalize), multiply by `chaseSpeed`, and pass into [Move and Slide](node_library/game_physics#node-moveAndSlide).
5. When no target is within range, patrol using `Math Ping Pong` or toggle a local `dir` variable when hitting walls ([Solid Collision](node_library/game_physics#node-solidCollision)).
:::

## Settings {#settings}

| Setting | Recommended value | Effect |
| --- | --- | --- |
| `length` (`mathPingPong`) | `200` to `400` | Total travel distance along the axis before reversing. |
| `radius` (`findEntitiesInRadius`) | `200` to `300` | Detection radius in pixels for aggro or alert sensors. |
| `chaseSpeed` | `120` to `180` | Scaled magnitude applied to the normalized chase vector. |

## Variations {#variations}

| Variation | How to build it |
| --- | --- |
| One-Shot Door or Elevator | Trigger [Move To](node_library/game_animation#node-tweenMoveTo) when a [Trigger Zone](node_library/game_physics#node-triggerZone) fires, with smooth easing. |
| Smooth Follow / Orbit | Use [Math Lerp](node_library/math_operations#node-mathLerp) (`lerp` or `move_towards`) to ease positions toward a target, or [Math Trig](node_library/math_operations#node-mathTrig) (`sin` / `cos`) for circular motion. |
| Turret or Trap Alert | Run [Find Entities In Radius](node_library/game_physics#node-findEntitiesInRadius) on a static entity and trigger attacks or signals when a target is inside range. |

## Common issues {#common-issues}

| Problem | Solution |
| --- | --- |
| Chasing enemy jitters at the target | Stop moving when distance is below a deadzone threshold (for example `40px`). |
| Enemy never detects the player | Ensure the player entity has the exact tag matching `filterTag` (`player`). |

## Related {#related}

| Page | Use it when |
| --- | --- |
| [Platformer Movement](behaviour/movement/platformer) | You want to build a side-scrolling player character. |
| [Top-Down Movement](behaviour/movement/top_down) | You want to build an 8-directional top-down player character. |
| [Triggers & Hitboxes](behaviour/physics_and_collision/triggers_and_hitboxes) | You want to add enemy melee attacks, hurtboxes, and hazard zones. |
