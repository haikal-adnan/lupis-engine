---
title: "Trigger & Hitbox"
category: "Fisika & Collision"
description: "Deteksi overlap non-fisik, kumpulkan item, dan bangun hitbox jarak dekat atau radius menggunakan node spasial universal."
---

## Gambaran umum {#overview}

Trigger dan hitbox mendeteksi overlap tanpa menghalangi pergerakan untuk checkpoint, item collectable, bahaya, serta pertarungan jarak dekat maupun proyektil memakai [Trigger Zone](node_library/game_physics#node-triggerZone), [Overlap Area](node_library/game_physics#node-overlapArea), [Find Entities In Radius](node_library/game_physics#node-findEntitiesInRadius), [Manage Collider](node_library/game_physics#node-manageCollider), dan [Apply Impulse](node_library/game_physics#node-applyImpulse).

:::features
- **Zona Trigger Berbasis Event**: Memicu `onEnter`, `onStay`, dan `onExit` saat entity bertag melintasi volume trigger.
- **Query Spasial Kotak & Lingkaran**: Jalankan `Overlap Area` dan `Find Entities In Radius` pada spatial hash grid 2D untuk serangan dan sensor akurat.
- **Collider Dinamis & Recoil**: Aktifkan atau ubah ukuran shape berdasarkan **Script ID** lewat `Manage Collider` dan dorong target memakai `Apply Impulse`.
:::

## Persyaratan {#requirements}

| Persyaratan | Entity Target | Tujuan |
| --- | --- | --- |
| [Multi-Collider](components/multi_collider) | Zona Trigger & Pickup | Mendefinisikan volume overlap dengan **Type** **Trigger (Zone)**, **Hitbox (Attack)**, atau **Hurtbox (Damage Zone)**. |
| [Physics Body](components/physics_body) | Pemain & Musuh | Menggerakkan aktor dan menerima dorongan dari `Apply Impulse`. |
| [Sprite Animator](components/sprite_animator) | Aktor | Memutar klip serangan dan memicu event [On Animation Frame](node_library/game_animation#node-onAnimationFrame). |
| [Script Controller](components/script_controller) | Zona, Pickup, atau Aktor | Menjalankan `Trigger Zone`, `Overlap Area`, `Find Entities In Radius`, atau `Manage Collider`. |

## Pengaturan {#setup}

:::steps
1. Buat entity checkpoint atau item collectable lalu pasang **Collider** ([Multi-Collider](components/multi_collider)) bertipe **Trigger (Zone)**.
2. Beri tag `player` pada entity pemain di bagian **Object** pada [Property Inspector](interface/property_inspector).
3. Pada graph trigger, jalankan [Trigger Zone](node_library/game_physics#node-triggerZone) setiap tick (`Target Tag`: `player`).
4. Hubungkan **On Enter** ke logika hadiah ([Set Variable](node_library/system_utilities#node-variableSet), [Play Audio](node_library/system_utilities#node-playAudio), [Destroy Entity](node_library/game_entity#node-entityDestroy)) atau penyimpanan checkpoint ([Storage Set](node_library/system_utilities#node-storageSet)).
5. Untuk serangan jarak dekat, dengarkan [On Key](node_library/input_controls#node-eventOnKey) (misalnya `j`), putar animasi lewat [Play Animation](node_library/game_animation#node-playAnimation), lalu saat frame aktif ([On Animation Frame](node_library/game_animation#node-onAnimationFrame)) jalankan [Overlap Area](node_library/game_physics#node-overlapArea) (`filterTag`: `enemy`) atau aktifkan shape **Hitbox (Attack)** dengan [Manage Collider](node_library/game_physics#node-manageCollider).
6. Untuk tiap target yang terkena, picu [Apply Impulse](node_library/game_physics#node-applyImpulse) untuk mendorong musuh dan perbarui variabel HP.
:::

## Parameter {#settings}

| Parameter | Nilai yang disarankan | Efek |
| --- | --- | --- |
| **Target Tag / filterTag** | `player` / `enemy` | Menyaring hasil overlap hanya untuk entity bertag cocok. |
| **Cooldown serangan** | `0.25s` hingga `0.35s` | Terapkan lewat modifier execution wire **Cooldown** atau [Cooldown](node_library/flow_logic#node-logicCooldown). |
| **Auto Flip with Facing / flipX** (Collider) | Dicentang (`true`) | Membalik offset shape hitbox otomatis saat `Transform.flipX` berubah. |

## Variasi {#variations}

| Variasi | Konfigurasi |
| --- | --- |
| **Peti atau Pintu Interaksi** | Di dalam `onStay` milik `Trigger Zone`, periksa [Get Key State](node_library/input_controls#node-getKeyState) (`e`, `justPressed`) sebelum membuka peti atau dialog. |
| **Ledakan / AoE Radial** | Panggil [Find Entities In Radius](node_library/game_physics#node-findEntitiesInRadius) untuk mendapatkan semua entity bertag dalam radius ledakan. |
| **Hit Stop & Screen Shake** | Picu [Shake Transform](node_library/game_animation#node-actionShakeTransform) saat `Overlap Area` mengenai target. |

## Masalah umum {#common-issues}

| Masalah | Solusi |
| --- | --- |
| Pemain memantul dari koin atau zona trigger | Ubah **Multi-Collider > Type** menjadi **Trigger (Zone)**. |
| `Trigger Zone` tidak pernah memicu **On Enter** | Pastikan tag entity yang masuk cocok dengan **Target Tag** dan kedua collider aktif. |
| Hitbox serangan muncul di sisi yang salah | Biarkan **Auto Flip with Facing / flipX** aktif pada collider hitbox dan balik arah aktor memakai `Transform.flipX`. |

## Terkait {#related}

| Halaman | Gunakan saat |
| --- | --- |
| [Fisika & Slope](behaviour/physics_and_collision/physics_and_slopes) | Mengatur collision padat, slope, dan one-way platform. |
| [Pergerakan Platformer](behaviour/movement/platformer) | Menghubungkan gerak horizontal, lompatan, dan `Transform.flipX`. |
| [Multi-Collider](components/multi_collider) | Mengatur peran collider, zona trigger, dan batas shape. |
| [Overview & Architecture](node_library/overview) | Menjelajahi seluruh node spasial dan fisika di `game_physics`. |
