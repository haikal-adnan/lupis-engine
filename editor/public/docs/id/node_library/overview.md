---
title: "Overview & Architecture"
category: "Node Library"
description: "Referensi kategori node Blueprint bawaan, peran node, dynamic port, binding variabel, trigger Exec In, dan pola wiring universal."
---

## Gambaran umum {#overview}

Utamakan node Blueprint bawaan daripada `customScript` selama node sistem sudah mencakup mekanika yang dibutuhkan. Lupis Engine menyediakan **179 node bawaan di 11 kategori**. Gunakan `get_node_catalog` (opsional difilter dengan `category` atau `search`) untuk memeriksa ID pin, `role`, `defaultValues`, `options`, dan `propertyOptions` secara tepat.

## Peran node {#node-roles}

Setiap entri katalog memiliki field `role`:

| Role | Pin Eksekusi | Perilaku |
| --- | --- | --- |
| `event` | Output saja (`execOut`, `onKey0`, dll.) | Memulai rantai eksekusi saat dipicu oleh lifecycle, input, atau sinyal. |
| `action` | Input & Output (`execIn`, `execOut`, dll.) | Menjalankan perubahan state, entity, fisika, audio, storage, atau UI saat dipicu. |
| `pure` | Tidak ada | Node khusus data yang dievaluasi sesuai permintaan saat dibaca oleh node `event` atau `action`. |

## Kategori bawaan {#built-in-categories}

| Category ID | Label | Contoh Node |
| --- | --- | --- |
| `flow_logic` | Flow & Logic | `logicBranch`, `logicSwitch`, `logicCompare`, `logicAnd`, `logicOr`, `logicNot`, `logicLoop`, `logicDelay`, `logicCooldown`, `logicTimer`, `stateMachineGuard` |
| `input_controls` | Input & Controls | `eventOnKey`, `getKeyState`, `getPointerPosition`, `calculateAxis2d`, `simulateKey`, `eventPointerTap`, `eventGlobalPointer`, `mouseEntityInteract`, `freezeLayerInput` |
| `game_entity` | Entity & Transform | `getTransform`, `setTransform`, `entitySpawn`, `entityDestroy`, `entityClone`, `entityHasTag`, `entityGetAllByTag` |
| `game_physics` | Physics & Collision | `moveAndSlide`, `solidCollision`, `triggerZone`, `getPhysics`, `setPhysics`, `raycast2D`, `manageCollider`, `findEntitiesInRadius`, `applyImpulse`, `overlapArea` |
| `game_renderer` | Rendering & Camera | `getSprite`, `setSprite`, `getText`, `setText`, `getShape`, `setShape`, `shapeDrawRectBatch`, `shapeClearElements`, `shapeSetTint`, `uiBarSetFill`, `actionCameraFollow`, `actionFadeScreen` |
| `game_animation` | Animation | `logicTweenValue`, `tweenMoveTo`, `tweenScaleTo`, `tweenRotateTo`, `playAnimation`, `actionShakeTransform` |
| `data_collections` | Collections & Data | `listGet`, `listSet`, `listPush`, `listLength`, `listFill`, `listFilterByField`, `listSortByField`, `mapGet`, `mapSet`, `mapHas` |
| `math_operations` | Math & Random | `mathAdd`, `mathSubtract`, `mathMultiply`, `mathDivide`, `mathClamp`, `mathRound`, `mathInRange`, `mathUnary`, `mathMinMax`, `mathMod`, `mathLerp`, `mathTrig`, `vectorNormalize`, `mathPingPong`, `randomSmart` |
| `game_lifecycle` | Scene & Lifecycle | `eventTick`, `eventGameStart`, `eventSceneStart`, `actionSetGameState`, `changeScene`, `restartScene` |
| `system_utilities` | Audio & System | `variableGet`, `variableSet`, `stringFormat`, `stringJoin`, `stringSubstring`, `stringSplit`, `stringContains`, `convertType`, `playAudio`, `pauseAudio`, `resumeAudio`, `seekAudio`, `getAudioPosition`, `storageGet`, `storageSet`, `storageRemove`, `actionEmitSignal`, `eventOnSignal`, `uiNotification` |
| `ui_widgets` | UI Widgets | `volumeSliderManager`, `atomicSlider`, `switchButtonShape`, `switchButtonImage`, `uiGridSpawner`, `uiPrefabBinder`, `virtualAnalog` |

## Dynamic Ports (`update_node`) {#dynamic-ports}

Node dengan `dynamicMode` selain `none` membuka port tambahan melalui `update_node`:

- **`inputProperty` / `outputProperty`** (`setPhysics`, `setTransform`, `getTransform`, `setText`, `eventGlobalPointer`): kirim `addInputs` atau `addOutputs` memakai nama dari `propertyOptions` di `get_node_catalog`.
  - Contoh: `update_node({ nodeId, addInputs: ["<propertyName>"], values: { <propertyName>: <value> } })`
  - `eventGlobalPointer` berawal dari `execOut` dan menyediakan output opsional seperti `onMove`, `onPressed`, `onHold`, `onDrag`, `onReleased`, `worldX`, `worldY`, `screenX`, `screenY`, `deltaX`, `deltaY`, dan `isDown`.
- **`keyboard`** (`eventOnKey`): node khusus `event` berbasis `data.mappings` (Key Mapping Config) dengan opsi `action` (`pressed`, `released`, `hold`), `threshold` (Delay ms), dan opsional `repeatRate` (Repeat ms).
- **`switch`** (`logicSwitch`): perbarui `values` (`case0`, `case1`, ...) dan `data.cases`.

## Variabel, `Exec In`, dan Binding {#variables-bindings}

- Definisikan variabel script di `create_script_graph.localVariables` dengan `{ name, type, defaultValue, isExposed }`. Variabel global juga dapat ditandai `persist` agar otomatis tersimpan lintas sesi.
- Konfigurasi `variableGet` / `variableSet` melalui `update_node`:
  - `update_node({ nodeId, data: { scope: "Local", variableId: "<varName>" } })`
  - Node `variableGet` / `variableSet` mendukung multi-variabel dalam satu node lewat **Add Variable**.
- Ikat port input node yang tidak terhubung langsung ke variabel tanpa menambah `variableGet`:
  - `update_node({ nodeId, variableBindings: { <portId>: "<varName>" } })` (otomatis menyetel `valueModes.<portId> = "variable"`).
- Node aksi yang memiliki `execIn` mendukung mode trigger bawaan (`Wire (Manual)`, `On Tick`, `On Scene Start`, `On Signal`) di **NodePanel > Exec In**, dan port `execIn` menerima lebih dari satu wire masuk.

## Wire & Value Modifiers {#modifiers}

- **Data wire & variabel terikat** mendukung transform berurutan (`add`, `subtract`, `multiply`, `divide`, `invert`, `abs`, `not`, `append`, `prepend`, `uppercase`, `lowercase`, `trim`, `at_index`, `first`, `last`, `random`, `count`, atau `format` dengan `{value}`), termasuk operand yang diikat ke variabel.
- **Execution wire** mendukung `Condition` (perbandingan variabel dengan operand langsung atau variabel), `Delay`, dan `Cooldown` (keduanya mendukung durasi langsung atau terikat ke variabel).

## Pola wiring universal {#universal-wiring-patterns}

Pola netral genre berikut dapat digabungkan untuk membangun berbagai game 2D tanpa preset toolkit khusus genre:

1. **Input Diskrit -> Aksi**
   - `eventOnKey` (`action: "pressed"`, `keyN: "<key>"`) -> `onKeyN` -> node aksi (misalnya `applyImpulse`, `setPhysics`, `setTransform`, `entitySpawn`, `playAudio`).
2. **Input Kontinu -> Pergerakan**
   - `eventTick` (atau `Exec In: On Tick`) -> `calculateAxis2d` (atau `virtualAnalog` untuk sentuhan) -> `moveAndSlide` (mendukung input opsional `oneWayTag` untuk one-way platform).
3. **Update Per-Frame & Cek Batas**
   - `eventTick` -> baca properti (`getTransform` / `getPhysics`) -> hitung nilai baru (`mathAdd`, `mathClamp`, `mathLerp`, `mathPingPong`, `vectorNormalize`) -> tulis properti (`setTransform` / `setPhysics`).
   - Pasangkan `logicCompare` + `logicBranch` atau `stateMachineGuard` untuk menjaga transisi state.
4. **Overlap, Query Spasial, & Trigger -> Update State**
   - Gunakan `triggerZone`, `overlapArea`, atau `findEntitiesInRadius` untuk mendeteksi entity atau hitbox di sekitar, lalu perbarui variabel (`variableGet`/`variableSet`) dan picu feedback (`applyImpulse`, `uiNotification`, `setText`, `playAudio`, `actionEmitSignal`).
5. **Collision Solid -> Transisi / Reset**
   - `eventTick` -> `solidCollision` (`targetEntity: "self"`, `tag: "<targetTag>"`) -> `onHit` -> beri notifikasi atau transisi state (`uiNotification`, `actionSetGameState`, `changeScene`, atau `restartScene`).
6. **Perilaku Timer & Cooldown**
   - Gunakan `logicTimer`, `logicCooldown`, `logicDelay`, atau modifier `Delay`/`Cooldown` pada execution wire untuk mengatur ritme spawn, animasi, serangan, atau transisi state.
7. **Data Persisten & Transport Audio**
   - Gunakan `storageGet` / `storageSet` / `storageRemove` atau flag `Persist` pada variabel global untuk save dan unlock. Gunakan `pauseAudio`, `resumeAudio`, `seekAudio`, dan `getAudioPosition` untuk mengendalikan posisi pemutaran BGM.
8. **Komunikasi Antar-Entity**
   - Gunakan `actionEmitSignal` dan `eventOnSignal` (atau `Exec In: On Signal`) untuk menghubungkan entity gameplay dengan HUD, audio manager, atau pengontrol scene.

## Kapan menggunakan `customScript` {#custom-script}

Gunakan `write_script` / `customScript` hanya ketika kombinasi node bawaan tidak mencukupi kebutuhan (misalnya generasi prosedural kompleks atau algoritma data khusus). Jelaskan secara singkat alasannya dan jangan menimpa node event atau action bawaan.
