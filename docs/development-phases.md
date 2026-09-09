# Fase Pengembangan — PO, Vendor, dan Pendapatan

Urutan kerja beserta ketergantungannya ke backend. Rancangan teknisnya ada di
[`db-schema.md`](db-schema.md).

## Kendala yang membentuk urutan ini

**Seluruh fitur di dokumen ini menunggu endpoint yang belum ada**, dan backend
dikerjakan tim lain (binary terkompilasi, tanpa source di repo ini). Pengalaman
ronde fitur sebelumnya: kontrak API berubah di tengah jalan, dan beberapa kali
endpoint yang dikabarkan "sudah jadi" ternyata belum berperilaku sesuai
harapan.

Dua aturan kerja yang mengikuti dari situ:

1. **Jangan membangun UI untuk endpoint yang belum diverifikasi.** Tombol yang
   diam-diam 404 lebih buruk daripada tombol yang belum ada.
2. **Verifikasi ke server yang jalan sebelum menulis kode**, bukan berdasarkan
   kabar di chat. Cek daftar penerimaan di akhir `db-schema.md`.

Fase disusun agar bagian paling berisiko dikerjakan paling akhir, dan agar ada
pekerjaan frontend yang bisa jalan tanpa menunggu siapa pun.

---

## Fase 0 — Fondasi (tanpa backend, bisa mulai kapan saja)

Semua ini pasti terpakai apa pun jadwal backend, dan tidak ada satu pun yang
memanggil API.

| Pekerjaan                                                                                                                              | File                                                                         |
| -------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| Tipe domain: `Vendor`, `PurchaseOrder`, `PurchaseOrderItem`, `Project`, `Invoice`, `TerminKey`, dan tambahan field di `DashboardStats` | `src/lib/types.ts`                                                           |
| Konstanta domain: label + kelas warna untuk termin, status invoice, status PO, status proyek                                           | `src/lib/config/revenue.ts` (baru, meniru `config/workflow.ts`)              |
| Skema validasi: `vendorSchema`, `projectSchema`, `invoiceSchema`, `poSchema`                                                           | `src/lib/schema.ts`                                                          |
| Modul API (fungsi saja, belum dipakai UI)                                                                                              | `src/lib/api/vendors.ts`, `purchase-orders.ts`, `projects.ts`, `invoices.ts` |
| Aturan cetak `@media print`                                                                                                            | `src/app.css`                                                                |

Catatan: belum ada preseden cetak di repo ini (`window.print` / `@media print`
= nol hasil), jadi aturan cetak dibangun dari nol di fase ini supaya Fase 3
tidak tersendat.

**Selesai kalau:** `bun run check` lolos 0 error dengan semua tipe dan modul
API terdefinisi, walau belum ada halaman yang memakainya.

---

## Fase 1 — Vendor

Paling kecil, tidak punya relasi ke apa pun, dan **menjadi prasyarat PO**.

Dikerjakan lebih dulu juga karena berguna sebagai uji coba konvensi backend
baru: apakah amplop respons, bentuk paginasi, dan pesan error-nya konsisten
dengan endpoint lama. Lebih murah menemukan ketidakcocokan di CRUD sederhana
daripada di tengah fitur PO.

| Pekerjaan                                           | File                                   |
| --------------------------------------------------- | -------------------------------------- |
| Store vendor                                        | `src/lib/state/vendors.svelte.ts`      |
| Halaman + tabel + dialog form + konfirmasi nonaktif | `src/routes/(app)/vendor/+page.svelte` |
| Tab nav admin-only                                  | `src/lib/components/layout/nav.ts`     |

Meniru `src/routes/(app)/pengguna/+page.svelte` dan
`src/lib/state/users.svelte.ts` hampir baris per baris — termasuk proteksi dua
lapis (redirect `onMount` **dan** `{#if auth.isAdmin}`).

**Butuh backend:** `GET/POST/PUT/PATCH /vendors`.

**Selesai kalau:** admin bisa menambah, mengubah, dan menonaktifkan vendor;
vendor nonaktif tidak muncul di daftar pilihan; pemohon yang membuka `/vendor`
langsung terlempar ke dashboard tanpa sempat melihat isinya.

---

## Fase 2 — Purchase Order

Butuh Fase 1 (harus ada vendor untuk dipilih).

| Pekerjaan                                    | File                                                      |
| -------------------------------------------- | --------------------------------------------------------- |
| Bagian PO di detail pengajuan                | `src/lib/components/po/po-section.svelte`                 |
| Dialog buat PO (pilih barang, vendor, biaya) | `src/lib/components/po/po-dialog.svelte`                  |
| Halaman cetak PO                             | `src/lib/components/po/po-print.svelte`                   |
| Penanda "sudah masuk PO" pada rincian barang | `src/lib/components/requests/request-detail-sheet.svelte` |

**Butuh backend:** endpoint PO, **plus** salinan harga/vendor yang berfungsi.
Poin ini tidak bisa ditawar — tanpa salinan, PO yang sudah dicetak bisa
berubah diam-diam.

**Risiko tertinggi dari semua fase**, karena ini satu-satunya yang menyentuh
komponen yang sudah jalan (`request-detail-sheet.svelte` — file yang sama yang
menampung centang "dibayar" dan editor item). Kerjakan setelah Fase 3 kalau
backend PO belum siap; tidak ada yang bergantung pada urutan ini.

**Selesai kalau:** satu pengajuan bisa dipecah ke dua PO dengan vendor berbeda,
sisa barang terhitung benar, PO batal membebaskan barangnya, dan mengubah
harga setelah PO terbit memunculkan peringatan tanpa mengubah PO.

---

## Fase 3 — Proyek, termin, dan invoice

**Independen dari Fase 1–2.** Tidak menyentuh satu pun file fitur pengajuan,
jadi regresinya nol dan boleh didahulukan kalau backend PO terlambat.

| Pekerjaan                                                 | File                                                      |
| --------------------------------------------------------- | --------------------------------------------------------- |
| Store proyek                                              | `src/lib/state/projects.svelte.ts`                        |
| Halaman daftar proyek                                     | `src/routes/(app)/pendapatan/+page.svelte`                |
| Sheet detail proyek (ringkasan, termin, invoice, riwayat) | `src/lib/components/projects/project-detail-sheet.svelte` |
| Dialog ubah termin                                        | `src/lib/components/projects/termin-dialog.svelte`        |
| Dialog terbitkan invoice                                  | `src/lib/components/projects/invoice-dialog.svelte`       |
| Halaman cetak invoice                                     | `src/lib/components/projects/invoice-print.svelte`        |
| Tab nav admin-only                                        | `src/lib/components/layout/nav.ts`                        |

Sheet detail proyek meniru pola `request-detail-sheet.svelte`: ringkasan di
atas, riwayat di bawah, aksi di footer.

**Butuh backend:** endpoint proyek + invoice.

**Selesai kalau:** termin bisa dinaikkan (tidak bisa diturunkan) dan tercatat
di riwayat; nilai invoice terisi otomatis dari selisih termin dan bisa
ditimpa; invoice melebihi sisa kontrak ditolak; invoice bisa ditandai lunas,
dibatalkan, dan dicetak rapi di kertas A4.

---

## Fase 4 — Dashboard

Paling akhir karena angkanya baru bermakna setelah ada data invoice sungguhan.

| Pekerjaan                | File                            |
| ------------------------ | ------------------------------- |
| Tiga kartu pendapatan    | `src/routes/(app)/+page.svelte` |
| Field baru di tipe stats | `src/lib/types.ts`              |

Perubahannya kecil: array `cards` di halaman dashboard tinggal ditambah tiga
entri, memakai `StatCard` dan `rupiahShort()` yang sudah ada. Tidak ada
komponen baru.

**Butuh backend:** field pendapatan di `GET /dashboard`.

**Selesai kalau:** angkanya cocok dengan data invoice, invoice `batal` tidak
ikut terhitung di piutang, dan **akun pemohon bisa melihat kartunya** tapi
ditolak saat mengakses endpoint rinciannya.

---

## Ringkasan ketergantungan

```
Fase 0 (fondasi) ──┬─→ Fase 1 (vendor) ──→ Fase 2 (PO)
                   │
                   └─→ Fase 3 (proyek + invoice) ──→ Fase 4 (dashboard)
```

Dua jalur di bawah Fase 0 **saling bebas**. Kalau backend salah satu jalur
tersendat, jalur satunya jalan terus.

## Verifikasi tiap fase

Sebelum sebuah fase dianggap selesai:

1. `bun run format` lalu `bun run check` — 0 error. (Urutannya penting:
   Prettier pernah merusak sintaks binding Svelte, jadi `check` dijalankan
   setelahnya.)
2. `bun run build` lolos.
3. Smoke test manual sebagai **admin** dan sebagai **pemohon** — proteksi
   halaman baru hanya benar-benar teruji dari akun pemohon.
4. Untuk fase yang menyentuh backend baru: jalankan daftar penerimaan di akhir
   [`db-schema.md`](db-schema.md), dan pastikan tidak ada file
   `database.sql-journal` tertinggal setelah operasi tulis.
