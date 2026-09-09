# CLAUDE.md

Panduan kerja untuk sesi Claude Code di repo ini. Dibaca lebih dulu sebelum
menyentuh kode.

## Apa ini

**SIPBB** — Sistem Pengajuan Pembelian Barang. Aplikasi internal untuk
mengajukan, menyetujui, dan memproses pembelian barang. Dua peran: `admin`
(menyetujui & memproses) dan `pemohon` (mengajukan).

> `README.md` sudah usang — masih menggambarkan prototipe berbasis
> `localStorage` dan menyebut file yang tidak ada lagi. Jangan dipakai sebagai
> rujukan arsitektur; percayai kode dan file ini.

## Perintah

Package manager: **bun**.

```bash
bun run dev      # vite dev
bun run check    # svelte-check — WAJIB lolos 0 error sebelum selesai
bun run lint     # prettier --check . (bukan ESLint)
bun run format   # prettier --write .
bun run build    # produksi (adapter-static, output ke ./build)
```

Catatan penting:

- **Tidak ada ESLint** dan **tidak ada test runner**. `lint` murni pemeriksaan
  format. Jadi `bun run check` adalah satu-satunya jaring pengaman otomatis —
  perlakukan dengan serius.
- Jalankan `format` **sebelum** `check`. Prettier pernah merusak sintaks
  binding dua arah Svelte (`bind:value={getter, setter}`) ketika ada komentar
  di dalam ekspresinya; taruh komentar di atas elemen, bukan di dalam binding.

## Arsitektur

SvelteKit 2 + **Svelte 5 runes**, Tailwind v4 (`@theme inline` di
`src/app.css`, tanpa config JS), shadcn-svelte di atas bits-ui, zod v4,
axios, svelte-sonner.

`adapter-static` dengan `fallback: 'index.html'` — **SPA murni yang
di-prerender**, tidak ada server. Konsekuensinya: tidak ada server-side guard,
semua proteksi rute terjadi di klien.

```
src/lib/
├─ api/          modul per domain (requests, users, auth, dashboard) + client.ts
├─ state/        store singleton berbasis class + $state
├─ config/       konstanta domain (workflow.ts: STATUS, FLOW, ANGGARAN, …)
├─ components/
│  ├─ ui/        primitif shadcn-svelte
│  ├─ requests/  kartu, filter, detail sheet, timeline
│  ├─ dashboard/ stat-card, budget-panel, queue-panel
│  ├─ form/      items-table, pemilih lampiran
│  └─ layout/    topbar, nav, page-head
├─ types.ts      seluruh tipe domain
├─ schema.ts     skema zod + fieldErrors()
├─ domain.ts     kalkulasi (subtotalOf, totalOf, transitionsFor)
└─ format.ts     rupiah, rupiahShort, fmtDate, fmtDateTime, toDateInput
```

### Konvensi yang harus diikuti

- **Store** = `class` dengan field `$state`, di-export sebagai singleton di
  bawah file (`export const requests = new RequestStore()`). Bukan store
  Svelte klasik.
- **Error** selalu lewat `getErrorMessage(err, fallback)` dari
  `$lib/api/client`, ditampilkan sebagai `toast.error('Judul', { description })`.
- **Validasi form**: `schema.safeParse()` → `fieldErrors(parsed.error)` →
  `aria-invalid={Boolean(errors.field)}` pada Input. Tidak ada teks error
  per-field; pesan pertama masuk ke toast.
- **Halaman admin-only** butuh **dua** lapis — lihat
  `src/routes/(app)/pengguna/+page.svelte`: redirect di `onMount` (`:29`)
  **dan** gate `{#if auth.isAdmin}` (`:129`). Redirect saja tidak cukup karena
  telat satu frame, dan non-admin sempat melihat isinya.
- **Menu nav** ditambah di `src/lib/components/layout/nav.ts:14-21`; item
  admin-only lewat spread kondisional di baris 19.
- **Warna status** memakai token `--status-*` di `app.css` (sudah lengkap
  light + dark). Pakai ulang token yang ada sebelum menambah yang baru.

## Backend — baca ini sebelum menebak apa pun

Backend adalah **binary Go/Fiber terkompilasi** (`D:\project-sipbb\spbb2\sipbb.exe`)
dengan database SQLite. **Tidak ada source-nya di workspace ini**, tidak ada
Swagger/OpenAPI. Perilaku API **harus diprobe ke server yang jalan**
(`http://localhost:3000/api`), bukan dibaca atau diasumsikan.

Membedakan route ada atau tidak lewat bentuk 404-nya:

| Respons                           | Artinya                            |
| --------------------------------- | ---------------------------------- |
| `{"message":"Request not found"}` | JSON dari handler → **route ADA**  |
| `"Cannot POST /api/…"`            | router Fiber → **route TIDAK ADA** |

**Hati-hati saat probing.** Endpoint yang menulis bisa mengubah data sungguhan
walau dikirim id palsu (lihat jebakan pertama di bawah). Kalau perlu menguji
endpoint tulis, minta izin user dulu dan pakai id pengajuan yang memang tidak
ada, atau buat data uji sendiri.

### Jebakan yang sudah pernah menggigit

1. **`ids` di `/request-batch/*` wajib string.** Mengirim angka membuat
   `BodyParser` gagal meng-unmarshal ke `[]string`, `body.IDs` jadi kosong,
   dan handler **menyetujui pengajuan lain yang tidak diminta** sambil balas 200. `batchAction()` di `src/lib/api/requests.ts` memetakan lewat
   `String()` — itu load-bearing, jangan "disederhanakan".
2. **`end_date` di `GET /requests` eksklusif tengah malam.** Tanggal yang
   dikirim di-parse sebagai `00:00:00`, jadi data di hari itu terpotong.
   Kirim **H+1**. Sudah ditangani `dayAfter()` di
   `src/lib/state/requests.svelte.ts`.
3. **Operasi item hanya jalan saat status `diproses`.** `PATCH/POST/DELETE
/requests/:id/items/*` dan `POST /requests/:id/pay` menolak status lain
   dengan `400 "Request can't be changed"`.
4. **`subtotal` adalah kolom tersimpan**, bukan dihitung saat query. Frontend
   menghitung sendiri lewat `subtotalOf()` dan mengabaikan nilai dari API,
   tapi backend wajib menghitung ulang saat harga/qty berubah.
5. **Draft memang tidak terlihat admin** — `GET /requests/:id` 404 dan
   `?status=draft` kosong. Ini **disengaja** (draft privat milik pemohon
   sampai diajukan), **bukan bug**. Jangan dilaporkan lagi.
6. **Pernah ada transaksi bocor** di handler item: satu tulisan sukses lalu
   `database.sql-journal` tertinggal dan seluruh DB jadi read-only
   (`SQLITE_BUSY`) sampai binary di-restart. Sudah diperbaiki, tapi kalau
   gejalanya muncul lagi — semua tulisan gagal sementara baca normal — cek
   keberadaan file journal itu sebelum menyalahkan frontend.
7. **`POST /requests/:id/pay` pernah balas 200 padahal gagal menyimpan.**
   Karena itu `savePaid()` di `request-detail-sheet.svelte` membaca ulang dan
   membandingkan hasilnya alih-alih memercayai status code. Pengaman itu murah;
   biarkan.

### Aturan hasil kesepakatan produk

- Pengajuan tidak boleh `diterima` selama masih ada barang dengan
  `dibayar = false`. Frontend mengunci tombolnya di detail sheet dan bulk
  action bar; **validasi server untuk ini belum ada** — panggilan API langsung
  masih tembus.

## Dokumen

- `docs/` — PRD, skema DB, user flow, dan fase pengembangan untuk fitur PO,
  Vendor, dan Pendapatan. Sebagian besar isinya adalah **permintaan kerja
  untuk tim backend**, karena fitur-fitur itu butuh tabel/endpoint baru.
- `notif-implementation.md` — contoh format dokumen implementasi di repo ini.

## Etika kerja di repo ini

- Backend dikerjakan tim lain lewat percakapan WhatsApp; kontraknya sering
  berubah. **Verifikasi ke server yang jalan sebelum menulis kode** yang
  bergantung pada endpoint baru, dan sebutkan dengan jelas apa yang belum
  terverifikasi.
- Jangan membangun UI untuk endpoint yang belum ada — tombol yang diam-diam
  404 lebih buruk daripada tidak ada tombol.
- Kalau menemukan bug backend, laporkan dengan **langkah reproduksi + bukti**,
  bukan dugaan.
