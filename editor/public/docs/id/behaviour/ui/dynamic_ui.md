---
title: "UI Dinamis & Data Binding"
category: "User Interface"
description: "Ikat variabel game ke teks HUD, perbarui fill bar, dan spawn grid inventaris berbasis data."
---

## Gambaran umum {#overview}

UI dinamis dan data binding menjaga label HUD, health bar, dan grid inventaris tetap tersinkronisasi dengan variabel serta koleksi gameplay.

:::features
- **Interpolasi Teks Langsung**: Ikat variabel lokal/global ke label teks memakai `String Format` atau format binding variabel `{value}`.
- **Fill Bar Shape & Sprite**: Perbarui bar progres berbasis shape secara instan lewat `UI Bar Set Fill` atau animasikan bar sprite dengan `Fill Amount`.
- **Spawn Grid Prefab**: Instansiasi baris dan kolom slot item dari prefab dan ikat elemen child-nya ke array data.
:::

## Persyaratan {#requirements}

| Persyaratan | Entity Target | Tujuan |
| --- | --- | --- |
| [Text Renderer](components/renderers/text_renderer) | Label HUD & Keterangan Slot | Menampilkan string terformat, counter skor, dan token variabel. |
| [Sprite Renderer](components/renderers/sprite_renderer) atau [Shape Renderer](components/renderers/shape_renderer) | Health Bar & Ikon Item | Merender bar sprite (`tweenFillAmount`) atau bar vektor shape (`uiBarSetFill`). |
| [Variabel & Koleksi](visual_scripting/variables_and_collections) | Graph Logika atau State Global | Menyimpan statistik pemain, skor, dan map inventaris. |
| [Entity & Prefab](components/entities_and_prefabs) | Prefab Slot | Menyediakan prefab slot UI untuk di-spawn oleh [UI Grid Spawner](node_library/ui_widgets#node-uiGridSpawner). |

## Pengaturan {#setup}

:::steps
1. Di graph HUD, gunakan [Format String](node_library/system_utilities#node-stringFormat) (misalnya **Score: {score}** atau **HP: {hp}/{maxHp}**) atau ikat variabel langsung ke **Set Text** dengan format `{value}`.
2. Hubungkan hasilnya ke input **Text** pada [Set Text](node_library/game_renderer#node-setText) untuk label HUD target.
3. Untuk health bar sprite, hitung `(hp / maxHp) * 100` lalu kirim ke [Fill Amount](node_library/game_animation#node-tweenFillAmount). Untuk bar shape, gunakan [UI Bar Set Fill](node_library/game_renderer#node-uiBarSetFill) (atau [Shape Draw Rect Batch](node_library/game_renderer#node-shapeDrawRectBatch) untuk bar bersegmen/pip).
4. Untuk grid inventaris, rancang prefab slot dengan child bernama **Icon** dan **Count**.
5. Rangkai [UI Grid Spawner](node_library/ui_widgets#node-uiGridSpawner) dengan **Prefab Name** dan **Data List**, lalu hubungkan **On Spawn Item** ke [UI Prefab Data Binder](node_library/ui_widgets#node-uiPrefabBinder) dengan **Spawned Entity**, **Item Data**, dan **Item Index**.
:::

## Parameter {#settings}

| Parameter | Nilai yang disarankan | Efek |
| --- | --- | --- |
| **Fill %** | `0` hingga `100` | Persentase tampak untuk bar sprite (`tweenFillAmount`) atau shape (`uiBarSetFill`). |
| **Duration (Fill Amount)** | `0.25` | Durasi animasi tween dalam detik untuk perubahan bar sprite. |
| **Total Count & Columns** | `15` / `5` | Jumlah total sel grid dan kolom per baris. |
| **Spacing X & Spacing Y** | `120` / `120` | Jarak piksel antar pusat sel grid. |
| **Bindings (Data Binder)** | Map child-ke-properti | Memetakan nama child (atau **$self**) ke properti (**text**, **sprite**, **color**, **alpha**, **visible**) dan key data. |

## Variasi {#variations}

| Variasi | Konfigurasi |
| --- | --- |
| **Injeksi Layer HUD Reusable** | Rancang HUD atau menu jeda di scene UI terpisah lalu muat saat runtime dengan [Inject Layer](node_library/game_lifecycle#node-injectLayer). |
| **Filter & Sortir Inventaris** | Olah list data memakai [List Filter By Field](node_library/data_collections#node-listFilterByField) dan [List Sort By Field](node_library/data_collections#node-listSortByField) sebelum di-spawn. |
| **Update Tema atau Opasitas Massal** | Teruskan **Spawned Entities** dari [UI Grid Spawner](node_library/ui_widgets#node-uiGridSpawner) ke [Batch Set Properties](node_library/game_renderer#node-batchSet) untuk mewarnai atau memudarkan semua slot sekaligus. |

## Masalah umum {#common-issues}

| Masalah | Solusi |
| --- | --- |
| [Fill Amount](node_library/game_animation#node-tweenFillAmount) meregang alih-alih terpotong | Gunakan **Sprite Renderer** bertekstur untuk `tweenFillAmount`, atau gunakan [UI Bar Set Fill](node_library/game_renderer#node-uiBarSetFill) untuk bar shape. |
| [UI Prefab Data Binder](node_library/ui_widgets#node-uiPrefabBinder) menghasilkan nol binding | Pastikan nama child entity di **Bindings** sama persis dengan nama di dalam hierarki prefab. |
| Item grid muncul di belakang latar panel | Atur **Layer ID** pada [UI Grid Spawner](node_library/ui_widgets#node-uiGridSpawner) ke layer UI atau jadikan panel sebagai **Parent Entity**. |
| [Format String](node_library/system_utilities#node-stringFormat) membiarkan `{token}` tidak berubah | Pastikan nama variabel ada di **Custom Map**, port template, atau state global. |

## Terkait {#related}

| Halaman | Gunakan saat |
| --- | --- |
| [Widget Interaktif](behaviour/ui/interactive_widgets) | Menambahkan interaksi klik, hover, slider, switch, dan virtual analog. |
| [Text Renderer](components/renderers/text_renderer) | Melihat properti inspector untuk pengaturan font. |
| [Variabel & Koleksi](visual_scripting/variables_and_collections) | Menyusun list, map, dan variabel global persisten untuk UI. |
| [UI Widgets](node_library/ui_widgets) | Memeriksa detail port UI Grid Spawner dan UI Prefab Data Binder. |
