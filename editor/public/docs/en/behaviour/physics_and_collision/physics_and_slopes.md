---
title: "Physics & Slopes"
category: "Physics & Collision"
description: "Configure capsule colliders, angled ramps, slope limits, floor snap, step height, and one-way platforms for smooth terrain traversal."
---

## Overview {#overview}

Sharp rectangular colliders can snag on tile boundaries or get stuck at the base of angled ramps. Combine capsule corner rounding on [Multi-Collider](components/multi_collider), sloped geometry on [Shape Renderer](components/renderers/shape_renderer), and built-in **Physics Body** controls (**Max Slope (°)**, **Floor Snap (px)**, **Step Height (px)**, **Coyote Time (s)**) for smooth traversal across flat tiles and hills.

:::features
- **Capsule Feet**: Round collider corners with **Corner Radius (Capsule)** to glide across tilemap seams and ramp transitions.
- **Polygon Ramps**: Draw angled terrain in **Shape Renderer** and enable **Polygon Physics** (or enable **Lock to Transform Shape** for rotated rectangular ramps).
- **Decoupled Slope Limits**: Tune **Max Slope (°)** independently from **Align to Slope**.
- **Upright Collider Lock**: Keep the physical collision box vertical with **Lock World Rotation (Stay Upright)**.
:::

## Requirements {#requirements}

| Entity | Required Components |
| --- | --- |
| Character Entity | [Physics Body](components/physics_body) (**Platformer**), [Multi-Collider](components/multi_collider) (**Solid (Physics)**), and a movement graph such as [Platformer Movement](behaviour/movement/platformer). |
| Slope / Ramp Entity | [Shape Renderer](components/renderers/shape_renderer) with a closed **Polygon** ramp and **Polygon Physics** enabled (or a rotated **Solid (Physics)** box collider). |

## Setup {#setup}

:::steps
1. In the **Scene Hierarchy**, right-click **World Layer**, choose **Add Entity** > **Shape**, and rename it **Slope** (**F2**).
2. Click **Open Shape Editor** in the **Shape Renderer** inspector.
3. Press **G** (**Polygon Tool**) or **S** (**Segment Tool**), draw a ramp, and press **Enter** (or tap **Commit** on touch devices).
4. Check **Polygon Physics** in **Shape Renderer**.
5. On your character's **Collider** section, increase **Corner Radius (Capsule)** (for example `8` to `16`) and check **Lock World Rotation (Stay Upright)**.
6. In **Physics Body**, set **Max Slope (°)** to `60`, **Floor Snap (px)** to `6`, **Step Height (px)** to `8`, and **Coyote Time (s)** to `0.1`. Optionally check **Align to Slope** if you want the sprite to tilt visually with the ramp.
7. Click **Play** in the [Scene Viewport](interface/scene_viewport) to test climbing and descending the slope.
:::

## Settings {#settings}

| Setting | Recommended value | Effect |
| --- | --- | --- |
| **Corner Radius (Capsule)** (Collider) | `8` to `16` (half of width) | Rounds corners so the character slides smoothly onto slopes and over [Tilemap](components/renderers/tilemap) seams. |
| **Lock World Rotation (Stay Upright)** (Collider) | Checked (`true`) | Keeps the solid collision bounds upright while the sprite rotates. |
| **Max Fall Speed** (Physics Body) | `1200` | Terminal downward speed limit in pixels per second. |
| **Floor Snap (px)** (Physics Body) | `6` | Keeps the body snapped to flat or sloped floors when grounded. |
| **Step Height (px)** (Physics Body) | `8` | Maximum ledge height stepped up automatically while grounded. |
| **Coyote Time (s)** (Physics Body) | `0.1` | Grace window after leaving a ledge before becoming ungrounded. |
| **Max Slope (°)** (Physics Body) | `45` to `60` | Steepest incline (`5`–`89°`) the character can climb (independent of **Align to Slope**). |
| **Align to Slope** / **Adapt Speed** | Optional / `10` to `15` | Visually rotates the entity to match surface normals and sets interpolation speed. |

## Variations {#variations}

| Variation | How to build it |
| --- | --- |
| One-Way Slopes or Bridges | Tag a bridge entity `platform` and pass `platform` into **oneWayTag** on [Move and Slide](node_library/game_physics#node-moveAndSlide). |
| Ice or Mud Surfaces | Detect surface tags with [Solid Collision](node_library/game_physics#node-solidCollision) and adjust `drag` or `velocityX` via [Set Physics Info](node_library/game_physics#node-setPhysics). |
| Ground & Ledge Raycasting | Use [Raycast 2D](node_library/game_physics#node-raycast2D) pointing downward ahead of an enemy to detect ledges or steep drops. |

## Common issues {#common-issues}

| Problem | Solution |
| --- | --- |
| Character snags at the bottom of a ramp | Increase **Corner Radius (Capsule)** on the character's **Solid (Physics)** collider. |
| Character sprite tilts and wedges into the floor | Check **Lock World Rotation (Stay Upright)** in **Collider**. |
| Character cannot climb a steep ramp | Increase **Max Slope (°)** in **Physics Body** above the ramp angle. |

## Related {#related}

| Page | Use it when |
| --- | --- |
| [Physics Body](components/physics_body) | You want the complete property reference for Physics Body. |
| [Multi-Collider](components/multi_collider) | You want to configure capsule radius, offsets, and upright locks. |
| [Shape Renderer](components/renderers/shape_renderer) | You want to draw custom polygon terrain and ramps or use `Lock to Transform Shape`. |
| [Platformer Movement](behaviour/movement/platformer) | You want to wire movement, jumping, and animations on your character. |
