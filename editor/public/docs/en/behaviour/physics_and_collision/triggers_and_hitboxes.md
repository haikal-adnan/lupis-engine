---
title: "Triggers & Hitboxes"
category: "Physics & Collision"
description: "Detect non-blocking area overlaps, collect items, and build melee or radial hitboxes using universal spatial nodes."
---

## Overview {#overview}

Triggers and hitboxes detect non-blocking overlaps for checkpoints, pickups, hazards, and melee or projectile combat using [Trigger Zone](node_library/game_physics#node-triggerZone), [Overlap Area](node_library/game_physics#node-overlapArea), [Find Entities In Radius](node_library/game_physics#node-findEntitiesInRadius), [Manage Collider](node_library/game_physics#node-manageCollider), and [Apply Impulse](node_library/game_physics#node-applyImpulse).

:::features
- **Event-Driven Trigger Zones**: Fire `onEnter`, `onStay`, and `onExit` when tagged entities cross a trigger volume.
- **Spatial Box & Circle Queries**: Run `Overlap Area` and `Find Entities In Radius` against the 2D spatial hash grid for frame-accurate attacks and sensors.
- **Dynamic Colliders & Recoil**: Toggle or resize shapes by **Script ID** with `Manage Collider` and push struck entities via `Apply Impulse`.
:::

## Requirements {#requirements}

| Requirement | Target entity | Purpose |
| --- | --- | --- |
| [Multi-Collider](components/multi_collider) | Trigger Zone & Pickup | Defines an overlap volume with **Type** set to **Trigger (Zone)**, **Hitbox (Attack)**, or **Hurtbox (Damage Zone)**. |
| [Physics Body](components/physics_body) | Player & Enemies | Moves actors and receives recoil impulses from `Apply Impulse`. |
| [Sprite Animator](components/sprite_animator) | Actors | Plays attack clips and triggers [On Animation Frame](node_library/game_animation#node-onAnimationFrame) events. |
| [Script Controller](components/script_controller) | Zone, Pickup, or Actor | Runs `Trigger Zone`, `Overlap Area`, `Find Entities In Radius`, or `Manage Collider`. |

## Setup {#setup}

:::steps
1. Create a checkpoint or pickup entity and attach **Collider** ([Multi-Collider](components/multi_collider)) with **Type** set to **Trigger (Zone)**.
2. Tag your player entity `player` in the **Object** section of the [Property Inspector](interface/property_inspector).
3. On the trigger's graph, run [Trigger Zone](node_library/game_physics#node-triggerZone) every tick (`Target Tag`: `player`).
4. Connect **On Enter** to your pickup reward logic ([Set Variable](node_library/system_utilities#node-variableSet), [Play Audio](node_library/system_utilities#node-playAudio), [Destroy Entity](node_library/game_entity#node-entityDestroy)) or checkpoint save ([Storage Set](node_library/system_utilities#node-storageSet)).
5. For melee attacks, listen to [On Key](node_library/input_controls#node-eventOnKey) (e.g. `j`), call [Play Animation](node_library/game_animation#node-playAnimation), and during the active attack frame ([On Animation Frame](node_library/game_animation#node-onAnimationFrame)) run [Overlap Area](node_library/game_physics#node-overlapArea) (`filterTag`: `enemy`) or enable a **Hitbox (Attack)** shape via [Manage Collider](node_library/game_physics#node-manageCollider).
6. For each hit target, trigger [Apply Impulse](node_library/game_physics#node-applyImpulse) to knock the enemy back and update health variables.
:::

## Settings {#settings}

| Setting | Recommended value | Effect |
| --- | --- | --- |
| **Target Tag / filterTag** | `player` / `enemy` | Filters overlap queries to entities carrying the matching tag. |
| **Attack cooldown** | `0.25s` to `0.35s` | Enforce with an execution wire **Cooldown** modifier or [Cooldown](node_library/flow_logic#node-logicCooldown). |
| **Auto Flip with Facing / flipX** (Collider) | Checked (`true`) | Automatically mirrors offset hitbox shapes when `Transform.flipX` toggles. |

## Variations {#variations}

| Variation | Configuration |
| --- | --- |
| **Prompted Chest or Door** | Inside `Trigger Zone`'s `onStay` (or while overlapping), check [Get Key State](node_library/input_controls#node-getKeyState) (`e`, `justPressed`) before opening or triggering dialogue. |
| **Radial Explosion or AoE** | Call [Find Entities In Radius](node_library/game_physics#node-findEntitiesInRadius) to gather all tagged entities inside a blast circle. |
| **Hit Stop & Screen Shake** | Trigger [Shake Transform](node_library/game_animation#node-actionShakeTransform) when `Overlap Area` hits a target. |

## Common issues {#common-issues}

| Problem | Solution |
| --- | --- |
| Player bounces off a coin or trigger zone | Change **Multi-Collider > Type** to **Trigger (Zone)**. |
| `Trigger Zone` never fires **On Enter** | Confirm the entering entity carries the exact tag matching **Target Tag** and both colliders are enabled. |
| Attack hitbox spawns on the wrong side | Keep **Auto Flip with Facing / flipX** enabled on the hitbox collider and flip the actor using `Transform.flipX`. |

## Related {#related}

| Page | Use it when |
| --- | --- |
| [Physics & Slopes](behaviour/physics_and_collision/physics_and_slopes) | Configure solid collisions, sloped terrain, and one-way platforms. |
| [Platformer Movement](behaviour/movement/platformer) | Wire horizontal movement, jumping, and `Transform.flipX`. |
| [Multi-Collider](components/multi_collider) | Configure collider roles, trigger zones, and shape bounds. |
| [Node Library Overview](node_library/overview) | Browse all spatial and physics nodes in `game_physics`. |
