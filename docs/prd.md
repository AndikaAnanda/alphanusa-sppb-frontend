# PRD — Purchase Order, Vendor, dan Pendapatan

Dokumen ini mendefinisikan **apa** yang dibangun dan **aturan mainnya**.
Bentuk teknisnya ada di [`db-schema.md`](db-schema.md), alur pemakaiannya di
[`user-flow.md`](user-flow.md), urutan kerjanya di
[`development-phases.md`](development-phases.md).

## Context

SIPBB saat ini berhenti di titik "pengajuan disetujui lalu diproses". Tiga
hal yang selama ini dikerjakan di luar sistem (spreadsheet, dokumen Word,
catatan pribadi) sekarang ditarik masuk:

1. **Purchase Order** — setelah pengajuan diproses, admin perlu menerbitkan PO
   resmi ke vendor. Sekarang PO dibuat manual di luar aplikasi, jadi tidak ada
   jejak vendor mana membeli barang apa dari pengajuan mana.
2. **Data vendor** — daftar perusahaan pemasok belum tersimpan di mana pun,
   sehingga alamat dan NPWP diketik ulang tiap kali membuat PO.
3. **Pendapatan** — sisi uang masuk (proyek dari klien, progres kontrak, dan
   invoice) sama sekali belum ada di sistem, padahal manajemen ingin melihat
   pengeluaran dan pendapatan di satu tempat.

**Status backend:** semua fitur di dokumen ini **membutuhkan tabel dan
endpoint yang belum ada**. Backend adalah binary terkompilasi yang dikerjakan
tim lain, jadi dokumen ini sekaligus berfungsi sebagai permintaan kerja ke
mereka.

---

## 1. Purchase Order

### Ruang lingkup

PO muncul **di dalam detail pengajuan**, bukan halaman tersendiri. Admin
membukanya dari daftar pengajuan seperti biasa.

Satu pengajuan bisa menghasilkan **beberapa PO**, karena barang dalam satu
pengajuan sering dibeli dari vendor berbeda — misalnya laptop dari vendor A
dan ATK dari vendor B.

### Aturan bisnis

| #    | Aturan                                                                            | Alasan                                                                                                                                                                          |
| ---- | --------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| PO-1 | PO hanya bisa dibuat saat pengajuan berstatus **`diproses`**                      | Sejalan dengan gate yang sudah berlaku di backend untuk operasi item. Sebelum diproses, isi pengajuan masih bisa berubah                                                        |
| PO-2 | Satu barang hanya boleh masuk **satu PO aktif**                                   | Mencegah barang yang sama dipesan dua kali ke dua vendor                                                                                                                        |
| PO-3 | UI menampilkan **sisa barang yang belum masuk PO**                                | Admin harus tahu apa yang belum dipesan tanpa menghitung manual                                                                                                                 |
| PO-4 | PO menyimpan **salinan (snapshot)** harga barang dan data vendor saat diterbitkan | Harga barang masih bisa diubah admin saat status `diproses`, dan data vendor bisa diedit kapan saja. Tanpa salinan, PO yang sudah dicetak diam-diam berbeda dari yang tersimpan |
| PO-5 | PO yang salah **dibatalkan**, bukan dihapus                                       | Nomor PO sudah beredar ke vendor; menghapusnya membuat nomor bolong dan tidak bisa diaudit                                                                                      |
| PO-6 | PO **tidak punya status pembayaran**                                              | Status bayar sudah ada di level barang (`dibayar` per item) dan sudah dipakai mengunci penyelesaian pengajuan. Dua sumber kebenaran akan bertabrakan                            |

### Isi dokumen PO

Selain daftar barang, PO memuat komponen biaya agar cocok dengan faktur
vendor: **subtotal barang → diskon → PPN (persen) → biaya lain/ongkir →
total**.

### Yang berubah pada UI yang sudah ada

Bagian "Rincian Barang" di detail pengajuan bertambah penanda barang mana yang
sudah masuk PO dan PO nomor berapa. Jika harga barang diubah setelah PO
terbit, muncul peringatan selisih — PO tetap memakai harga saat terbit.

---

## 2. Vendor

### Ruang lingkup

Tab baru **Vendor**, khusus admin. CRUD sederhana: daftar, tambah, ubah,
nonaktifkan.

Data yang disimpan: nama perusahaan, NPWP, alamat, telepon, email, nama PIC,
catatan.

### Aturan bisnis

| #    | Aturan                                                                                     | Alasan                                                                |
| ---- | ------------------------------------------------------------------------------------------ | --------------------------------------------------------------------- |
| VD-1 | Vendor **dinonaktifkan**, tidak dihapus permanen                                           | Vendor direferensi oleh PO lama; menghapusnya merusak riwayat         |
| VD-2 | Vendor nonaktif tidak muncul di pilihan saat membuat PO baru, tapi tetap tampil di PO lama | PO lama harus tetap terbaca utuh                                      |
| VD-3 | Nama vendor wajib; sisanya opsional                                                        | Alamat/NPWP sering belum lengkap saat vendor pertama kali didaftarkan |

---

## 3. Pendapatan

### Ruang lingkup

Tab baru **Pendapatan**, khusus admin. Berisi daftar **proyek** (pekerjaan
dari klien), masing-masing dengan nilai kontrak, progres termin, dan
invoice-invoice yang diterbitkan.

Modul ini **terpisah** dari pengajuan. Pengajuan adalah uang keluar, pendapatan
adalah uang masuk — keduanya tidak dipaksa saling terhubung.

### Termin

**Termin = progres kumulatif kontrak**, dengan langkah tetap:

```
0%  →  25%  →  50%  →  75%  →  100%
                                └── kontrak terpenuhi
```

| #    | Aturan                                                                  | Alasan                                                                                                                   |
| ---- | ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| PD-1 | Termin hanya **naik**, tidak bisa mundur                                | Progres kontrak yang mundur berarti ada yang salah dicatat; koreksinya lewat pembatalan invoice, bukan menurunkan termin |
| PD-2 | Setiap perubahan termin **tercatat di riwayat** (siapa, kapan, catatan) | Sama seperti riwayat status pengajuan yang sudah ada                                                                     |
| PD-3 | Termin `100%` menandai kontrak terpenuhi                                | Definisi dari user                                                                                                       |

### Invoice

Invoice diterbitkan **per kenaikan termin**. Karena termin bersifat kumulatif,
nilai yang ditagih adalah **selisihnya**:

> Proyek Rp 100 juta. Termin naik 50% → 75%.
> Nilai invoice terisi otomatis: **Rp 25 juta** (25% × Rp 100 juta).

| #    | Aturan                                                                             | Alasan                                                                                               |
| ---- | ---------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| IN-1 | Nilai invoice **terisi otomatis** dari selisih termin, tapi **boleh diubah** admin | Angka otomatis mencegah salah hitung; kemampuan mengubah menampung pembulatan dan kesepakatan khusus |
| IN-2 | Invoice menyimpan **salinan nilai kontrak** saat diterbitkan                       | Kalau nilai kontrak diubah (addendum), invoice lama tidak boleh ikut berubah retroaktif              |
| IN-3 | Invoice yang salah **dibatalkan**, bukan dihapus; nomornya tetap terpakai          | Nomor invoice sudah beredar ke klien                                                                 |
| IN-4 | Nomor invoice **unik**                                                             | Syarat dasar dokumen tagihan                                                                         |
| IN-5 | Total invoice non-batal **tidak boleh melebihi** nilai kontrak                     | Menagih lebih dari nilai kontrak selalu berarti ada kesalahan input                                  |
| IN-6 | Invoice bisa **dicetak**                                                           | Dokumen fisik dikirim ke klien                                                                       |

### Status invoice

`belum_dibayar` → `dibayar` (dengan tanggal bayar), atau `batal`.

---

## 4. Dashboard

Dashboard bertambah angka pendapatan:

| Kartu                  | Isi                                                               |
| ---------------------- | ----------------------------------------------------------------- |
| Pendapatan Terealisasi | Jumlah nilai invoice berstatus **`dibayar`**                      |
| Piutang                | Jumlah invoice **`belum_dibayar`** (invoice `batal` dikecualikan) |
| Nilai Kontrak Aktif    | Jumlah nilai kontrak proyek berstatus `aktif`                     |

**Pendapatan terealisasi dihitung dari invoice yang sudah dibayar, bukan dari
nilai kontrak.** Ini disengaja: nilai kontrak adalah janji, invoice terbayar
adalah uang yang benar-benar masuk. Dashboard tidak boleh mengklaim uang yang
belum diterima.

---

## Hak akses

| Halaman / data                               | Admin | Pemohon           |
| -------------------------------------------- | ----- | ----------------- |
| Tab Vendor                                   | ✅    | ❌ tidak dirender |
| Tab Pendapatan                               | ✅    | ❌ tidak dirender |
| Bagian PO di detail pengajuan                | ✅    | ❌                |
| **Kartu pendapatan di dashboard**            | ✅    | ✅                |
| Detail proyek, daftar invoice, daftar vendor | ✅    | ❌                |

**Konsekuensi untuk backend:** `GET /dashboard` mengembalikan **angka agregat
saja** dan boleh diakses semua peran. Endpoint `/projects`, `/invoices`,
`/vendors`, dan `/purchase-orders` **admin-only**. Tanpa pemisahan ini, angka
pendapatan tetap bocor lewat endpoint list meskipun tab-nya disembunyikan di
UI — menyembunyikan menu bukan pengamanan.

---

## Tidak termasuk scope

Sengaja ditinggalkan untuk menjaga ronde ini tetap selesai:

- **Membagi qty satu barang ke dua vendor** (misal 5 laptop: 3 dari vendor A,
  2 dari vendor B). Skema DB sudah menyiapkan kolom `qty` di baris PO sehingga
  bisa ditambahkan nanti tanpa migrasi ulang, tapi UI ronde ini hanya
  memindahkan barang secara utuh.
- **DP / pembayaran sebagian** pada PO. Status bayar tetap di level barang.
- **Generator PDF di backend.** Cetak dikerjakan lewat print browser di
  frontend supaya tidak menunggu pekerjaan backend tambahan.
- **Tabel jadwal termin terencana** (tanggal target tiap termin). Termin yang
  sudah ditagih terekam lewat invoice-nya.
- **Halaman daftar semua PO lintas pengajuan.** PO diakses lewat pengajuan
  induknya. Bisa ditambahkan kalau ternyata dibutuhkan.
- **Laporan/ekspor pendapatan ke Excel.** Ekspor yang ada sekarang hanya untuk
  pengajuan.
