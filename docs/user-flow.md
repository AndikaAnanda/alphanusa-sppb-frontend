# User Flow — PO, Vendor, dan Pendapatan

Alur pemakaian per peran. Aturan yang mendasarinya ada di [`prd.md`](prd.md),
endpoint pendukungnya di [`db-schema.md`](db-schema.md).

## Peta navigasi

```
Dashboard          semua peran   (pemohon melihat kartu pendapatan juga)
Buat Pengajuan     semua peran
Daftar Pengajuan   semua peran   ← PO ada di dalam detail pengajuan
Pengguna           admin
Vendor             admin         ← baru
Pendapatan         admin         ← baru
```

Tab Vendor dan Pendapatan **tidak dirender sama sekali** untuk pemohon, bukan
sekadar dinonaktifkan.

---

## 1. Admin — menerbitkan PO

### Prasyarat

Pengajuan sudah berstatus **`diproses`**. Sebelum itu bagian PO tidak muncul.

### Alur

```
Daftar Pengajuan
   └─ klik kartu pengajuan
        └─ detail sheet terbuka
             ├─ Rincian Barang        ← tiap barang menampilkan status PO-nya
             └─ Purchase Order        ← bagian baru
                  ├─ daftar PO yang sudah terbit (kode, vendor, total, status)
                  └─ [+ Buat PO]  ← hanya muncul kalau masih ada barang tersisa
                       │
                       ▼
                  Dialog Buat PO
                    1. centang barang yang belum masuk PO
                    2. pilih vendor        (hanya vendor aktif)
                    3. isi diskon / PPN % / biaya lain  (opsional)
                    4. lihat ringkasan total
                    5. [Terbitkan PO]
                       │
                       ▼
                  PO terbit → muncul di daftar → bisa [Cetak]
```

### Contoh dua vendor dalam satu pengajuan

Pengajuan PR-2026-000123 berisi 3 barang: Laptop, Kursi, ATK.

| Langkah | Yang dilakukan                                                      | Hasil                    |
| ------- | ------------------------------------------------------------------- | ------------------------ |
| 1       | Buat PO, centang **Laptop**, vendor **PT Sumber Komputer**, PPN 11% | `PO-2026-000045` terbit  |
| 2       | Bagian PO menampilkan "2 barang belum masuk PO"                     | Tombol Buat PO masih ada |
| 3       | Buat PO, centang **Kursi + ATK**, vendor **CV Mitra Kantor**        | `PO-2026-000046` terbit  |
| 4       | Semua barang sudah ter-PO                                           | Tombol Buat PO hilang    |

### Membatalkan PO

```
daftar PO → [Batalkan] → isi alasan → PO berstatus "batal"
                                       └─ barangnya kembali tersedia untuk PO baru
```

PO batal tetap tampil (dicoret/redup) — nomornya sudah beredar ke vendor.

### Kalau harga berubah setelah PO terbit

Admin masih bisa mengubah harga barang selama status `diproses`. Kalau itu
terjadi setelah PO terbit:

```
┌─────────────────────────────────────────────────────────┐
│ ⚠ Harga barang berubah setelah PO-2026-000045 terbit.   │
│   PO memakai harga saat diterbitkan (Rp 8.000.000).     │
│   Batalkan dan terbitkan ulang jika PO perlu diperbarui.│
└─────────────────────────────────────────────────────────┘
```

PO **tidak** ikut berubah — itulah gunanya salinan harga.

---

## 2. Admin — mengelola vendor

```
Tab Vendor
   ├─ tabel: Nama | PIC | Telepon | Status | Aksi
   ├─ [+ Tambah Vendor] → dialog form → simpan
   ├─ [Ubah]            → dialog terisi → simpan
   └─ [Nonaktifkan]     → dialog konfirmasi
                            └─ vendor hilang dari pilihan PO baru,
                               tapi PO lama tetap menampilkannya
```

Hanya **nama** yang wajib — vendor sering didaftarkan cepat saat dibutuhkan,
detail menyusul.

---

## 3. Admin — mengelola pendapatan

### Mendaftarkan proyek

```
Tab Pendapatan
   ├─ tabel proyek: Kode | Nama | Klien | Nilai Kontrak | Termin | Status
   └─ [+ Tambah Proyek] → nama, klien, nilai kontrak, tanggal mulai/selesai
```

### Menaikkan termin dan menagih

```
klik baris proyek
   └─ sheet detail proyek terbuka
        ├─ ringkasan: klien, nilai kontrak, termin sekarang
        ├─ [Ubah Termin]  → pilih 25 / 50 / 75 / 100 (hanya yang lebih besar)
        │                    └─ isi catatan → tercatat di Riwayat Termin
        ├─ daftar Invoice: Nomor | Termin | Nilai | Jatuh Tempo | Status
        │    ├─ [+ Terbitkan Invoice]
        │    ├─ [Tandai Lunas]  → isi tanggal bayar
        │    ├─ [Batalkan]      → invoice tetap tampil, tidak dihitung di piutang
        │    └─ [Cetak]
        └─ Riwayat Termin (siapa, kapan, catatan)
```

### Nilai invoice terisi sendiri

Karena termin bersifat **kumulatif**, yang ditagih adalah selisihnya:

```
Proyek: Renovasi Kantor Cabang — nilai kontrak Rp 100.000.000

termin 0%  →  25%     invoice Rp 25.000.000
termin 25% →  50%     invoice Rp 25.000.000
termin 50% →  75%     invoice Rp 25.000.000
termin 75% → 100%     invoice Rp 25.000.000   → kontrak terpenuhi
                      ─────────────────────
                      total   Rp 100.000.000
```

Nilai muncul otomatis di form, tapi **boleh diubah** — untuk pembulatan atau
kesepakatan khusus. Kalau totalnya akan melebihi nilai kontrak, sistem menolak.

### Mencetak invoice

```
[Cetak] → halaman cetak terbuka (kop, data klien, rincian termin, nilai,
          jatuh tempo, nomor rekening) → dialog print browser → PDF / printer
```

Dicetak dari browser, tanpa generator PDF di backend.

---

## 4. Pemohon — dashboard

Pemohon melihat kartu pendapatan yang sama dengan admin, **tanpa** akses ke
rinciannya:

```
Dashboard (pemohon)
   ├─ Menunggu Persetujuan   ← sudah ada
   ├─ Sedang Diproses        ← sudah ada
   ├─ Selesai Diterima       ← sudah ada
   ├─ Nilai Aktif Berjalan   ← sudah ada
   ├─ Pendapatan Terealisasi ← baru
   ├─ Piutang                ← baru
   └─ Nilai Kontrak Aktif    ← baru
```

Mengklik kartu pendapatan **tidak membuka apa-apa** untuk pemohon — tidak ada
tab Pendapatan untuknya, dan endpoint rinciannya ditolak server.

---

## 5. Status dan warnanya

Memakai ulang token warna yang sudah ada, tanpa menambah token baru:

| Konteks | Nilai           | Warna                          |
| ------- | --------------- | ------------------------------ |
| PO      | `aktif`         | biru (`status-disetujui`)      |
| PO      | `batal`         | merah redup (`status-ditolak`) |
| Termin  | `100%`          | hijau (`status-diterima`)      |
| Termin  | `< 100%`        | ungu (`status-diproses`)       |
| Invoice | `dibayar`       | hijau (`status-diterima`)      |
| Invoice | `belum_dibayar` | kuning (`status-diajukan`)     |
| Invoice | `batal`         | merah redup (`status-ditolak`) |
| Vendor  | nonaktif        | abu (`status-draft`)           |

---

## 6. Yang tidak berubah

- Alur pengajuan (draft → diajukan → disetujui → diproses → diterima) sama
  persis. PO tidak menambah status baru pada pengajuan.
- Centang **"sudah dibayar" per barang** tetap seperti sekarang, termasuk
  aturan bahwa pengajuan tidak bisa ditandai diterima selama masih ada barang
  yang belum dibayar. PO sengaja tidak punya status bayar sendiri agar tidak
  ada dua sumber kebenaran.
- Ekspor Excel tetap hanya untuk pengajuan.
