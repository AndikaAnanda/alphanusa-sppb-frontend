# Skema DB & Kontrak API — PO, Vendor, Pendapatan

**Dokumen ini adalah permintaan kerja untuk tim backend.** Semua tabel dan
endpoint di sini belum ada. Aturan bisnis di baliknya ada di
[`prd.md`](prd.md).

Konvensi mengikuti tabel yang sudah ada di database (SQLite + GORM): setiap
tabel punya `id integer PRIMARY KEY AUTOINCREMENT`, `created_at`, `updated_at`,
`deleted_at` (soft delete), dan foreign key `ON DELETE CASCADE`.

---

## 1. Tabel baru

### `vendors`

```sql
CREATE TABLE `vendors` (
  `id`         integer PRIMARY KEY AUTOINCREMENT,
  `created_at` datetime, `updated_at` datetime, `deleted_at` datetime,
  `nama`       text NOT NULL,
  `npwp`       text,
  `alamat`     text,
  `telepon`    text,
  `email`      text,
  `pic`        text,                       -- nama orang yang dihubungi
  `catatan`    text,
  `aktif`      boolean NOT NULL DEFAULT 1  -- nonaktifkan, jangan hard delete
);
```

### `purchase_orders`

```sql
CREATE TABLE `purchase_orders` (
  `id`             integer PRIMARY KEY AUTOINCREMENT,
  `created_at`     datetime, `updated_at` datetime, `deleted_at` datetime,
  `kode`           text NOT NULL,              -- PO-2026-000001, unik
  `request_id`     integer NOT NULL,
  `vendor_id`      integer NOT NULL,
  `tanggal`        datetime,
  `status`         varchar(20) DEFAULT 'aktif',   -- aktif | batal
  `alasan_batal`   text,
  `dibatalkan_pada` datetime,

  -- snapshot vendor saat PO terbit (lihat catatan 3)
  `vendor_nama`    text,
  `vendor_alamat`  text,
  `vendor_npwp`    text,

  -- komponen biaya
  `subtotal`       decimal(18,2),   -- jumlah subtotal semua baris
  `diskon`         decimal(18,2) DEFAULT 0,
  `ppn_persen`     decimal(5,2)  DEFAULT 0,
  `biaya_lain`     decimal(18,2) DEFAULT 0,   -- ongkir dll
  `total`          decimal(18,2),

  `catatan`        text,
  `dibuat_oleh`    text,           -- nama admin, dari bearer token
  CONSTRAINT `fk_requests_purchase_orders`
    FOREIGN KEY (`request_id`) REFERENCES `requests`(`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_vendors_purchase_orders`
    FOREIGN KEY (`vendor_id`)  REFERENCES `vendors`(`id`)
);
```

Rumus total: `total = (subtotal − diskon) × (1 + ppn_persen/100) + biaya_lain`.
Dihitung dan disimpan backend saat PO dibuat.

### `purchase_order_items`

Baris PO adalah **line item penuh**, bukan sekadar tabel penghubung — karena
harus menyimpan salinan harga.

```sql
CREATE TABLE `purchase_order_items` (
  `id`                integer PRIMARY KEY AUTOINCREMENT,
  `created_at`        datetime, `updated_at` datetime, `deleted_at` datetime,
  `purchase_order_id` integer NOT NULL,
  `request_item_id`   integer NOT NULL,   -- asal barang, untuk pelacakan
  `nama`              text NOT NULL,      -- snapshot
  `spesifikasi`       text,               -- snapshot
  `qty`               decimal(18,2),      -- lihat catatan 4
  `satuan`            text,               -- snapshot
  `harga_satuan`      decimal(18,2),      -- snapshot
  `subtotal`          decimal(18,2),      -- qty × harga_satuan
  CONSTRAINT `fk_po_items` FOREIGN KEY (`purchase_order_id`)
    REFERENCES `purchase_orders`(`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_request_items_po_items` FOREIGN KEY (`request_item_id`)
    REFERENCES `request_items`(`id`) ON DELETE CASCADE
);
```

### `projects`

```sql
CREATE TABLE `projects` (
  `id`              integer PRIMARY KEY AUTOINCREMENT,
  `created_at`      datetime, `updated_at` datetime, `deleted_at` datetime,
  `kode`            text NOT NULL,               -- PRJ-2026-000001, unik
  `nama`            text NOT NULL,
  `klien`           text,
  `nilai_kontrak`   decimal(18,2),
  `termin`          integer NOT NULL DEFAULT 0,  -- 0 | 25 | 50 | 75 | 100
  `status`          varchar(20) DEFAULT 'aktif', -- aktif | selesai | batal
  `tanggal_mulai`   datetime,
  `tanggal_selesai` datetime,
  `catatan`         text
);
```

`status` disimpan eksplisit, tidak disimpulkan dari `termin < 100` — proyek
bisa dibatalkan di tengah jalan, dan itu berbeda dari "belum selesai".

### `project_histories`

Meniru tabel `histories` yang sudah ada untuk pengajuan.

```sql
CREATE TABLE `project_histories` (
  `id`         integer PRIMARY KEY AUTOINCREMENT,
  `created_at` datetime, `updated_at` datetime, `deleted_at` datetime,
  `project_id` integer NOT NULL,
  `termin`     integer,
  `oleh`       text,      -- dari bearer token
  `catatan`    text,
  CONSTRAINT `fk_projects_histories` FOREIGN KEY (`project_id`)
    REFERENCES `projects`(`id`) ON DELETE CASCADE
);
```

### `invoices`

```sql
CREATE TABLE `invoices` (
  `id`                    integer PRIMARY KEY AUTOINCREMENT,
  `created_at`            datetime, `updated_at` datetime, `deleted_at` datetime,
  `project_id`            integer NOT NULL,
  `nomor`                 text NOT NULL,        -- INV-2026-000001, unik
  `termin`                integer,              -- termin yang ditagih
  `nilai`                 decimal(18,2),
  `nilai_kontrak_snapshot` decimal(18,2),       -- lihat catatan 5
  `tanggal_terbit`        datetime,
  `jatuh_tempo`           datetime,
  `status`                varchar(20) DEFAULT 'belum_dibayar',
                                                -- belum_dibayar | dibayar | batal
  `tanggal_bayar`         datetime,
  `catatan`               text,
  CONSTRAINT `fk_projects_invoices` FOREIGN KEY (`project_id`)
    REFERENCES `projects`(`id`) ON DELETE CASCADE
);
```

---

## 2. Perubahan pada yang sudah ada

`GET /dashboard` bertambah lima field (tipe number semua):

```jsonc
{
	// … field yang sudah ada …
	"pendapatan_terealisasi": 125000000, // SUM(invoices.nilai) status=dibayar
	"piutang": 45000000, // SUM status=belum_dibayar, KECUALIKAN batal
	"piutang_jatuh_tempo": 10000000, // subset piutang, jatuh_tempo < hari ini
	"nilai_kontrak_aktif": 300000000, // SUM(projects.nilai_kontrak) status=aktif
	"proyek_aktif": 4
}
```

Tidak ada perubahan skema pada tabel `requests` / `request_items`.

---

## 3. Lima catatan implementasi

### 1. Otorisasi — jangan hanya mengandalkan UI

| Endpoint                                                         | Akses                                                |
| ---------------------------------------------------------------- | ---------------------------------------------------- |
| `GET /dashboard`                                                 | **semua peran** (agregat saja, tanpa rincian proyek) |
| `/vendors/*`, `/purchase-orders/*`, `/projects/*`, `/invoices/*` | **admin-only**                                       |

Frontend menyembunyikan tab untuk pemohon, tapi itu bukan pengamanan — tanpa
gate di server, pemohon tetap bisa membaca seluruh data pendapatan lewat
endpoint list.

### 2. Penomoran dokumen

`PO-2026-000001`, `INV-2026-000001`, `PRJ-2026-000001` **jangan** diturunkan
dari `COUNT(*)`. Dokumen yang dibatalkan atau soft-deleted membuat hitungan
mundur dan nomor bertabrakan. Pakai `MAX+1` **di dalam transaksi** dan pasang
**unique index** pada kolom nomornya sebagai jaring pengaman.

### 3. Snapshot itu wajib, bukan opsional

Harga barang (`request_items.harga_satuan`) **masih bisa diubah admin** saat
pengajuan berstatus `diproses` — endpoint `PATCH /requests/:id/items/:itemId`
memang aktif di status itu. Data vendor juga bisa diedit kapan saja.

Tanpa salinan, PO yang sudah dicetak dan dikirim ke vendor diam-diam berbeda
dari yang tersimpan di sistem, dan tidak ada yang tahu. Karena itu
`purchase_orders` menyimpan salinan identitas vendor dan
`purchase_order_items` menyimpan salinan nama/spesifikasi/satuan/harga.

**Pertahanan tambahan yang disarankan:** tolak `PATCH` harga/qty pada barang
yang sudah masuk PO aktif dengan `409`. Kalau ini terlalu jauh untuk sekarang,
minimal salinannya harus ada — frontend akan menampilkan peringatan selisih.

### 4. Constraint "satu barang satu PO aktif"

Aturan PO-2 tidak bisa ditegakkan dengan unique index biasa, karena baris yang
soft-deleted dan PO berstatus `batal` masih ada di tabel. Perlu **partial
unique index**:

```sql
CREATE UNIQUE INDEX `idx_po_items_request_item_aktif`
  ON `purchase_order_items`(`request_item_id`)
  WHERE `deleted_at` IS NULL;
```

GORM `AutoMigrate` tidak menghasilkan index parsial — tulis sebagai migrasi
manual. Validasi tetap perlu dilakukan di handler juga (di dalam transaksi),
karena index ini tidak melihat `purchase_orders.status`.

Kolom `qty` di baris PO sengaja disiapkan meski UI ronde ini selalu
memindahkan barang secara utuh. Kalau nanti satu barang perlu dipecah ke dua
vendor, kolomnya sudah ada — tinggal ganti index parsial di atas dengan
validasi `SUM(qty) ≤ request_items.qty` di handler.

### 5. Nilai invoice

Default terhitung, tersimpan, boleh ditimpa:

```
nilai = nilai_kontrak × (termin_baru − termin_sebelumnya) / 100
```

Disimpan sebagai angka, bukan dihitung ulang saat dibaca — kalau nilai kontrak
berubah karena addendum, invoice lama tidak boleh ikut berubah. Itu juga
alasan `nilai_kontrak_snapshot` ada.

Validasi backend: `SUM(nilai)` invoice non-batal dalam satu proyek **tidak
boleh melebihi** `nilai_kontrak` (aturan IN-5).

---

## 4. Endpoint

Amplop respons mengikuti yang sudah dipakai: daftar `{ "data": [...] }`,
mutasi `{ "message": "..." }`, detail `{ "data": {...} }`.

### Vendor

| Method  | Path            | Body                                                       | Keterangan                                                 |
| ------- | --------------- | ---------------------------------------------------------- | ---------------------------------------------------------- |
| `GET`   | `/vendors`      | —                                                          | Query opsional `?aktif=true` untuk pilihan saat membuat PO |
| `POST`  | `/vendors`      | `{nama, npwp?, alamat?, telepon?, email?, pic?, catatan?}` |                                                            |
| `PUT`   | `/vendors/{id}` | sama                                                       |                                                            |
| `PATCH` | `/vendors/{id}` | `{aktif: false}`                                           | Nonaktifkan — menggantikan hard delete                     |

### Purchase Order

| Method  | Path                             | Body                                                                                     | Keterangan                                                                                                                                                                 |
| ------- | -------------------------------- | ---------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET`   | `/requests/{id}/purchase-orders` | —                                                                                        | Semua PO milik satu pengajuan, beserta barisnya. **Harus tetap bisa diakses setelah status `diterima`** — aturan `400 Request can't be changed` hanya berlaku untuk mutasi |
| `POST`  | `/requests/{id}/purchase-orders` | `{vendor_id, item_ids: string[], ppn_persen?, diskon?, biaya_lain?, tanggal?, catatan?}` | Hanya saat status `diproses`. Backend mengambil salinan data dari `request_items` yang disebut, menghitung subtotal & total, membuat nomor                                 |
| `GET`   | `/purchase-orders/{id}`          | —                                                                                        | Untuk halaman cetak                                                                                                                                                        |
| `PATCH` | `/purchase-orders/{id}/batal`    | `{alasan_batal}`                                                                         | Membebaskan barangnya untuk masuk PO baru                                                                                                                                  |

`item_ids` dikirim sebagai **array string**, mengikuti pelajaran dari bug
`/request-batch` (angka membuat `BodyParser` gagal diam-diam).

### Proyek

| Method  | Path                    | Body                                                                                                 |
| ------- | ----------------------- | ---------------------------------------------------------------------------------------------------- |
| `GET`   | `/projects`             | — (mendukung paginasi `page`/`limit` seperti `/requests`)                                            |
| `GET`   | `/projects/{id}`        | — (termasuk `Histories` dan `Invoices`)                                                              |
| `POST`  | `/projects`             | `{nama, klien?, nilai_kontrak, tanggal_mulai?, tanggal_selesai?, catatan?}`                          |
| `PUT`   | `/projects/{id}`        | sama                                                                                                 |
| `PATCH` | `/projects/{id}/termin` | `{termin, catatan?}` — tolak kalau lebih kecil dari termin sekarang; tulis baris `project_histories` |
| `PATCH` | `/projects/{id}/status` | `{status, catatan?}`                                                                                 |

### Invoice

| Method  | Path                      | Body                                                      |
| ------- | ------------------------- | --------------------------------------------------------- |
| `GET`   | `/projects/{id}/invoices` | —                                                         |
| `POST`  | `/projects/{id}/invoices` | `{termin, nilai, tanggal_terbit, jatuh_tempo?, catatan?}` |
| `PATCH` | `/invoices/{id}/bayar`    | `{tanggal_bayar}`                                         |
| `PATCH` | `/invoices/{id}/batal`    | `{catatan?}`                                              |

---

## 5. Checklist penerimaan

Backend dianggap siap kalau semua ini lolos:

- [ ] `POST /requests/{id}/purchase-orders` ditolak saat status **bukan** `diproses`
- [ ] Barang yang sudah masuk PO aktif **tidak bisa** dimasukkan ke PO kedua
- [ ] Setelah PO terbit, mengubah harga barang di pengajuan **tidak mengubah** angka di PO
- [ ] `GET /requests/{id}/purchase-orders` tetap jalan saat status `diterima`
- [ ] Membatalkan PO membebaskan barangnya untuk masuk PO baru
- [ ] Total PO = `(subtotal − diskon) × (1 + ppn/100) + biaya_lain`
- [ ] `PATCH /projects/{id}/termin` menolak nilai yang lebih kecil dari termin sekarang
- [ ] Setiap perubahan termin menambah satu baris `project_histories`
- [ ] Invoice melebihi sisa nilai kontrak ditolak
- [ ] Invoice `batal` tidak ikut terhitung di piutang dashboard
- [ ] Nomor PO/invoice tetap unik setelah ada dokumen yang dibatalkan
- [ ] Akun **pemohon** ditolak di `/vendors`, `/projects`, `/invoices`,
      `/purchase-orders`, tapi tetap bisa `GET /dashboard`
- [ ] Dua kali operasi tulis berturut-turut tanpa restart tetap berhasil, dan
      tidak ada file `database.sql-journal` yang tertinggal
