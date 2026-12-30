---
title: "Fisika & Collision"
category: "Perilaku"
description: "Atur medan padat, slope, collider kapsul, zona trigger, dan query hitbox spasial di Lupis Engine."
---

## Gambaran umum {#overview}

Lupis Engine memisahkan collision fisik yang menahan laju dari deteksi overlap non-fisik agar kamu bisa membangun pergerakan medan yang mulus sekaligus sistem pertarungan responsif pada [entity](components/entities_and_prefabs) yang sama. Gabungkan [Physics Body](components/physics_body) dan [Multi-Collider](components/multi_collider) dengan node universal di [Physics & Collision](node_library/game_physics).

> [!NOTE]
> Tekan **Esc** di [Scene Viewport](interface/scene_viewport) lalu aktifkan toggle batas collider di bagian **Quick Actions** pada [Property Inspector](interface/property_inspector) untuk melihat wireframe solid, trigger, hitbox, dan hurtbox saat mengedit.

## Pilih halaman {#choose-a-page}

| Halaman | Gunakan saat |
| --- | --- |
| [Fisika & Slope](behaviour/physics_and_collision/physics_and_slopes) | Kamu ingin karakter berjalan mulus melewati sambungan tile, mendaki slope, menaiki undakan, dan melewati one-way platform. |
| [Trigger & Hitbox](behaviour/physics_and_collision/triggers_and_hitboxes) | Kamu ingin membuat item collectable, zona bahaya, checkpoint, dan pertarungan hitbox-hurtbox spasial. |

## Terkait {#related}

| Halaman | Gunakan saat |
| --- | --- |
| [Physics Body](components/physics_body) | Kamu ingin melihat seluruh properti dan mode gerak Physics Body. |
| [Multi-Collider](components/multi_collider) | Kamu ingin memasang beberapa bentuk collider pada satu entity. |
| [Pergerakan](behaviour/movement) | Kamu ingin menyiapkan kontrol platformer, top-down, atau patroli AI. |
