---
title: "Pergerakan"
category: "Perilaku"
description: "Bangun kontrol karakter 2D responsif, patroli musuh, dan platform bergerak menggunakan node Blueprint universal dan komponen fisika."
---

## Gambaran umum {#overview}

Lupis Engine menyusun perilaku pergerakan dari node universal di [Input & Controls](node_library/input_controls), [Physics & Collision](node_library/game_physics), [Math & Random](node_library/math_operations), dan [UI Widgets](node_library/ui_widgets). Pasangkan [Physics Body](components/physics_body) dan [Multi-Collider](components/multi_collider) dengan [Script Controller](components/script_controller) untuk menggerakkan karakter pemain, musuh AI, atau prop lingkungan.

> [!TIP]
> Gunakan mode gerak **Platformer (Side-Scroll)** atau **Top-Down** untuk karakter pemain, dan **Custom / Arcade** untuk platform bergerak yang tidak boleh ditarik gravitasi.

## Pilih halaman {#choose-a-page}

| Halaman | Gunakan saat |
| --- | --- |
| [Pergerakan Platformer](behaviour/movement/platformer) | Kamu ingin berlari menyamping, melompat, coyote time, one-way platform drop-through, dan pergantian animasi. |
| [Pergerakan Top-Down](behaviour/movement/top_down) | Kamu ingin gerak 8 arah dengan normalisasi vektor, arah kursor, virtual analog sentuh, dan animasi arah. |
| [Patroli & Gerak Dasar](behaviour/movement/basic_motion) | Kamu ingin platform bergerak, rintangan berosilasi, atau musuh yang berpatroli dan mengejar target. |

## Terkait {#related}

| Halaman | Gunakan saat |
| --- | --- |
| [Fisika & Collision](behaviour/physics_and_collision) | Kamu ingin mengatur medan padat, slope, trigger, dan hitbox spasial. |
| [Sprite Animator](components/sprite_animator) | Kamu ingin membuat klip animasi idle, walk, run, dan jump. |
| [Physics Body](components/physics_body) | Kamu ingin mengatur gravity scale, linear drag, max fall speed, floor snap, step height, dan coyote time. |
| [Script Controller](components/script_controller) | Kamu ingin memasang graph logika dan merangkai node pergerakan pada entity. |
