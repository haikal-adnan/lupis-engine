---
title: "Interactive Widgets"
category: "User Interface"
description: "Create clickable buttons, draggable sliders, toggle switches, virtual analog joysticks, and custom typewriter dialogue flows."
---

## Overview {#overview}

Interactive widgets let players click buttons, drag sliders, flip toggle switches, and control movement with multi-touch virtual analog joysticks on mouse or touch devices.

:::features
- **Responsive Buttons**: Scale buttons smoothly on hover and press while firing click events for scene navigation or menu actions.
- **Sliders & Toggle Switches**: Drag slider handles to adjust audio channels or flip animated toggle switches for settings menus.
- **Virtual Analog Joystick**: Drive multi-touch **fixed** or **floating** thumbsticks (`virtualAnalog`) on UI layers with dead-zone rescaling and mouse fallback.
- **Custom Typewriter Dialogue**: Stream dialogue lines using universal nodes (`logicTypewriter`, `stringFormat`, `stringSubstring`, `logicBranch`, and `storageGet`/`storageSet`).
:::

## Requirements {#requirements}

| Requirement | Target entity | Purpose |
| --- | --- | --- |
| [Scene Hierarchy](interface/scene_hierarchy) | UI Layer | Places widget entities inside **User Interface** so they use screen-space [UI Transform](components/transform). |
| [Sprite Renderer](components/renderers/sprite_renderer) or [Shape Renderer](components/renderers/shape_renderer) | Buttons, Tracks, Knobs & Analog | Renders visual bounds used for hit-testing and state feedback. |
| [Text Renderer](components/renderers/text_renderer) | Labels & Dialogue Box | Displays button captions, slider percentages, and typewriter dialogue strings. |
| [Script Controller](components/script_controller) | UI Manager or Widget | Runs [Button Scale Effect](node_library/game_animation#node-uiButtonScaleEffect), [Atomic Slider](node_library/ui_widgets#node-atomicSlider), [Switch Button Shape](node_library/ui_widgets#node-switchButtonShape), or [Virtual Analog](node_library/ui_widgets#node-virtualAnalog). |

## Setup {#setup}

:::steps
1. Create or select a layer under **User Interface** in [Scene Hierarchy](interface/scene_hierarchy).
2. Add a button entity (`UI Shape` or `UI Image`) with a child [Text Renderer](components/renderers/text_renderer) label.
3. In the UI graph, wire [On Tick](node_library/game_lifecycle#node-eventTick) into [Button Scale Effect](node_library/game_animation#node-uiButtonScaleEffect) targeting the button entity, and connect **On Click** to [Change Scene](node_library/game_lifecycle#node-changeScene) or menu logic.
4. For a value slider, create a bar entity and a knob child entity, then wire **On Tick** into [Atomic Slider](node_library/ui_widgets#node-atomicSlider) with **Bar Entity** and **Handler Entity** assigned.
5. For a settings toggle, wire [Switch Button Shape](node_library/ui_widgets#node-switchButtonShape) to animate a track and knob on click.
6. For mobile controls, create a base entity and knob entity, then wire **On Tick** into [Virtual Analog](node_library/ui_widgets#node-virtualAnalog) (`mode`: `fixed` or `floating`, `maxRadius`, `deadZone`) and read `axisX` / `axisY` in your player movement script.
:::

## Settings {#settings}

| Setting | Recommended value | Effect |
| --- | --- | --- |
| **Scale Normal / Hover / Pressed** | `1.0` / `1.1` / `0.9` | Target scale multipliers for button states. |
| **Lerp Speed** | `0.2` | Smoothing factor for button scale transitions. |
| **Use Raycast** | `true` | Ensures only the topmost visible UI entity receives hover/click events. |
| **Min / Max / Step** (`atomicSlider`) | `0` / `100` / `1` | Numeric range and step increment output while dragging. |
| **Slide Distance / Duration** | `40` / `0.15` | Toggle knob travel distance (px) and transition time (s). |
| **Mode / Max Radius / Dead Zone** (`virtualAnalog`) | `fixed` / `60` / `0.1` | Configures fixed vs floating placement, stick travel radius, and inner dead-zone rescaling. |

## Variations {#variations}

| Variation | Configuration |
| --- | --- |
| **Multi-Channel Audio Mixer** | Use [Volume Slider Manager](node_library/ui_widgets#node-volumeSliderManager) and pass a map of **master**, **voice**, **sfx**, and **background** bar, handler, and indicator entities. |
| **Sprite-Based Toggle Switch** | Use [Switch Button Image](node_library/ui_widgets#node-switchButtonImage) to swap track and knob textures between on and off states. |
| **Visual Novel Dialogue & Save Slots** | Store dialogue rows in a list/map variable, reveal text with [Typewriter Effect](node_library/flow_logic#node-logicTypewriter) (using stable full-line wrapping), route choices with [Branch](node_library/flow_logic#node-logicBranch), and persist save slots via [Storage Set](node_library/system_utilities#node-storageSet) / [Storage Get](node_library/system_utilities#node-storageGet) plus [Get Audio Position](node_library/system_utilities#node-getAudioPosition) / [Seek Audio](node_library/system_utilities#node-seekAudio). |
| **Modal Popup Input Locking** | Call [Freeze Layer Input](node_library/input_controls#node-freezeLayerInput) when opening a pause or confirmation popup so clicks do not pass through. |

## Common issues {#common-issues}

| Problem | Solution |
| --- | --- |
| Clicking a UI button also triggers an entity behind it | Enable **Use Raycast** on [Button Scale Effect](node_library/game_animation#node-uiButtonScaleEffect) or [Entity Mouse Event](node_library/input_controls#node-mouseEntityInteract), or lock lower layers with [Freeze Layer Input](node_library/input_controls#node-freezeLayerInput). |
| Widgets drift when the camera moves | Place widgets inside a **User Interface** layer and configure **Anchor** points on [UI Transform](components/transform). |
| [Atomic Slider](node_library/ui_widgets#node-atomicSlider) knob moves beyond the bar | Ensure **Bar Entity** has a **Sprite Renderer** or **Shape Renderer** with **Width > 0**. |
| Two virtual joysticks steal each other's touches | `virtualAnalog` automatically claims touch IDs per instance via `context.input.claimTouch()` so dual-stick setups stay isolated. |

## Related {#related}

| Page | Use it when |
| --- | --- |
| [Dynamic UI & Data Binding](behaviour/ui/dynamic_ui) | Bind slider values and gameplay state to text labels, progress bars, and item grids. |
| [Input & Controls Nodes](node_library/input_controls) | Inspect raw pointer, multi-touch, and layer input freezing nodes. |
| [UI Widgets](node_library/ui_widgets) | View full port references for sliders, toggle switches, virtual analog, and grid spawners. |
