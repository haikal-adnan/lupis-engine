---
title: "Mulai Cepat"
category: "Memulai"
description: "Buat proyek pertamamu, tempatkan pemain dan lantai di dalam scene, hubungkan node pergerakan universal, dan uji game dalam kurang dari lima menit."
---

## Gambaran umum {#overview}

Panduan ini membantumu membangun scene 2D yang bisa dimainkan dari awal. Dalam beberapa menit, kamu akan membuat proyek, menambahkan entity fisik, menghubungkan node pergerakan universal, dan menguji karakter di viewport.

:::features
- **Buat Proyek**: Inisialisasi workspace game baru dari dashboard **My Projects**.
- **Bangun Scene**: Tempatkan lantai padat dan entity pemain aktif di viewport.
- **Hubungkan Pergerakan**: Sambungkan **On Tick** (atau **Exec In: On Tick**) dengan **Calculate Axis 2D** dan **Move and Slide** untuk kontrol keyboard langsung.
- **Play dan Simpan**: Jalankan simulasi langsung di editor dan simpan proyek ke penyimpanan lokal.
:::

## Buat proyek {#create-a-project}

Mulai dari **Dashboard** (**My Projects**) untuk membuat proyek baru.

:::steps
1. Di halaman **My Projects**, klik **New** di samping judul (atau klik **Create First Project** jika daftar proyek masih kosong).
2. Di dialog **New Project**, isi **Project Name** seperti **My First Game** dan **Description** opsional.
3. Klik **Create**. Editor akan membuka proyek barumu di workspace [Gambaran Umum Editor](interface/editor_overview).
:::

## Tempatkan entity di dalam scene {#place-entities-in-the-scene}

Buat lantai padat dan karakter pemain menggunakan [Scene Hierarchy](interface/scene_hierarchy), [Scene Viewport](interface/scene_viewport), dan [Property Inspector](interface/property_inspector).

:::steps
1. Di **Scene Hierarchy** sebelah kiri, temukan **World Layer** di bawah **World**. Klik kanan **World Layer**, pilih **Add Entity** > **Shape**, lalu ubah namanya menjadi **Ground** (**F2**).
2. Saat **Ground** terpilih, atur **Size** ke **800 x 40** di **Transform** dan posisikan di bagian bawah tampilan kamera.
3. Klik **Add Component...** > **Collider** ([Multi-Collider](components/multi_collider)) dan pastikan **Type** bernilai **Solid (Physics)**.
4. Buat satu entity **Shape** lagi, ubah namanya menjadi **Player**, dan posisikan tepat di atas **Ground**.
5. Tambahkan [Physics Body](components/physics_body) (**Motion Mode**: **Platformer (Side-Scroll)**) dan **Collider** (**Solid (Physics)**, centang **Lock World Rotation (Stay Upright)**) pada **Player**.
:::

## Tambahkan logika pergerakan {#add-movement-logic}

Pasang visual script pada **Player** memakai node Blueprint universal.

:::steps
1. Pilih **Player** dan tambahkan [Script Controller](components/script_controller) lewat **Add Component...**.
2. Di bottom dock, buka tab **Scripts**, klik **+**, beri nama **PlayerMovement**, lalu klik **Create**.
3. Klik kanan `PlayerMovement` lalu pilih **Add to Player**, kemudian klik dua kali untuk membuka editor graph ([Konsep Graph & Node](visual_scripting/graph_concepts)).
4. Tambahkan [On Tick](node_library/game_lifecycle#node-eventTick), [Calculate Axis 2D](node_library/input_controls#node-calculateAxis2d), dan [Move and Slide](node_library/game_physics#node-moveAndSlide) (atau atur **Exec In** pada **Move and Slide** ke **On Tick** langsung di inspector).
5. Hubungkan **execOut** dari **On Tick** -> **Calculate Axis 2D** -> **Move and Slide**.
6. Tarik data wire dari **axisX** pada **Calculate Axis 2D** ke **velocityX** pada **Move and Slide**, klik wire tersebut, lalu tambahkan modifier **Multiply (x)** bernilai **260**.
7. Untuk melompat, tambahkan [On Key](node_library/input_controls#node-eventOnKey) dengan tombol `space` (`pressed`), periksa `isGrounded` dari [Get Physics Info](node_library/game_physics#node-getPhysics) menggunakan [Branch](node_library/flow_logic#node-logicBranch), lalu panggil [Apply Impulse](node_library/game_physics#node-applyImpulse) dengan impuls Y negatif (misalnya `-520`).
:::

## Play dan simpan {#play-and-save}

Uji scene langsung di viewport dan simpan perubahanmu.

:::steps
1. Klik **Play** di top bar. **Player** akan jatuh ke atas **Ground**.
2. Tekan **A** dan **D** (atau panah **Kiri** / **Kanan**) untuk bergerak, dan tekan **Space** untuk melompat.
3. Klik **Stop** untuk kembali ke mode edit, lalu tekan **Ctrl + S** untuk menyimpan proyek.
:::

:::shortcuts
- `Ctrl` + `S`: Simpan proyek
- `Ctrl` + `Z`: Undo aksi terakhir
- `Space` + `Left Click`: Geser Scene Viewport
- `Scroll`: Zoom Scene Viewport
:::

> [!TIP]
> Perhatikan titik status di top bar: hijau berarti tersimpan, merah berarti ada perubahan yang belum disimpan.

## Terkait {#related}

| Halaman | Gunakan saat |
| --- | --- |
| [Pergerakan Platformer](behaviour/movement/platformer) | Kamu ingin menambahkan animasi sprite, one-way platform, coyote time, dan slope. |
| [Pergerakan Top-Down](behaviour/movement/top_down) | Kamu ingin membangun gerak 8 arah lengkap dengan dukungan virtual analog sentuh. |
| [Proyek & Ekspor](getting_started/project_and_export) | Kamu ingin mengatur resolusi kanvas, profil resource, atau mengekspor game. |
| [Referensi Shortcut](interface/shortcuts) | Kamu ingin melihat daftar lengkap shortcut untuk setiap panel editor. |
