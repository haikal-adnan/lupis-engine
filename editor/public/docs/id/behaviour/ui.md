---
title: "User Interface"
category: "Perilaku"
description: "Bangun menu interaktif, slider audio, joystick virtual analog, dan overlay HUD berbasis data."
---

## Gambaran umum {#overview}

Perilaku User Interface mengubah layer screen-space, shape, sprite, dan teks menjadi menu interaktif, HUD, kontrol sentuh, serta grid berbasis data.

:::features
- **Kontrol Interaktif**: Buat tombol beranimasi, slider audio, toggle switch, dan joystick virtual analog multi-touch.
- **HUD & Grid Berbasis Data**: Ikat variabel langsung ke label teks, perbarui bar pengisian (`uiBarSetFill` atau `tweenFillAmount`), dan isi grid inventaris dari template prefab.
:::

## Pilih halaman {#choose-a-page}

| Halaman | Gunakan saat |
| --- | --- |
| [Widget Interaktif](behaviour/ui/interactive_widgets) | Membuat tombol yang bisa diklik, slider volume, toggle switch, virtual analog, dan alur dialog typewriter khusus. |
| [UI Dinamis & Data Binding](behaviour/ui/dynamic_ui) | Mengikat variabel game ke teks HUD, menganimasikan fill bar, dan men-spawn grid inventaris berbasis data. |

## Terkait {#related}

| Halaman | Gunakan saat |
| --- | --- |
| [Text Renderer](components/renderers/text_renderer) | Mengatur font, ukuran, perataan, dan binding variabel pada label UI. |
| [Scene Hierarchy](interface/scene_hierarchy) | Membuat layer UI screen-space agar elemen HUD tetap menempel di layar. |
| [UI Widgets](node_library/ui_widgets) | Menjelajahi seluruh node widget UI, slider, switch, virtual analog, dan grid spawner. |
