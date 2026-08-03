# Notifikasi Suara: Pengajuan Baru Masuk (Admin)

## Context

PM meminta bunyi notifikasi ketika ada pengajuan baru masuk ke admin. Sudah
dikonfirmasi ke user: **tidak perlu perubahan backend** — `GET /requests?status=diajukan`
sudah cukup untuk mendeteksi kemunculan pengajuan baru lewat polling
berkala di sisi klien, dibandingkan dengan set ID yang sudah pernah terlihat.

Admin di sistem ini **hanya satu orang** (dikonfirmasi user), jadi kekhawatiran
soal beban polling dari banyak tab admin sekaligus tidak relevan untuk saat
ini. User memilih notifikasi terasa **"seketika"** tanpa menyentuh backend —
jadi interval polling dipersingkat jadi **4 detik** (bukan 25) — dan polling
**berhenti saat tab tidak aktif** (`document.visibilitychange`) supaya tidak
menembak API terus di background kalau admin membuka tab lain. Opsi SSE
(dorongan real-time sungguhan dari backend, nol jeda) sempat dibahas dan
sengaja tidak diambil untuk ronde ini — dicatat di bagian "Tidak termasuk
scope" sebagai upgrade masa depan kalau jeda beberapa detik ini ternyata
masih terasa mengganggu.

Batasan yang sudah disampaikan ke user dan diterima: bunyi hanya berfungsi
selama tab terbuka (bukan saat browser tertutup — itu butuh Web Push, di luar
scope ini), dan notifikasi bisa telat hingga ~1 menit kalau tab sedang di
background (throttling timer browser).

**Sudah dibuat** (file baru, aman direview ulang):
[src/lib/audio.ts](src/lib/audio.ts) — `primeAudio()` dan `playChime()`,
memakai Web Audio API murni (oscillator dua nada), tanpa file aset dan tanpa
request jaringan. `primeAudio()` ada karena browser memblokir audio sebelum
ada interaksi pengguna — perlu dipanggil dari event klik/keydown paling awal
di aplikasi supaya `AudioContext` sudah `running` saat notifikasi asli
berbunyi nanti (dipicu dari timer, bukan gesture).

## 1. Priming audio di root layout

**[src/routes/+layout.svelte](src/routes/+layout.svelte)**: tambah listener
sekali-pakai untuk klik/keydown pertama di mana pun di aplikasi (termasuk
halaman login, karena itu kemungkinan interaksi pertama), memanggil
`primeAudio()`:

```ts
import { primeAudio } from '$lib/audio';

onMount(() => {
	const unlock = () => primeAudio();
	window.addEventListener('pointerdown', unlock, { once: true });
	window.addEventListener('keydown', unlock, { once: true });
	return () => {
		window.removeEventListener('pointerdown', unlock);
		window.removeEventListener('keydown', unlock);
	};
});
```

Gabungkan ke dalam `onMount` yang sudah ada di file itu (yang menjalankan
`auth.init()`), jangan bikin `onMount` kedua.

## 2. Polling + deteksi pengajuan baru

**[src/routes/(app)/+layout.svelte](<src/routes/(app)/+layout.svelte>)**:
ganti effect one-shot yang sekarang (`queueRequested` → panggil
`requests.fetchQueue()` sekali) dengan polling berkala yang sekaligus
menangani fetch awal — jadi latch `queueRequested` lama dihapus, digantikan
logika ini:

```ts
import { playChime } from '$lib/audio';

const POLL_MS = 4_000;
let pollStarted = false;

$effect(() => {
	if (!auth.isAdmin || pollStarted) return;
	pollStarted = true;

	const seen = new Set<string>();
	let primed = false;
	let timer: ReturnType<typeof setInterval> | null = null;

	async function poll() {
		await requests.fetchQueue();
		const ids = requests.queue.map((r) => r.id);

		if (!primed) {
			// Baseline pass: whatever's already pending on load is not "new".
			ids.forEach((id) => seen.add(id));
			primed = true;
			return;
		}

		const fresh = requests.queue.filter((r) => !seen.has(r.id));
		ids.forEach((id) => seen.add(id));

		if (fresh.length > 0) {
			playChime();
			const first = fresh[0];
			toast(
				fresh.length === 1
					? `Pengajuan baru: ${first.kode}`
					: `${fresh.length} pengajuan baru masuk`,
				{
					description: first.judul,
					action: { label: 'Lihat', onClick: () => requests.openDetail(first.id) }
				}
			);
		}
	}

	function start() {
		if (timer !== null) return;
		void poll();
		timer = setInterval(poll, POLL_MS);
	}
	function stop() {
		if (timer !== null) {
			clearInterval(timer);
			timer = null;
		}
	}
	function onVisibility() {
		if (document.hidden) stop();
		else start();
	}

	document.addEventListener('visibilitychange', onVisibility);
	start();

	return () => {
		stop();
		document.removeEventListener('visibilitychange', onVisibility);
	};
});
```

Catatan implementasi:

- `requests.fetchQueue()` sudah ada dan dipakai bersama oleh badge nav +
  panel antrean dashboard — dipakai ulang di sini, tidak ada endpoint/fetch
  baru. Efek sampingnya malah bagus: badge dan panel antrean jadi ikut
  ter-refresh tiap 4 detik, bukan cuma sekali di awal seperti sekarang.
- `requests.queue` dibatasi `limit: 4` (lihat `fetchQueue()` di
  `src/lib/state/requests.svelte.ts`) — deteksi "baru" hanya melihat 4
  pengajuan `diajukan` terbaru. Dengan interval 4 detik, munculnya lebih dari
  4 pengajuan dalam satu interval sangat tidak mungkin untuk skala 1 admin —
  batasan ini jauh lebih tidak berdampak dibanding interval yang lebih panjang.
- Polling tiap 4 detik berarti request lebih sering, tapi payloadnya kecil
  (4 baris JSON) dan tetap berhenti total saat tab disembunyikan — untuk 1
  admin, ini masih jauh dari membebani.
- `toast(...)` (bukan `toast.success`) dipakai karena ini notifikasi netral,
  bukan konfirmasi hasil aksi pengguna — pola actionable toast (`action:
{label, onClick}`) sudah dipakai sebelumnya di codebase ini.
- Import `toast` dari `svelte-sonner` perlu ditambah di file ini kalau belum
  ada.

## Tidak termasuk scope ini

- Notifikasi desktop (`Notification` API) — PM hanya minta suara; kalau
  nanti diminta, tambahkan sebagai opsi terpisah dengan izin browser sendiri.
- Web Push / notifikasi saat tab/browser tertutup — perlu VAPID + service
  worker + endpoint langganan push di backend; sudah disampaikan ke user
  sebagai langkah besar terpisah, tidak diambil sekarang.
- SSE untuk menghilangkan jeda polling — disebut sebagai upgrade masa depan,
  tidak diminta sekarang.

## Verifikasi

1. `bun run check` — 0 error.
2. `bun run build`.
3. `bun run format`.
4. Manual (perlu backend jalan): login sebagai admin, biarkan tab terbuka.
   Dari akun pemohon lain (atau curl), buat + ajukan satu pengajuan baru.
   Dalam ≤4 detik, tab admin harus berbunyi dan menampilkan toast dengan
   tombol "Lihat" yang membuka detail pengajuan itu. Pindah ke tab lain lalu
   kembali — pastikan polling berhenti saat tersembunyi (tidak ada request di
   Network tab) dan langsung fetch ulang begitu tab aktif lagi.
