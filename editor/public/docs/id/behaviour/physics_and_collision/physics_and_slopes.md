---
title: "Fisika & Slope"
category: "Fisika & Collision"
description: "Atur collider kapsul, tanjakan miring, batas kemiringan, floor snap, step height, dan one-way platform untuk pergerakan medan yang mulus."
---

## Gambaran umum {#overview}

Collider kotak bersudut tajam bisa tersangkut di sambungan tile atau di dasar tanjakan. Padukan pembulatan sudut kapsul pada [Multi-Collider](components/multi_collider), geometri miring pada [Shape Renderer](components/renderers/shape_renderer), dan kontrol bawaan **Physics Body** (**Max Slope (°)**, **Floor Snap (px)**, **Step Height (px)**, **Coyote Time (s)**) untuk pergerakan yang mulus.

:::features
- **Sudut Kapsul**: Bulatkan sudut collider dengan **Corner Radius (Capsule)** agar meluncur mulus melewati sambungan tilemap dan dasar slope.
- **Tanjakan Poligon**: Gambar medan miring di **Shape Renderer** dan aktifkan **Polygon Physics** (atau gunakan **Lock to Transform Shape** untuk persegi yang diputar).
- **Batas Slope Independen**: Sesuaikan **Max Slope (°)** terlepas dari pengaturan **Align to Slope**.
- **Penguncian Rotasi Collider**: Jaga kotak fisik tetap tegak menggunakan **Lock World Rotation (Stay Upright)**.
:::

## Persyaratan {#requirements}

| Entity | Komponen Wajib |
| --- | --- |
| Entity Karakter | [Physics Body](components/physics_body) (**Platformer**), [Multi-Collider](components/multi_collider) (**Solid (Physics)**), dan graph pergerakan seperti [Pergerakan Platformer](behaviour/movement/platformer). |
| Entity Slope / Tanjakan | [Shape Renderer](components/renderers/shape_renderer) dengan poligon tertutup dan **Polygon Physics** aktif (atau collider kotak **Solid (Physics)** yang diputar). |

## Pengaturan {#setup}

:::steps
1. Di **Scene Hierarchy**, klik kanan **World Layer**, pilih **Add Entity** > **Shape**, lalu ubah namanya menjadi **Slope** (**F2**).
2. Klik **Open Shape Editor** di inspector **Shape Renderer**.
3. Tekan **G** (**Polygon Tool**) atau **S** (**Segment Tool**), gambar tanjakan, lalu tekan **Enter** (atau ketuk **Commit** di perangkat sentuh).
4. Centang **Polygon Physics** di **Shape Renderer**.
5. Di bagian **Collider** karakter, naikkan **Corner Radius (Capsule)** (misalnya `8` hingga `16`) dan centang **Lock World Rotation (Stay Upright)**.
6. Di **Physics Body**, atur **Max Slope (°)** ke `60`, **Floor Snap (px)** ke `6`, **Step Height (px)** ke `8`, dan **Coyote Time (s)** ke `0.1`. Centang **Align to Slope** jika ingin sprite ikut miring mengikuti tanjakan.
7. Klik **Play** di [Scene Viewport](interface/scene_viewport) untuk menguji naik dan turun tanjakan.
:::

## Parameter {#settings}

| Parameter | Nilai yang disarankan | Efek |
| --- | --- | --- |
| **Corner Radius (Capsule)** (Collider) | `8` hingga `16` (setengah lebar) | Membulatkan sudut agar karakter meluncur mulus di slope dan sambungan [Tilemap](components/renderers/tilemap). |
| **Lock World Rotation (Stay Upright)** (Collider) | Dicentang (`true`) | Menjaga batas collision padat tetap tegak saat sprite berputar. |
| **Max Fall Speed** (Physics Body) | `1200` | Batas kecepatan jatuh maksimum dalam piksel per detik. |
| **Floor Snap (px)** (Physics Body) | `6` | Menjaga body menempel di lantai datar atau slope saat grounded. |
| **Step Height (px)** (Physics Body) | `8` | Tinggi undakan maksimum yang otomatis dinaiki saat grounded. |
| **Coyote Time (s)** (Physics Body) | `0.1` | Jendela toleransi setelah meninggalkan tepi sebelum status grounded berakhir. |
| **Max Slope (°)** (Physics Body) | `45` hingga `60` | Kemiringan maksimum (`5`–`89°`) yang dapat didaki (independen dari **Align to Slope**). |
| **Align to Slope** / **Adapt Speed** | Opsional / `10` hingga `15` | Memutar visual entity mengikuti normal permukaan dan mengatur kecepatan interpolasinya. |

## Variasi {#variations}

| Variasi | Cara membangunnya |
| --- | --- |
| One-Way Slope atau Jembatan | Beri tag `platform` pada jembatan dan isi **oneWayTag** pada [Move and Slide](node_library/game_physics#node-moveAndSlide) dengan `platform`. |
| Permukaan Es atau Lumpur | Deteksi tag permukaan dengan [Solid Collision](node_library/game_physics#node-solidCollision) dan ubah `drag` atau `velocityX` via [Set Physics Info](node_library/game_physics#node-setPhysics). |
| Raycast Tanah & Tepi | Gunakan [Raycast 2D](node_library/game_physics#node-raycast2D) menghadap ke bawah di depan musuh untuk mendeteksi jurang. |

## Masalah umum {#common-issues}

| Masalah | Solusi |
| --- | --- |
| Karakter tersangkut di dasar tanjakan | Naikkan **Corner Radius (Capsule)** pada collider **Solid (Physics)** karakter. |
| Sprite miring lalu menancap ke lantai | Centang **Lock World Rotation (Stay Upright)** di bagian **Collider**. |
| Karakter gagal mendaki tanjakan curam | Naikkan **Max Slope (°)** di **Physics Body** melebihi sudut tanjakan. |

## Terkait {#related}

| Halaman | Gunakan saat |
| --- | --- |
| [Physics Body](components/physics_body) | Kamu ingin referensi lengkap properti Physics Body. |
| [Multi-Collider](components/multi_collider) | Kamu ingin mengatur radius kapsul, offset, dan penguncian rotasi tegak. |
| [Shape Renderer](components/renderers/shape_renderer) | Kamu ingin menggambar poligon medan atau memakai `Lock to Transform Shape`. |
| [Pergerakan Platformer](behaviour/movement/platformer) | Kamu ingin merangkai gerak, lompatan, dan animasi pada karakter. |
