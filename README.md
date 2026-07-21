# SIPBB — Sistem Pengajuan Pembelian Barang

Aplikasi pengajuan dan persetujuan pembelian barang. Hasil migrasi dari prototipe React satu-berkas
(`sipbb.jsx`) menjadi project SvelteKit yang utuh.

## Stack

| Bagian     | Teknologi                                          |
| ---------- | -------------------------------------------------- |
| Framework  | SvelteKit 2 + Svelte 5 (runes)                     |
| Styling    | Tailwind CSS v4 (`@theme inline`, tanpa config JS) |
| Komponen   | shadcn-svelte (preset Vega) di atas bits-ui        |
| Ikon       | `@lucide/svelte`                                   |
| Validasi   | zod                                                |
| Notifikasi | svelte-sonner                                      |
| Tema       | mode-watcher (terang / gelap)                      |
| Font       | Inter, Space Grotesk, JetBrains Mono (self-hosted) |
| Runtime    | Bun                                                |

## Menjalankan

```bash
bun install
bun run dev      # http://localhost:5173
bun run build    # keluaran statis di ./build
bun run preview
bun run check    # svelte-check
bun run format   # prettier
```

## Struktur

```
src/
├─ app.css                      design token (shadcn + token domain SIPBB)
├─ lib/
│  ├─ types.ts                  tipe domain
│  ├─ domain.ts                 kalkulasi: total, penomoran kode, transisi
│  ├─ format.ts                 format rupiah, tanggal, ukuran berkas
│  ├─ schema.ts                 validasi form (zod)
│  ├─ storage.ts                persistensi localStorage
│  ├─ config/workflow.ts        status, anggaran, peruntukan, prioritas, alur
│  ├─ data/seed.ts              data dummy
│  ├─ state/
│  │  ├─ requests.svelte.ts     store pengajuan (runes)
│  │  └─ session.svelte.ts      peran aktif (pemohon / logistik)
│  └─ components/
│     ├─ ui/                    komponen shadcn-svelte
│     ├─ chips/                 badge status, anggaran, prioritas
│     ├─ layout/                topbar, navigasi, judul halaman
│     ├─ dashboard/             kartu statistik, panel anggaran, antrean
│     ├─ requests/              kartu pengajuan, filter, detail, timeline
│     └─ form/                  tabel barang, pemilih lampiran, kartu opsi
└─ routes/
   ├─ +layout.svelte            shell + hidrasi state + sheet detail
   ├─ +page.svelte              Dashboard
   ├─ buat/+page.svelte         Buat Pengajuan
   └─ daftar/+page.svelte       Daftar Pengajuan
```

## Alur status

```
draft ──► diajukan ──► disetujui ──► diproses ──► diterima
             └──────► ditolak ──► (diajukan ulang oleh pemohon)
```

Transisi `diajukan → disetujui | ditolak`, `disetujui → diproses`, dan `diproses → diterima` hanya
tersedia untuk peran **Logistik**. Peran **Pemohon** dapat mengirim draft dan mengajukan ulang
pengajuan yang ditolak. Setiap transisi menambah entri pada riwayat yang ditampilkan sebagai
timeline di panel detail.

## Klasifikasi

- **CapEx** — belanja modal. **OpEx** — belanja operasional. Warna spine pada tiap kartu dan meter
  di dashboard mengikuti klasifikasi ini.
- **Peruntukan** internal kantor atau penjualan. Peruntukan penjualan mewajibkan **nama proyek**.

## Catatan data

Seluruh data disimpan di `localStorage` browser:

- `sipbb:requests:v1` — daftar pengajuan
- `sipbb:role:v1` — peran yang sedang aktif
- `sipbb:file:<id>` — byte lampiran (data URL), maksimal 4 MB per berkas

Byte lampiran sengaja dipisah dari daftar pengajuan agar daftar tetap ringan saat dibaca dan
ditulis ulang pada setiap perubahan. Tombol **muat ulang** di topbar mengembalikan seluruh data ke
contoh awal.

Tidak ada backend — build menghasilkan situs statis (`@sveltejs/adapter-static`) yang bisa
di-host di mana saja.
