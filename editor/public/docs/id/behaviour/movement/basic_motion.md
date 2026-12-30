---
title: "Patroli & Gerak Dasar"
category: "Pergerakan"
description: "Gerakkan platform, rintangan, dan musuh patroli menggunakan node universal matematika, transform, tween, dan query spasial."
---

## Gambaran umum {#overview}

Bangun platform bergerak, rintangan berosilasi, serta AI patroli/kejar sederhana dengan menggabungkan node universal dari [Math & Random](node_library/math_operations), [Entity & Transform](node_library/game_entity), [Physics & Collision](node_library/game_physics), dan [Animation](node_library/game_animation).

:::features
- **Platform Berosilasi**: Hasilkan gerak bolak-balik halus dengan **Math Ping Pong** atau **Math Trig** (`sin` / `cos`) dan **Set Transform**.
- **Pelacakan & Pengejaran Target**: Deteksi target bertag di sekitar lewat **Find Entities In Radius**, normalisasi arah dengan **Vector Normalize**, dan gerakkan lewat **Move and Slide**.
- **Transisi Halus**: Animasikan pintu, lift, dan jebakan menggunakan tween **Move To**, **Rotate To**, dan **Scale To**.
:::

## Persyaratan {#requirements}

| Tipe Entity | Komponen Wajib |
| --- | --- |
| Platform Bergerak / Rintangan | [Transform & UI Transform](components/transform), renderer visual, [Script Controller](components/script_controller), dan [Multi-Collider](components/multi_collider) (ditambah [Physics Body](components/physics_body) **Custom / Arcade** bila padat). |
| Musuh Patroli / Pengejar | **Physics Body** (**Platformer** atau **Top-Down**), **Multi-Collider** (**Solid**), **Script Controller**, dan entity pemain bertag **player**. |

## Pengaturan {#setup}

Bangun platform bergerak horizontal memakai [Math Ping Pong](node_library/math_operations#node-mathPingPong) dan variabel timer lokal.

:::steps
1. Buka script platform lalu buat variabel **Local** bertipe **number** bernama `time` (bawaan `0`).
2. Tambahkan [On Tick](node_library/game_lifecycle#node-eventTick) dan tambahkan `deltaTime` ke `time` menggunakan [Set Variable](node_library/system_utilities#node-variableSet) (atau modifier data wire).
3. Kirim `time * speed` ke [Math Ping Pong](node_library/math_operations#node-mathPingPong) dengan `length` bernilai `300`.
4. Tambahkan koordinat X awal (`originX`) dengan hasil ping-pong memakai [Add](node_library/math_operations#node-mathAdd).
5. Masukkan hasil X ke [Set Transform](node_library/game_entity#node-setTransform) (`targetEntity`: **self**) agar bergerak mulus di antara `originX` dan `originX + 300`.
:::

Untuk membuat musuh pengejar sederhana:

:::steps
1. Beri tag `player` pada entity pemain di bagian **Object** pada **Property Inspector**.
2. Pada graph musuh, jalankan [Find Entities In Radius](node_library/game_physics#node-findEntitiesInRadius) tiap tick (`filterTag`: `player`, `radius`: `250`).
3. Jika panjang list lebih dari `0` ([List Length](node_library/data_collections#node-listLength) + [Branch](node_library/flow_logic#node-logicBranch)), baca kedua posisi dengan [Get Transform](node_library/game_entity#node-getTransform).
4. Kurangi posisi pemain dengan posisi musuh, normalisasi vektor lewat [Vector Normalize](node_library/math_operations#node-vectorNormalize), kalikan dengan `chaseSpeed`, lalu teruskan ke [Move and Slide](node_library/game_physics#node-moveAndSlide).
5. Saat tidak ada target di dalam radius, lakukan patroli memakai `Math Ping Pong` atau balikkan variabel lokal `dir` saat menyentuh dinding ([Solid Collision](node_library/game_physics#node-solidCollision)).
:::

## Parameter {#settings}

| Parameter | Nilai yang disarankan | Efek |
| --- | --- | --- |
| `length` (`mathPingPong`) | `200` hingga `400` | Total jarak tempuh sepanjang sumbu sebelum berbalik arah. |
| `radius` (`findEntitiesInRadius`) | `200` hingga `300` | Radius deteksi dalam piksel untuk sensor aggro atau peringatan. |
| `chaseSpeed` | `120` hingga `180` | Kecepatan yang dikalikan ke vektor arah kejar ternormalisasi. |

## Variasi {#variations}

| Variasi | Cara membangunnya |
| --- | --- |
| Pintu atau Lift Sekali Jalan | Picu [Move To](node_library/game_animation#node-tweenMoveTo) saat [Trigger Zone](node_library/game_physics#node-triggerZone) aktif dengan easing halus. |
| Mengikuti / Mengorbit Halus | Gunakan [Math Lerp](node_library/math_operations#node-mathLerp) (`lerp` atau `move_towards`) untuk mendekati target, atau [Math Trig](node_library/math_operations#node-mathTrig) (`sin` / `cos`) untuk gerak melingkar. |
| Alert Turret atau Jebakan | Jalankan [Find Entities In Radius](node_library/game_physics#node-findEntitiesInRadius) pada entity statis dan picu serangan atau sinyal saat target memasuki radius. |

## Masalah umum {#common-issues}

| Masalah | Solusi |
| --- | --- |
| Musuh bergetar saat sangat dekat dengan target | Hentikan pergerakan ketika jarak berada di bawah batas deadzone (misalnya `40px`). |
| Musuh tidak pernah mendeteksi pemain | Pastikan entity pemain memakai tag persis sama dengan `filterTag` (`player`). |

## Terkait {#related}

| Halaman | Gunakan saat |
| --- | --- |
| [Pergerakan Platformer](behaviour/movement/platformer) | Kamu ingin membangun karakter pemain side-scrolling. |
| [Pergerakan Top-Down](behaviour/movement/top_down) | Kamu ingin membangun karakter pemain top-down 8 arah. |
| [Trigger & Hitbox](behaviour/physics_and_collision/triggers_and_hitboxes) | Kamu ingin menambahkan serangan musuh, hurtbox, dan zona bahaya. |
