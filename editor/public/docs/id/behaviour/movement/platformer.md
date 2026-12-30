---
title: "Pergerakan Platformer"
category: "Pergerakan"
description: "Buat karakter platformer 2D responsif dengan node universal input, fisika, coyote time, one-way drop-through, dan animasi."
---

## Gambaran umum {#overview}

Bangun pergerakan side-scrolling memakai [Calculate Axis 2D](node_library/input_controls#node-calculateAxis2d), [Move and Slide](node_library/game_physics#node-moveAndSlide), [Apply Impulse](node_library/game_physics#node-applyImpulse), [Get Physics Info](node_library/game_physics#node-getPhysics), dan [Play Animation](node_library/game_animation#node-playAnimation). Fitur bawaan **Physics Body** seperti **Max Fall Speed**, **Floor Snap (px)**, **Step Height (px)**, dan **Coyote Time (s)** langsung terintegrasi dengan node universal ini.

:::features
- **Berjalan & Melompat**: Gerak horizontal mulus lewat `Move and Slide` dan lompatan responsif lewat `Apply Impulse`.
- **One-Way Drop**: Isi `oneWayTag` pada `Move and Slide` untuk melompat menembus dari bawah dan turun dengan bersih.
- **Grounding Bawaan**: Manfaatkan `coyoteTime`, `floorSnapLength`, `stepHeight`, dan `maxFallSpeed` di **Physics Body**.
- **Flip & Animasi**: Balik sprite dengan `Transform.flipX` dan ganti klip lewat `Play Animation` atau `Set Animator`.
:::

## Persyaratan {#requirements}

| Persyaratan | Konfigurasi |
| --- | --- |
| [Image Renderer](components/renderers/sprite_renderer) & [Sprite Animator](components/sprite_animator) | Pasang keduanya pada pemain dan buat klip seperti **idle**, **run**, **jump**, dan **fall**. |
| [Physics Body](components/physics_body) | Atur **Motion Mode** ke **Platformer (Side-Scroll)**, **Gravity Scale** `1.5`–`2.5`, **Max Fall Speed** `1200`, **Floor Snap (px)** `6`, **Step Height (px)** `8`, dan **Coyote Time (s)** `0.1`. |
| [Multi-Collider](components/multi_collider) | Pasang collider **Solid (Physics)** dengan **Corner Radius (Capsule)** membulat dan **Lock World Rotation (Stay Upright)** aktif. |
| [Script Controller](components/script_controller) | Pasang pada entity pemain untuk menjalankan graph platformer. |

## Pengaturan {#setup}

:::steps
1. Buka script pemain dan tambahkan [On Tick](node_library/game_lifecycle#node-eventTick) (atau atur **Exec In** pada node aksi menjadi **On Tick**).
2. Tambahkan [Calculate Axis 2D](node_library/input_controls#node-calculateAxis2d) (atau gabungkan dengan [Virtual Analog](node_library/ui_widgets#node-virtualAnalog) untuk sentuhan) lalu sambungkan **axisX** ke **velocityX** pada [Move and Slide](node_library/game_physics#node-moveAndSlide) dengan modifier wire **Multiply (x)** (`260`).
3. Isi input opsional `oneWayTag` pada **Move and Slide** dengan `platform` jika level memiliki one-way platform.
4. Tambahkan [On Key](node_library/input_controls#node-eventOnKey) (`space`, `pressed`), baca `isGrounded` dari [Get Physics Info](node_library/game_physics#node-getPhysics), saring dengan [Branch](node_library/flow_logic#node-logicBranch), lalu panggil [Apply Impulse](node_library/game_physics#node-applyImpulse) (`y`: `-520`).
5. Perbarui `flipX` melalui [Set Transform](node_library/game_entity#node-setTransform) sesuai arah input horizontal, dan atur klip animasi dengan [Play Animation](node_library/game_animation#node-playAnimation) berdasarkan `isGrounded`, `velocityX`, dan `velocityY`.
6. Gunakan [Visual Group Frames](visual_scripting/graph_concepts) (**Group Selection**) untuk merapikan bagian `Movement`, `Jump`, dan `Animation` di dalam graph.
:::

## Parameter {#settings}

| Parameter | Nilai yang disarankan | Efek |
| --- | --- | --- |
| Modifier kecepatan gerak | `220` hingga `300` | Kecepatan horizontal dalam piksel per detik pada `velocityX`. |
| Impuls lompat (`applyImpulse`) | `-480` hingga `-600` | Kecepatan vertikal seketika. Padukan dengan **Gravity Scale** lebih tinggi agar terasa mantap. |
| `oneWayTag` (`moveAndSlide`) | `platform` | Tag entity untuk one-way platform yang dapat ditembus dari bawah atau dituruni. |
| `coyoteTime` (Physics Body) | `0.08` hingga `0.15` | Jendela toleransi dalam detik setelah meninggalkan tepi lantai saat lompatan masih berlaku. |
| `floorSnapLength` (Physics Body) | `6` | Menjaga karakter tetap menempel saat berjalan melewati sambungan datar atau slope landai. |

## Variasi {#variations}

| Variasi | Cara membangunnya |
| --- | --- |
| Kamera Mengikuti Halus | Gunakan **Exec In: On Scene Start** pada [Camera Follow](node_library/game_renderer#node-actionCameraFollow) dengan target entity pemain. |
| Kontrol Sentuh | Tempatkan joystick [Virtual Analog](node_library/ui_widgets#node-virtualAnalog) dan tombol UI lompat/turun multi-touch di layer UI. |
| Serangan Jarak Dekat | Gunakan [Overlap Area](node_library/game_physics#node-overlapArea) atau [Manage Collider](node_library/game_physics#node-manageCollider) yang dipicu oleh `On Key` dan frame animasi. |

## Masalah umum {#common-issues}

| Masalah | Solusi |
| --- | --- |
| Karakter tidak bisa melompat saat menekan **Space** | Pastikan lantai memiliki collider **Solid (Physics)** dan periksa bahwa `isGrounded` dibaca sebelum `applyImpulse`. |
| Karakter tersangkut di sambungan tilemap | Naikkan nilai **Corner Radius (Capsule)** pada collider **Solid (Physics)** pemain. |
| Lompatan terasa melayang | Naikkan **Gravity Scale** di **Physics Body** (misalnya `2.0`–`2.5`) lalu sesuaikan impuls lompat. |

## Terkait {#related}

| Halaman | Gunakan saat |
| --- | --- |
| [Fisika & Slope](behaviour/physics_and_collision/physics_and_slopes) | Kamu ingin pergerakan mulus di tanjakan dan one-way platform. |
| [Trigger & Hitbox](behaviour/physics_and_collision/triggers_and_hitboxes) | Kamu ingin item collectable, zona bahaya, dan pertarungan memakai node spasial universal. |
| [Physics Body](components/physics_body) | Kamu ingin referensi lengkap properti Physics Body. |
| [Sprite Animator](components/sprite_animator) | Kamu ingin mengatur klip idle, run, jump, dan fall. |
