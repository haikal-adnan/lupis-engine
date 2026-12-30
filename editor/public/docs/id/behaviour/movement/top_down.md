---
title: "Pergerakan Top-Down"
category: "Pergerakan"
description: "Bangun kontrol karakter top-down 8 arah dengan normalisasi vektor, bidik kursor, dukungan virtual analog, dan animasi arah."
---

## Gambaran umum {#overview}

Bangun pergerakan 8 arah dengan menggabungkan [Calculate Axis 2D](node_library/input_controls#node-calculateAxis2d) (atau [Virtual Analog](node_library/ui_widgets#node-virtualAnalog)), [Vector Normalize](node_library/math_operations#node-vectorNormalize), dan [Move and Slide](node_library/game_physics#node-moveAndSlide). Kendalikan animasi arah menggunakan [Play Animation](node_library/game_animation#node-playAnimation) dan arahkan rotasi ke kursor dengan [Get Pointer Position](node_library/input_controls#node-getPointerPosition) + [Math Trig](node_library/math_operations#node-mathTrig) (`atan2`).

:::features
- **Gerak 8 Arah Ternormalisasi**: Cegah gerak diagonal lebih cepat memakai **Vector Normalize**.
- **Input Keyboard & Sentuh**: Gabungkan sumbu **Calculate Axis 2D** dan **Virtual Analog** secara mulus.
- **Bidik Kursor World-Space**: Hitung sudut bidik ke kursor lewat **Get Pointer Position** dan `atan2`.
- **Klip Arah**: Putar `idle_down`, `walk_up`, `walk_down`, dan klip samping (dengan `Transform.flipX`) lewat **Play Animation**.
:::

## Persyaratan {#requirements}

| Persyaratan | Konfigurasi |
| --- | --- |
| [Physics Body](components/physics_body) | Atur **Motion Mode** ke **Top-Down** dan **Linear Drag** ke **5.00** atau lebih tinggi (gravitasi otomatis `0`). |
| [Multi-Collider](components/multi_collider) | Pasang collider **Solid (Physics)** kotak atau lingkaran di area kaki karakter. |
| [Image Renderer](components/renderers/sprite_renderer) & [Sprite Animator](components/sprite_animator) | Buat klip arah (misalnya `idle_down`, `walk_down`, `walk_up`, `walk_side`). |
| [Script Controller](components/script_controller) | Pasang pada entity karakter untuk menjalankan graph pergerakan. |

## Pengaturan {#setup}

:::steps
1. Pilih karakter dan atur **Physics Body > Motion Mode** ke **Top-Down**.
2. Buka script karakter dan tambahkan [On Tick](node_library/game_lifecycle#node-eventTick).
3. Tambahkan [Calculate Axis 2D](node_library/input_controls#node-calculateAxis2d) dan normalisasi `(axisX, axisY)` melalui [Vector Normalize](node_library/math_operations#node-vectorNormalize).
4. Kalikan output X dan Y yang sudah dinormalisasi dengan kecepatan gerak (`180`–`240`) memakai modifier wire atau [Multiply](node_library/math_operations#node-mathMultiply), lalu masukkan ke **velocityX** dan **velocityY** pada [Move and Slide](node_library/game_physics#node-moveAndSlide).
5. Bandingkan sumbu dominan dengan [Math Unary](node_library/math_operations#node-mathUnary) (`abs`) dan [Branch](node_library/flow_logic#node-logicBranch) untuk memanggil [Play Animation](node_library/game_animation#node-playAnimation) serta mengubah `flipX` melalui [Set Transform](node_library/game_entity#node-setTransform).
:::

## Parameter {#settings}

| Parameter | Nilai yang disarankan | Efek |
| --- | --- | --- |
| Pengali kecepatan | `180` hingga `240` | Kecepatan dasar dalam piksel per detik. |
| Pengali sprint | `1.4` hingga `1.7` | Kalikan kecepatan saat `shift` ditahan (`Get Key State`). |
| Linear Drag (Physics Body) | `5.00`+ | Mengatur berhenti yang tegas saat input kembali ke `0`. |

## Variasi {#variations}

| Variasi | Cara membangunnya |
| --- | --- |
| Twin-Stick / Bidik Kursor | Baca koordinat kursor world dengan [Get Pointer Position](node_library/input_controls#node-getPointerPosition), hitung sudut lewat [Math Trig](node_library/math_operations#node-mathTrig) (`atan2`), dan terapkan rotasi lewat [Set Transform](node_library/game_entity#node-setTransform). |
| Virtual Joystick Mobile | Tambahkan [Virtual Analog](node_library/ui_widgets#node-virtualAnalog) di layer UI dan jumlahkan `(axisX, axisY)` ke `Calculate Axis 2D` sebelum dinormalisasi. |
| Audio Langkah Kaki | Batasi [Play Audio](node_library/system_utilities#node-playAudio) memakai modifier execution wire **Cooldown** saat bergerak. |

## Masalah umum {#common-issues}

| Masalah | Solusi |
| --- | --- |
| Karakter meluncur turun saat diam | Atur **Motion Mode** ke **Top-Down** (atau **Gravity Scale** ke `0`) di **Physics Body**. |
| Gerak diagonal lebih cepat dari gerak lurus | Lewatkan `(axisX, axisY)` ke [Vector Normalize](node_library/math_operations#node-vectorNormalize) sebelum dikalikan kecepatan. |
| Collider tersangkut di pintu sempit | Perkecil **Size (px)** collider **Solid (Physics)** agar mencakup bagian bawah (kaki) sprite saja. |

## Terkait {#related}

| Halaman | Gunakan saat |
| --- | --- |
| [Patroli & Gerak Dasar](behaviour/movement/basic_motion) | Kamu ingin musuh yang berpatroli dan mengejar pemain. |
| [Trigger & Hitbox](behaviour/physics_and_collision/triggers_and_hitboxes) | Kamu ingin item collectable, zona interaksi, dan pertarungan. |
| [Sprite Animator](components/sprite_animator) | Kamu ingin mengatur klip jalan dan diam per arah. |
