---
title: "Widget Interaktif"
category: "User Interface"
description: "Buat tombol klik, slider drag, toggle switch, joystick virtual analog, dan alur dialog typewriter khusus."
---

## Gambaran umum {#overview}

Widget interaktif memungkinkan pemain mengklik tombol, menyeret slider, mengaktifkan toggle switch, dan mengontrol karakter dengan joystick virtual analog multi-touch pada mouse maupun layar sentuh.

:::features
- **Tombol Responsif**: Skalakan tombol secara halus saat hover dan tekan sambil memicu event klik untuk navigasi scene atau aksi menu.
- **Slider & Toggle Switch**: Seret handle slider untuk mengatur volume audio atau balik toggle switch beranimasi untuk menu pengaturan.
- **Joystick Virtual Analog**: Jalankan thumbstick multi-touch mode **fixed** atau **floating** (`virtualAnalog`) di layer UI dengan rescaling dead-zone dan fallback mouse.
- **Dialog Typewriter Khusus**: Alirkan baris dialog memakai node universal (`logicTypewriter`, `stringFormat`, `stringSubstring`, `logicBranch`, dan `storageGet`/`storageSet`).
:::

## Persyaratan {#requirements}

| Persyaratan | Entity Target | Tujuan |
| --- | --- | --- |
| [Scene Hierarchy](interface/scene_hierarchy) | Layer UI | Menempatkan entity widget di dalam **User Interface** agar memakai [UI Transform](components/transform) screen-space. |
| [Sprite Renderer](components/renderers/sprite_renderer) atau [Shape Renderer](components/renderers/shape_renderer) | Tombol, Track, Handle & Analog | Merender batas visual untuk hit-test dan feedback status. |
| [Text Renderer](components/renderers/text_renderer) | Label & Kotak Dialog | Menampilkan label tombol, persentase slider, dan teks typewriter. |
| [Script Controller](components/script_controller) | Manajer UI atau Widget | Menjalankan [Button Scale Effect](node_library/game_animation#node-uiButtonScaleEffect), [Atomic Slider](node_library/ui_widgets#node-atomicSlider), [Switch Button Shape](node_library/ui_widgets#node-switchButtonShape), atau [Virtual Analog](node_library/ui_widgets#node-virtualAnalog). |

## Pengaturan {#setup}

:::steps
1. Buat atau pilih sebuah layer di bagian **User Interface** pada [Scene Hierarchy](interface/scene_hierarchy).
2. Tambahkan entity tombol (`UI Shape` atau `UI Image`) dengan child label [Text Renderer](components/renderers/text_renderer).
3. Di graph UI, hubungkan [On Tick](node_library/game_lifecycle#node-eventTick) ke [Button Scale Effect](node_library/game_animation#node-uiButtonScaleEffect) dan sambungkan **On Click** ke [Change Scene](node_library/game_lifecycle#node-changeScene) atau logika menu.
4. Untuk slider nilai, buat entity bar dan child handle, lalu sambungkan **On Tick** ke [Atomic Slider](node_library/ui_widgets#node-atomicSlider) dengan **Bar Entity** dan **Handler Entity**.
5. Untuk toggle pengaturan, hubungkan [Switch Button Shape](node_library/ui_widgets#node-switchButtonShape) untuk menganimasikan track dan handle saat diklik.
6. Untuk kontrol mobile, buat entity base dan knob, lalu hubungkan **On Tick** ke [Virtual Analog](node_library/ui_widgets#node-virtualAnalog) (`mode`: `fixed` atau `floating`, `maxRadius`, `deadZone`) dan baca `axisX` / `axisY` di script pergerakan pemain.
:::

## Parameter {#settings}

| Parameter | Nilai yang disarankan | Efek |
| --- | --- | --- |
| **Scale Normal / Hover / Pressed** | `1.0` / `1.1` / `0.9` | Pengali skala target untuk setiap status tombol. |
| **Lerp Speed** | `0.2` | Faktor kehalusan transisi skala tombol. |
| **Use Raycast** | `true` | Memastikan hanya entity UI teratas yang menerima event hover/klik. |
| **Min / Max / Step** (`atomicSlider`) | `0` / `100` / `1` | Rentang numerik dan kenaikan langkah saat diseret. |
| **Slide Distance / Duration** | `40` / `0.15` | Jarak geser handle (px) dan durasi transisi (s). |
| **Mode / Max Radius / Dead Zone** (`virtualAnalog`) | `fixed` / `60` / `0.1` | Mengatur penempatan tetap/mengambang, radius gerak stick, dan rescaling dead-zone dalam. |

## Variasi {#variations}

| Variasi | Konfigurasi |
| --- | --- |
| **Audio Mixer Multi-Channel** | Gunakan [Volume Slider Manager](node_library/ui_widgets#node-volumeSliderManager) dengan map entity bar, handle, dan indikator untuk **master**, **voice**, **sfx**, dan **background**. |
| **Toggle Switch Berbasis Sprite** | Gunakan [Switch Button Image](node_library/ui_widgets#node-switchButtonImage) untuk mengganti tekstur track dan handle saat aktif/nonaktif. |
| **Dialog Visual Novel & Slot Save** | Simpan baris dialog di variabel list/map, tampilkan dengan [Typewriter Effect](node_library/flow_logic#node-logicTypewriter) (line-wrapping stabil), arahkan pilihan dengan [Branch](node_library/flow_logic#node-logicBranch), dan simpan slot lewat [Storage Set](node_library/system_utilities#node-storageSet) / [Storage Get](node_library/system_utilities#node-storageGet) serta [Get Audio Position](node_library/system_utilities#node-getAudioPosition) / [Seek Audio](node_library/system_utilities#node-seekAudio). |
| **Penguncian Input Popup Modal** | Panggil [Freeze Layer Input](node_library/input_controls#node-freezeLayerInput) saat membuka popup jeda atau konfirmasi agar klik tidak menembus layer bawah. |

## Masalah umum {#common-issues}

| Masalah | Solusi |
| --- | --- |
| Klik tombol UI ikut memicu entity di belakangnya | Aktifkan **Use Raycast** pada [Button Scale Effect](node_library/game_animation#node-uiButtonScaleEffect) atau [Entity Mouse Event](node_library/input_controls#node-mouseEntityInteract), atau kunci layer bawah memakai [Freeze Layer Input](node_library/input_controls#node-freezeLayerInput). |
| Widget bergeser saat kamera bergerak | Tempatkan widget di layer **User Interface** dan atur **Anchor** pada [UI Transform](components/transform). |
| Handle [Atomic Slider](node_library/ui_widgets#node-atomicSlider) melewati tepi bar | Pastikan **Bar Entity** memiliki **Sprite Renderer** atau **Shape Renderer** dengan **Width > 0**. |
| Dua joystick virtual saling merebut sentuhan | `virtualAnalog` otomatis mengklaim ID sentuhan per instance lewat `context.input.claimTouch()` agar kontrol dual-stick tetap terpisah. |

## Terkait {#related}

| Halaman | Gunakan saat |
| --- | --- |
| [UI Dinamis & Data Binding](behaviour/ui/dynamic_ui) | Mengikat nilai slider dan status gameplay ke label teks, bar progres, dan grid item. |
| [Node Input & Controls](node_library/input_controls) | Memeriksa node pointer, multi-touch, dan pembekuan input layer. |
| [UI Widgets](node_library/ui_widgets) | Melihat referensi port lengkap untuk slider, toggle switch, virtual analog, dan grid spawner. |
