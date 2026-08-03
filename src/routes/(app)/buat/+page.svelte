<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import Briefcase from '@lucide/svelte/icons/briefcase';
	import FileIcon from '@lucide/svelte/icons/file';
	import LoaderCircle from '@lucide/svelte/icons/loader-circle';
	import RotateCcw from '@lucide/svelte/icons/rotate-ccw';
	import Save from '@lucide/svelte/icons/save';
	import Send from '@lucide/svelte/icons/send';
	import AlertTriangle from '@lucide/svelte/icons/triangle-alert';
	import X from '@lucide/svelte/icons/x';
	import { toast } from 'svelte-sonner';

	import AttachmentPicker from '$lib/components/form/attachment-picker.svelte';
	import ItemsTable from '$lib/components/form/items-table.svelte';
	import OptionCards from '$lib/components/form/option-cards.svelte';
	import PageHead from '$lib/components/layout/page-head.svelte';
	import { Button } from '$lib/components/ui/button';
	import * as Card from '$lib/components/ui/card';
	import { Input } from '$lib/components/ui/input';
	import { Label } from '$lib/components/ui/label';
	import * as Select from '$lib/components/ui/select';
	import { Textarea } from '$lib/components/ui/textarea';
	import { getErrorMessage } from '$lib/api/client';
	import {
		createRequest,
		deleteAttachment,
		getRequest,
		submitRequest,
		updateRequest,
		uploadAttachment,
		type CreatePayload
	} from '$lib/api/requests';
	import { ANGGARAN, PERUNTUKAN, PRIORITAS } from '$lib/config/workflow';
	import { blankItem } from '$lib/domain';
	import { fmtDate, fmtSize } from '$lib/format';
	import { fieldErrors, pengajuanSchema } from '$lib/schema';
	import { auth } from '$lib/state/auth.svelte';
	import { dataUrlToBlob } from '$lib/storage';
	import type {
		AnggaranKey,
		ItemBarang,
		LampiranMeta,
		OptionCard,
		PendingLampiran,
		PeruntukanKey,
		PrioritasKey,
		RiwayatEntry
	} from '$lib/types';
	import { cn } from '$lib/utils';

	// `?edit=<id>` switches this page from create to edit. A query param rather
	// than a dynamic route keeps the whole form on one prerendered page.
	const editId = $derived(page.url.searchParams.get('edit'));
	const isEdit = $derived(editId !== null);

	let judul = $state('');
	let departemen = $state('');
	let jenisAnggaran = $state<AnggaranKey>('opex');
	let peruntukan = $state<PeruntukanKey>('internal');
	let namaProyek = $state('');
	let prioritas = $state<PrioritasKey>('normal');
	let tanggalDibutuhkan = $state('');
	let justifikasi = $state('');
	let items = $state<ItemBarang[]>([blankItem()]);
	let lampiran = $state<PendingLampiran[]>([]);

	/** Files already stored on the server; only present when editing. */
	let existing = $state<LampiranMeta[]>([]);
	let removingId = $state<string | null>(null);

	// A rejected request is edited through this same form, so the page needs to
	// know which of the two it is: the wording differs, and the reviewer's note
	// has to be visible while the requester fixes what it complains about.
	let isRejected = $state(false);
	let alasanTolak = $state<RiwayatEntry | null>(null);

	let errors = $state<Record<string, string>>({});
	let submitting = $state(false);
	let loading = $state(false);
	let loadError = $state<string | null>(null);

	// Tracks which id the form was filled from, so the effect below loads once
	// per request rather than re-running on every state write it performs.
	let loadedFor: string | null = null;

	/** Back to a blank create form, for leaving edit mode without a remount. */
	function resetForm() {
		judul = '';
		departemen = '';
		jenisAnggaran = 'opex';
		peruntukan = 'internal';
		namaProyek = '';
		prioritas = 'normal';
		tanggalDibutuhkan = '';
		justifikasi = '';
		items = [blankItem()];
		lampiran = [];
		existing = [];
		isRejected = false;
		alasanTolak = null;
		errors = {};
		loadError = null;
	}

	$effect(() => {
		const id = editId;
		if (!id) {
			// `/buat?edit=x` and `/buat` are the same route, so navigating between
			// them reuses this component — without this the previous request's data
			// (and its rejection banner) would linger on a "new request" form.
			if (loadedFor !== null) {
				loadedFor = null;
				resetForm();
			}
			return;
		}
		if (loadedFor === id) return;
		loadedFor = id;
		void loadDraft(id);
	});

	async function loadDraft(id: string) {
		loading = true;
		loadError = null;
		try {
			const r = await getRequest(id);
			// The API allows edits in exactly these two states; anything in between
			// is with the reviewer and must not move under them.
			if (r.status !== 'draft' && r.status !== 'ditolak') {
				loadError = 'Pengajuan ini sedang diproses, jadi tidak bisa diubah.';
				return;
			}
			if (auth.user && r.pemohonId !== auth.user.id) {
				loadError = 'Pengajuan ini milik pemohon lain.';
				return;
			}
			isRejected = r.status === 'ditolak';
			// The newest rejection is the one being answered — earlier rounds are
			// history, so `riwayat` (oldest-first) is searched from the end.
			//
			// Saving a correction also appends a `ditolak` row, authored by the
			// requester and carrying the API's own "Request updated" text. Those
			// would shadow the real note, so the reviewer's entry is the one wanted:
			// anyone but the owner. The unfiltered entry is still a better fallback
			// than nothing if that ever comes up empty.
			const ditolak = [...r.riwayat].reverse().filter((h) => h.status === 'ditolak');
			alasanTolak = isRejected
				? (ditolak.find((h) => h.oleh !== r.pemohon) ?? ditolak[0] ?? null)
				: null;
			judul = r.judul;
			departemen = r.departemen;
			jenisAnggaran = r.jenisAnggaran;
			peruntukan = r.peruntukan;
			namaProyek = r.namaProyek ?? '';
			prioritas = r.prioritas;
			// The API returns a full timestamp; <input type="date"> wants yyyy-mm-dd.
			tanggalDibutuhkan = r.tanggalDibutuhkan ? r.tanggalDibutuhkan.slice(0, 10) : '';
			justifikasi = r.justifikasi;
			items = r.items.length > 0 ? r.items : [blankItem()];
			existing = r.lampiran;
		} catch (err) {
			loadError = getErrorMessage(err, 'Gagal memuat draft.');
		} finally {
			loading = false;
		}
	}

	async function removeExisting(l: LampiranMeta) {
		if (removingId) return;
		removingId = l.id;
		try {
			await deleteAttachment(l.id);
			existing = existing.filter((x) => x.id !== l.id);
			toast.success(`${l.nama} dihapus.`);
		} catch (err) {
			toast.error('Gagal menghapus lampiran', { description: getErrorMessage(err) });
		} finally {
			removingId = null;
		}
	}

	const anggaranOptions: OptionCard<AnggaranKey>[] = Object.entries(ANGGARAN).map(
		([value, meta]) => ({
			value: value as AnggaranKey,
			title: meta.label,
			desc: meta.desc,
			dot: meta.dot
		})
	);
	const peruntukanOptions: OptionCard<PeruntukanKey>[] = Object.entries(PERUNTUKAN).map(
		([value, meta]) => ({
			value: value as PeruntukanKey,
			title: meta.label,
			desc: meta.desc,
			icon: meta.icon
		})
	);
	const prioritasOptions = Object.entries(PRIORITAS).map(([value, meta]) => ({
		value,
		label: meta.label
	}));

	/** Uploads the newly picked files; returns the names that failed. */
	async function uploadPending(requestId: number): Promise<string[]> {
		const gagal: string[] = [];
		// One at a time: there are rarely many, and a partial failure stays easy
		// to report.
		for (const l of lampiran) {
			try {
				await uploadAttachment(requestId, await dataUrlToBlob(l.dataUrl), l.nama);
			} catch {
				gagal.push(l.nama);
			}
		}
		return gagal;
	}

	async function submit(asDraft: boolean) {
		if (submitting || loading) return;

		const parsed = pengajuanSchema.safeParse({
			judul,
			departemen,
			jenisAnggaran,
			peruntukan,
			namaProyek,
			prioritas,
			tanggalDibutuhkan,
			justifikasi,
			items
		});

		if (!parsed.success) {
			errors = fieldErrors(parsed.error);
			toast.error('Periksa kembali isian Anda', { description: Object.values(errors)[0] });
			return;
		}

		errors = {};
		submitting = true;
		const data = parsed.data;

		const payload: CreatePayload = {
			judul: data.judul,
			departemen: data.departemen,
			jenis_anggaran: data.jenisAnggaran,
			peruntukan: data.peruntukan,
			nama_proyek: data.peruntukan === 'penjualan' ? data.namaProyek : undefined,
			prioritas: data.prioritas,
			tanggal_dibutuhkan: data.tanggalDibutuhkan,
			justifikasi: data.justifikasi,
			// Only one admin exists, so no picker is shown — the backend fills the
			// default recipient. The field is still sent to satisfy the contract.
			pic_ids: [],
			items: data.items
				.filter((i) => i.nama.trim() && Number(i.qty) > 0)
				.map((i) => ({
					nama: i.nama.trim(),
					spesifikasi: i.spesifikasi,
					qty: Number(i.qty),
					satuan: i.satuan,
					harga_satuan: Number(i.hargaSatuan) || 0
				}))
		};

		try {
			let id: number;
			let kode = '';
			if (isEdit) {
				id = Number(editId);
				await updateRequest(String(id), payload);
			} else {
				const created = await createRequest(payload);
				id = created.id;
				kode = created.kode;
			}

			// Uploads need the id, so they can only run once the row exists.
			const gagal = await uploadPending(id);
			if (gagal.length > 0) {
				toast.warning('Sebagian lampiran gagal diunggah', { description: gagal.join(', ') });
			}

			// A request is always stored as a draft first; sending it for approval
			// is a separate call.
			let submitted = !asDraft;
			if (!asDraft) {
				try {
					await submitRequest(String(id));
				} catch {
					submitted = false;
					toast.warning('Perubahan tersimpan, status belum berubah', {
						description: 'Gagal mengajukan — coba ajukan lagi dari daftar.'
					});
				}
			}

			// A rejected request keeps that status until it is resubmitted, so the
			// "saved without submitting" case must not claim it went back to draft.
			toast.success(kode ? `${kode} tersimpan` : 'Perubahan tersimpan', {
				description: submitted
					? 'Pengajuan telah diajukan.'
					: isRejected
						? 'Belum diajukan ulang — statusnya masih ditolak.'
						: 'Disimpan sebagai draft.'
			});
			await goto('/daftar');
		} catch (err) {
			toast.error('Gagal menyimpan pengajuan', { description: getErrorMessage(err) });
		} finally {
			submitting = false;
		}
	}
</script>

<PageHead
	title={isRejected
		? 'Perbaiki Pengajuan yang Ditolak'
		: isEdit
			? 'Ubah Draft Pengajuan'
			: 'Buat Pengajuan Pembelian'}
	description={isRejected
		? 'Perbaiki sesuai catatan admin, lalu ajukan ulang.'
		: isEdit
			? 'Perbarui rincian draft, lalu simpan atau langsung ajukan.'
			: 'Isi rincian barang dan anggaran, lalu simpan sebagai draft atau langsung ajukan.'}
/>

{#if loading}
	<div class="text-muted-foreground flex items-center justify-center gap-2 py-13 text-[13px]">
		<LoaderCircle class="size-4 animate-spin" />
		Memuat pengajuan…
	</div>
{:else if loadError}
	<Card.Root class="max-w-4xl items-center px-5 py-13 text-center">
		<AlertTriangle class="text-destructive size-6" />
		<h3 class="mt-3 text-[15px] font-semibold">Pengajuan tidak bisa diubah</h3>
		<p class="text-muted-foreground mt-1 text-[13px]">{loadError}</p>
		<Button href="/daftar" variant="outline" size="sm" class="mt-4">Kembali ke daftar</Button>
	</Card.Root>
{:else}
	<!-- The note that prompted this edit, kept in view while the form is filled. -->
	{#if alasanTolak}
		<div
			class="border-status-ditolak/30 bg-status-ditolak-surface mb-4 max-w-4xl rounded-xl border p-4"
		>
			<div class="text-status-ditolak flex items-center gap-2 text-[12.5px] font-semibold">
				<AlertTriangle class="size-4 shrink-0" />
				Ditolak oleh {alasanTolak.oleh || 'admin'}
				{#if alasanTolak.waktu}
					· {fmtDate(alasanTolak.waktu)}
				{/if}
			</div>
			<p class="mt-1.5 text-[13.5px]">
				{alasanTolak.catatan || 'Tidak ada catatan yang disertakan.'}
			</p>
		</div>
	{/if}

	<Card.Root class="max-w-4xl gap-0 p-5.5">
		{#if Object.keys(errors).length > 0}
			<div
				class="bg-destructive/10 text-destructive mb-4 flex items-center gap-2 rounded-lg px-3.5 py-2.5 text-[12.5px]"
				role="alert"
			>
				<AlertTriangle class="size-4 shrink-0" />
				{Object.values(errors)[0]}
			</div>
		{/if}

		{@render section(1, 'Informasi Pengajuan')}
		<div class="mb-5.5 space-y-3.5">
			<div class="space-y-1.5">
				<Label for="judul">Judul pengajuan <span class="text-destructive">*</span></Label>
				<Input
					id="judul"
					bind:value={judul}
					placeholder="mis. Pengadaan laptop untuk tim desain"
					aria-invalid={Boolean(errors.judul)}
				/>
			</div>

			<div class="grid gap-3.5 sm:grid-cols-2">
				<div class="space-y-1.5">
					<!-- The requester is taken from the signed-in account server-side. -->
					<Label>Pemohon</Label>
					<div
						class="bg-muted/40 text-muted-foreground flex h-9 items-center rounded-md border px-3 text-[13.5px]"
					>
						{auth.user?.name ?? '—'}
					</div>
				</div>
				<div class="space-y-1.5">
					<Label for="departemen">Departemen <span class="text-destructive">*</span></Label>
					<Input
						id="departemen"
						bind:value={departemen}
						placeholder="mis. Penjualan"
						aria-invalid={Boolean(errors.departemen)}
					/>
				</div>
			</div>

			<div class="grid gap-3.5 sm:grid-cols-2">
				<div class="space-y-1.5">
					<Label for="prioritas">Prioritas</Label>
					<Select.Root
						type="single"
						bind:value={() => prioritas, (v) => (prioritas = v as PrioritasKey)}
					>
						<Select.Trigger id="prioritas" class="w-full">
							{PRIORITAS[prioritas].label}
						</Select.Trigger>
						<Select.Content>
							{#each prioritasOptions as opt (opt.value)}
								<Select.Item value={opt.value} label={opt.label} />
							{/each}
						</Select.Content>
					</Select.Root>
				</div>
				<div class="space-y-1.5">
					<Label for="tanggal">Tanggal dibutuhkan</Label>
					<Input id="tanggal" type="date" bind:value={tanggalDibutuhkan} />
				</div>
			</div>
		</div>

		{@render section(2, 'Klasifikasi Anggaran')}
		<div class="mb-5.5 space-y-4">
			<div class="space-y-2">
				<Label>Jenis anggaran</Label>
				<OptionCards options={anggaranOptions} bind:value={jenisAnggaran} name="Jenis anggaran" />
			</div>

			<div class="space-y-2">
				<Label>Peruntukan</Label>
				<OptionCards options={peruntukanOptions} bind:value={peruntukan} name="Peruntukan" />

				{#if peruntukan === 'penjualan'}
					<div
						class="bg-opex-surface border-opex-border animate-in fade-in slide-in-from-top-1 mt-3.5 rounded-xl border p-3.5"
					>
						<Label for="proyek" class="text-opex mb-2 flex items-center gap-1.5">
							<Briefcase class="size-3.5" />
							Nama proyek <span class="text-destructive">*</span>
						</Label>
						<Input
							id="proyek"
							bind:value={namaProyek}
							placeholder="mis. Pameran Trade Expo 2026 / Toko Cabang Antapani"
							aria-invalid={Boolean(errors.namaProyek)}
							class="bg-card"
						/>
					</div>
				{/if}
			</div>
		</div>

		{@render section(3, 'Rincian Barang')}
		<div class={cn('mb-5.5', errors.items && 'ring-destructive/40 rounded-lg ring-1')}>
			<ItemsTable bind:items />
		</div>

		{@render section(4, 'Justifikasi')}
		<div class="mb-5.5 space-y-1.5">
			<Label for="justifikasi">Alasan / kebutuhan</Label>
			<Textarea
				id="justifikasi"
				bind:value={justifikasi}
				placeholder="Jelaskan mengapa barang ini dibutuhkan…"
				class="min-h-[70px]"
			/>
		</div>

		{@render section(5, 'Lampiran Pendukung')}
		<div class="mb-5.5">
			{#if existing.length > 0}
				<div class="mb-3 flex flex-col gap-2">
					{#each existing as l (l.id)}
						<div class="bg-card flex items-center gap-3 rounded-[10px] border px-3 py-2.5">
							<span class="bg-muted grid size-8 shrink-0 place-items-center rounded-lg">
								<FileIcon class="size-4" />
							</span>
							<div class="min-w-0 flex-1">
								<div class="truncate text-[13px] font-semibold">{l.nama}</div>
								<div class="text-muted-foreground tabular font-mono text-[11px]">
									{fmtSize(l.ukuran)} · tersimpan
								</div>
							</div>
							<Button
								variant="ghost"
								size="icon"
								class="hover:text-destructive size-8"
								disabled={removingId !== null}
								onclick={() => removeExisting(l)}
								title="Hapus lampiran"
							>
								{#if removingId === l.id}
									<LoaderCircle class="size-4 animate-spin" />
								{:else}
									<X class="size-4" />
								{/if}
								<span class="sr-only">Hapus {l.nama}</span>
							</Button>
						</div>
					{/each}
				</div>
			{/if}
			<AttachmentPicker bind:lampiran />
		</div>

		<div class="flex flex-wrap justify-end gap-2.5">
			{#if isEdit}
				<Button href="/daftar" variant="ghost" disabled={submitting}>Batal</Button>
			{/if}
			<Button variant="outline" disabled={submitting} onclick={() => submit(true)}>
				{#if submitting}
					<LoaderCircle class="size-4 animate-spin" />
				{:else if isEdit}
					<Save class="size-4" />
				{/if}
				{isEdit ? 'Simpan Perubahan' : 'Simpan Draft'}
			</Button>
			<Button disabled={submitting} onclick={() => submit(false)}>
				{#if submitting}
					<LoaderCircle class="size-4 animate-spin" />
				{:else if isRejected}
					<RotateCcw class="size-4" />
				{:else}
					<Send class="size-4" />
				{/if}
				{isRejected ? 'Ajukan Ulang' : 'Ajukan'}
			</Button>
		</div>
	</Card.Root>
{/if}

{#snippet section(no: number, title: string)}
	<h2
		class="font-display text-primary mb-3.5 flex items-center gap-2 text-[13px] font-semibold tracking-widest uppercase"
	>
		<span
			class="bg-muted text-muted-foreground grid size-5 place-items-center rounded-md font-mono text-[11px]"
		>
			{no}
		</span>
		{title}
	</h2>
{/snippet}
