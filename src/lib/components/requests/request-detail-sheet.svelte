<script lang="ts">
	import { goto } from '$app/navigation';
	import Briefcase from '@lucide/svelte/icons/briefcase';
	import Eye from '@lucide/svelte/icons/eye';
	import LoaderCircle from '@lucide/svelte/icons/loader-circle';
	import Paperclip from '@lucide/svelte/icons/paperclip';
	import Pencil from '@lucide/svelte/icons/pencil';
	import PlusCircle from '@lucide/svelte/icons/circle-plus';
	import Save from '@lucide/svelte/icons/save';
	import RotateCcw from '@lucide/svelte/icons/rotate-ccw';
	import Send from '@lucide/svelte/icons/send';
	import Trash2 from '@lucide/svelte/icons/trash-2';
	import TriangleAlert from '@lucide/svelte/icons/triangle-alert';
	import X from '@lucide/svelte/icons/x';
	import { toast } from 'svelte-sonner';

	import { getErrorMessage } from '$lib/api/client';
	import {
		addRequestItem,
		deleteRequestItem,
		patchRequestItem,
		setItemsPaid,
		uploadAttachment,
		type CreateItemPayload
	} from '$lib/api/requests';
	import AnggaranChip from '$lib/components/chips/anggaran-chip.svelte';
	import PrioritasChip from '$lib/components/chips/prioritas-chip.svelte';
	import StatusChip from '$lib/components/chips/status-chip.svelte';
	import AttachmentPreview from '$lib/components/requests/attachment-preview.svelte';
	import AttachmentRow from '$lib/components/requests/attachment-row.svelte';
	import StatusTimeline from '$lib/components/requests/status-timeline.svelte';
	import { Button } from '$lib/components/ui/button';
	import { Checkbox } from '$lib/components/ui/checkbox';
	import { Input } from '$lib/components/ui/input';
	import { ScrollArea } from '$lib/components/ui/scroll-area';
	import * as Sheet from '$lib/components/ui/sheet';
	import { Textarea } from '$lib/components/ui/textarea';
	import * as Dialog from '$lib/components/ui/dialog';
	import { ANGGARAN, PERUNTUKAN, STATUS, type Transition } from '$lib/config/workflow';
	import { subtotalOf, totalOf, transitionsFor } from '$lib/domain';
	import { fmtDate, fmtSize, rupiah } from '$lib/format';
	import { kindIcon, previewKind } from '$lib/preview';
	import { auth } from '$lib/state/auth.svelte';
	import { requests } from '$lib/state/requests.svelte';
	import { MAX_FILE } from '$lib/storage';
	import { users } from '$lib/state/users.svelte';
	import type { ItemBarang, StatusKey } from '$lib/types';
	import { cn } from '$lib/utils';

	const req = $derived(requests.open);
	const anggaran = $derived(req ? ANGGARAN[req.jenisAnggaran] : null);
	const peruntukan = $derived(req ? PERUNTUKAN[req.peruntukan] : null);

	/** Only the admin decides; the owner manages their own draft or rejection. */
	const actions = $derived(auth.isAdmin && req ? transitionsFor(req.status) : []);
	// Ownership, not role: an admin files requests too, and those drafts are
	// theirs to edit — while someone else's draft is not, whatever the role.
	const isOwner = $derived(Boolean(req && auth.user && req.pemohonId === auth.user.id));
	const canResubmit = $derived(isOwner && req?.status === 'ditolak');
	const canEditDraft = $derived(isOwner && req?.status === 'draft');
	const hasFooter = $derived(actions.length > 0 || canResubmit || canEditDraft);
	/** Closing the loop is where proof of delivery belongs — a receipt, a photo. */
	const canAttachOnReceive = $derived(actions.some((a) => a.to === 'diterima'));

	// Items become the admin's to manage while the request is being processed:
	// prices get corrected to what was actually quoted, and each purchase is
	// ticked off as it is paid. `diproses` only — the server rejects item writes
	// in every other status (verified 2026-08-12), and payment can't precede
	// "Mulai Proses" anyway. Drafts stay with the owner via the edit form.
	const canEditItems = $derived(auth.isAdmin && req?.status === 'diproses');
	/**
	 * Server state only — unsaved ticks don't count. This is what locks
	 * "Tandai Diterima": a request closes only after every item is paid for.
	 */
	const hasUnpaid = $derived(Boolean(req && req.items.some((i) => !i.dibayar)));

	/** Ticks not yet sent, keyed by item id; absent means "as the server has it". */
	let pendingPaid = $state<Record<string, boolean>>({});
	const paidDirty = $derived(Object.keys(pendingPaid).length > 0);
	let itemBusy = $state(false);

	/**
	 * The note and files that go with the next progress save. They are their own
	 * state, apart from the footer's `note`, which belongs to status changes.
	 */
	let progressNote = $state('');
	let progressFiles = $state<File[]>([]);
	let progressInput: HTMLInputElement | null = $state(null);
	/**
	 * The server takes a note or files only alongside at least one item change,
	 * so they can be typed ahead but not saved on their own.
	 */
	const progressWaitsOnTick = $derived(
		!paidDirty && (Boolean(progressNote.trim()) || progressFiles.length > 0)
	);

	/** The row being edited inline, or 'new' for the add-item row. */
	let editItemId = $state<string | null>(null);
	let fNama = $state('');
	let fSpek = $state('');
	let fQty = $state('');
	let fSatuan = $state('');
	let fHarga = $state('');

	function togglePaid(item: ItemBarang) {
		const next = !(pendingPaid[item.id] ?? item.dibayar);
		if (next === item.dibayar) {
			// Back to what the server already has — nothing to send for this row.
			const { [item.id]: _, ...rest } = pendingPaid;
			pendingPaid = rest;
		} else {
			pendingPaid = { ...pendingPaid, [item.id]: next };
		}
	}

	/**
	 * The history entry the server writes for a save names every item touched
	 * as "Pembayaran item: …", whether it was ticked or un-ticked. Until it
	 * records the direction itself, the un-ticked ones are named in the note.
	 */
	function untickedNote(changes: { id: string; pay: boolean }[]): string | undefined {
		const names = changes
			.filter((c) => !c.pay)
			.map((c) => req?.items.find((i) => i.id === c.id)?.nama)
			.filter((n): n is string => Boolean(n));
		return names.length > 0 ? `Batal dibayar: ${names.join(', ')}.` : undefined;
	}

	async function saveProgress() {
		if (!req || itemBusy || !paidDirty) return;
		const id = req.id;
		const changes = Object.entries(pendingPaid).map(([itemId, pay]) => ({ id: itemId, pay }));
		itemBusy = true;
		try {
			await setItemsPaid(id, changes, {
				notes: progressNote,
				files: progressFiles,
				annotation: untickedNote(changes)
			});
			// Accepted, so the note and files are on the server now. They go even
			// if the check below finds a tick that didn't stick — sending them again
			// with the retry would record the same note and upload the same files twice.
			progressNote = '';
			progressFiles = [];
			await requests.openDetail(id);
			// The pay route has answered 200 without persisting before (a swallowed
			// DB error server-side), so success is judged by what came back, not by
			// the status code.
			const fresh = requests.detail;
			const failed = changes.filter((c) => {
				const item = fresh?.items.find((i) => i.id === c.id);
				return item !== undefined && item.dibayar !== c.pay;
			});
			if (failed.length > 0) {
				toast.error('Tanda bayar tidak tersimpan', {
					description: `${failed.length} barang kembali ke nilai semula — coba lagi, atau laporkan ke tim backend.`
				});
				pendingPaid = Object.fromEntries(failed.map((c) => [c.id, c.pay]));
			} else {
				pendingPaid = {};
				toast.success('Progres disimpan.', {
					description: 'Tercatat di Riwayat Status.'
				});
			}
		} catch (err) {
			toast.error('Gagal menyimpan progres', { description: getErrorMessage(err) });
		} finally {
			itemBusy = false;
		}
	}

	function startEditItem(item: ItemBarang) {
		editItemId = item.id;
		fNama = item.nama;
		fSpek = item.spesifikasi;
		fQty = String(item.qty);
		fSatuan = item.satuan;
		fHarga = String(item.hargaSatuan);
	}

	function startAddItem() {
		editItemId = 'new';
		fNama = '';
		fSpek = '';
		fQty = '1';
		fSatuan = 'unit';
		fHarga = '';
	}

	const cancelEditItem = () => (editItemId = null);

	/** null when a field is invalid — the same rules the create form applies. */
	function itemPayload(): CreateItemPayload | null {
		const qty = Number(fQty);
		const harga = Number(fHarga);
		if (!fNama.trim() || !fSatuan.trim()) return null;
		if (!Number.isFinite(qty) || qty <= 0) return null;
		if (!Number.isFinite(harga) || harga < 0) return null;
		return {
			nama: fNama.trim(),
			spesifikasi: fSpek.trim() || undefined,
			qty,
			satuan: fSatuan.trim(),
			harga_satuan: harga
		};
	}

	async function saveEditItem() {
		if (!req || itemBusy || editItemId === null) return;
		const payload = itemPayload();
		if (!payload) {
			toast.error('Periksa isian barang', {
				description: 'Nama dan satuan wajib diisi; jumlah harus lebih dari 0.'
			});
			return;
		}
		const id = req.id;
		const isNew = editItemId === 'new';
		itemBusy = true;
		try {
			if (isNew) {
				await addRequestItem(id, payload);
			} else {
				await patchRequestItem(id, editItemId, payload);
			}
			editItemId = null;
			await requests.openDetail(id);
			toast.success(isNew ? 'Barang ditambahkan.' : 'Barang diperbarui.');
		} catch (err) {
			toast.error(isNew ? 'Gagal menambah barang' : 'Gagal memperbarui barang', {
				description: getErrorMessage(err)
			});
		} finally {
			itemBusy = false;
		}
	}

	async function removeItem(item: ItemBarang) {
		if (!req || itemBusy) return;
		const id = req.id;
		itemBusy = true;
		try {
			await deleteRequestItem(id, item.id);
			await requests.openDetail(id);
			toast.success(`${item.nama} dihapus dari rincian.`);
		} catch (err) {
			toast.error('Gagal menghapus barang', { description: getErrorMessage(err) });
		} finally {
			itemBusy = false;
		}
	}

	let note = $state('');
	let acting = $state(false);
	/** Picked but not sent yet; they go up as part of marking the request received. */
	let receiptFiles = $state<File[]>([]);
	let fileInput: HTMLInputElement | null = $state(null);

	/** A picked file not uploaded yet, opened in the preview straight from memory. */
	let previewFile = $state.raw<File | null>(null);
	let previewOpen = $state(false);
	function openPreview(file: File) {
		previewFile = file;
		previewOpen = true;
	}

	/** The files just picked, minus any over the size limit (reported in a toast). */
	function takeFiles(event: Event): File[] {
		const input = event.currentTarget as HTMLInputElement;
		const picked = Array.from(input.files ?? []);
		// Reset first so re-picking the same file still fires a change event.
		input.value = '';

		const tooBig = picked.filter((f) => f.size > MAX_FILE);
		if (tooBig.length > 0) {
			toast.error(`${tooBig.length} berkas dilewati`, {
				description: `Maksimal ${fmtSize(MAX_FILE)} per berkas: ${tooBig
					.map((f) => f.name)
					.join(', ')}`
			});
		}
		return picked.filter((f) => f.size <= MAX_FILE);
	}

	const pickReceiptFiles = (e: Event) => (receiptFiles = [...receiptFiles, ...takeFiles(e)]);
	const pickProgressFiles = (e: Event) => (progressFiles = [...progressFiles, ...takeFiles(e)]);

	async function apply(to: StatusKey) {
		if (!req || acting) return;
		const kode = req.kode;
		const id = req.id;
		acting = true;
		try {
			// Files go up before the status moves: one that outlives a failed
			// transition can be reused on retry, and clearing the list on success
			// keeps that retry from uploading the same file twice.
			if (to === 'diterima' && receiptFiles.length > 0) {
				try {
					for (const file of receiptFiles) {
						await uploadAttachment(Number(id), file, file.name);
					}
					receiptFiles = [];
				} catch (err) {
					toast.error('Gagal mengunggah lampiran', { description: getErrorMessage(err) });
					return;
				}
			}
			await requests.transition(id, to, auth.actorFor(req.pemohon), note.trim());
			note = '';
			toast.success(`${kode} diperbarui`, { description: `Status menjadi “${to}”.` });
		} catch (err) {
			toast.error('Gagal memperbarui status', { description: getErrorMessage(err) });
		} finally {
			acting = false;
		}
	}

	/** A correction waiting on the confirmation dialog — see `Transition.correction`. */
	let confirming = $state<Transition | null>(null);
	/** Set when a correction was tried without a reason; flags the note field. */
	let noteMissing = $state(false);
	let confirmNote = $state('');

	function runAction(action: Transition) {
		if (!action.correction) {
			void apply(action.to);
			return;
		}
		if (!note.trim()) {
			noteMissing = true;
			toast.error('Alasan wajib diisi', {
				description: 'Tulis alasan penolakan di kolom catatan sebelum menolak.'
			});
			return;
		}
		noteMissing = false;
		// Snapshot: apply() clears `note` on success while the dialog is still
		// animating out, which would otherwise flash an empty quote.
		confirmNote = note.trim();
		confirming = action;
	}

	async function confirmCorrection() {
		if (!confirming) return;
		await apply(confirming.to);
		confirming = null;
	}

	async function discard() {
		if (!req || acting) return;
		const kode = req.kode;
		acting = true;
		try {
			await requests.remove(req.id);
			toast.success(`${kode} dihapus.`);
		} catch (err) {
			toast.error('Gagal menghapus pengajuan', { description: getErrorMessage(err) });
		} finally {
			acting = false;
		}
	}

	/** Opens the create form in edit mode — used for drafts and rejections alike. */
	function openEditor() {
		if (!req) return;
		const id = req.id;
		// Close first: the sheet is mounted globally, so it would otherwise stay
		// open on top of the edit form.
		requests.closeDetail();
		void goto(`/buat?edit=${id}`);
	}

	function onOpenChange(open: boolean) {
		if (!open) {
			requests.closeDetail();
			note = '';
			receiptFiles = [];
			pendingPaid = {};
			progressNote = '';
			progressFiles = [];
			editItemId = null;
		}
	}
</script>

<!-- Opens on the id, not the loaded request, so the panel can show its own
     loading state instead of appearing only once the fetch lands. -->
<Sheet.Root open={Boolean(requests.openId)} {onOpenChange}>
	<Sheet.Content side="right" class="bg-background flex w-full flex-col gap-0 p-0 sm:max-w-[560px]">
		{#if requests.detailLoading}
			<Sheet.Header class="bg-card gap-0 border-b p-5 pr-14">
				<Sheet.Title class="font-display text-[17px] font-semibold">Memuat…</Sheet.Title>
				<Sheet.Description class="sr-only">Memuat rincian pengajuan</Sheet.Description>
			</Sheet.Header>
			<div class="text-muted-foreground flex flex-1 items-center justify-center gap-2 text-[13px]">
				<LoaderCircle class="size-4 animate-spin" />
				Memuat rincian…
			</div>
		{:else if requests.detailError}
			<Sheet.Header class="bg-card gap-0 border-b p-5 pr-14">
				<Sheet.Title class="font-display text-[17px] font-semibold">Gagal memuat</Sheet.Title>
				<Sheet.Description class="sr-only">Rincian pengajuan gagal dimuat</Sheet.Description>
			</Sheet.Header>
			<div class="flex flex-1 flex-col items-center justify-center gap-3 px-6 text-center">
				<TriangleAlert class="text-destructive size-6" />
				<p class="text-[13px]">{requests.detailError}</p>
				<Button
					variant="outline"
					size="sm"
					onclick={() => requests.openId && requests.openDetail(requests.openId)}
				>
					<RotateCcw class="size-3.5" />
					Coba lagi
				</Button>
			</div>
		{:else if req && anggaran && peruntukan}
			{@const PeruntukanIcon = peruntukan.icon}
			<Sheet.Header class="bg-card gap-0 border-b p-5 pr-14">
				<div class="flex flex-wrap items-center gap-2">
					<span class="text-muted-foreground font-mono text-[11.5px] font-semibold">
						{req.kode}
					</span>
					<StatusChip status={req.status} />
				</div>
				<Sheet.Title class="font-display mt-1.5 text-[17px] font-semibold">
					{req.judul}
				</Sheet.Title>
				<Sheet.Description class="sr-only">
					Rincian pengajuan pembelian {req.kode}
				</Sheet.Description>
				<div class="mt-2 flex flex-wrap gap-2">
					<AnggaranChip anggaran={req.jenisAnggaran} />
					<PrioritasChip prioritas={req.prioritas} />
				</div>
			</Sheet.Header>

			<ScrollArea class="min-h-0 flex-1">
				<div class="px-5 py-4.5">
					<dl class="grid grid-cols-1 gap-3 sm:grid-cols-2">
						<div class="bg-card rounded-[10px] border px-3 py-2.5">
							<dt class="text-muted-foreground text-[11px] font-medium">Pemohon</dt>
							<dd class="mt-0.5 text-[13.5px] font-semibold">{req.pemohon || '—'}</dd>
						</div>
						<div class="bg-card rounded-[10px] border px-3 py-2.5">
							<dt class="text-muted-foreground text-[11px] font-medium">Departemen</dt>
							<dd class="mt-0.5 text-[13.5px] font-semibold">{req.departemen || '—'}</dd>
						</div>
						<div class="bg-card rounded-[10px] border px-3 py-2.5">
							<dt class="text-muted-foreground text-[11px] font-medium">Peruntukan</dt>
							<dd class="mt-0.5 flex items-center gap-1.5 text-[13.5px] font-semibold">
								<PeruntukanIcon class="size-3.5" />
								{peruntukan.short}
							</dd>
						</div>
						<div class="bg-card rounded-[10px] border px-3 py-2.5">
							<dt class="text-muted-foreground text-[11px] font-medium">Jenis anggaran</dt>
							<dd class="mt-0.5 text-[13.5px] font-semibold">
								{anggaran.label} · {anggaran.desc}
							</dd>
						</div>

						{#if req.picIds.length > 0}
							<div class="bg-card rounded-[10px] border px-3 py-2.5 sm:col-span-2">
								<dt class="text-muted-foreground text-[11px] font-medium">Admin dituju</dt>
								<dd class="mt-1 flex flex-wrap gap-1.5">
									{#each req.picIds as id (id)}
										<span class="bg-muted rounded-full px-2 py-0.5 text-[12px] font-medium">
											{users.nameOf(id)}
										</span>
									{/each}
								</dd>
							</div>
						{/if}

						{#if req.peruntukan === 'penjualan' && req.namaProyek}
							<div
								class="bg-opex-surface border-opex-border rounded-[10px] border px-3 py-2.5 sm:col-span-2"
							>
								<dt class="text-opex flex items-center gap-1.5 text-[11px] font-medium">
									<Briefcase class="size-3.5" />
									Proyek
								</dt>
								<dd class="mt-0.5 text-[13.5px] font-semibold">{req.namaProyek}</dd>
							</div>
						{/if}

						<div class="bg-card rounded-[10px] border px-3 py-2.5">
							<dt class="text-muted-foreground text-[11px] font-medium">Tanggal dibutuhkan</dt>
							<dd class="mt-0.5 text-[13.5px] font-semibold">{fmtDate(req.tanggalDibutuhkan)}</dd>
						</div>
						<div class="bg-card rounded-[10px] border px-3 py-2.5">
							<dt class="text-muted-foreground text-[11px] font-medium">Diajukan</dt>
							<dd class="mt-0.5 text-[13.5px] font-semibold">{fmtDate(req.dibuatPada)}</dd>
						</div>
					</dl>

					{@render sectionLabel('Rincian Barang')}
					{#if canEditItems}
						<p class="text-muted-foreground mb-2 text-[11.5px]">
							Centang barang yang sudah dibayar, tambahkan catatan atau bukti bila perlu, lalu
							simpan progres. Harga dan rincian lain juga bisa diubah di sini.
						</p>
					{/if}
					{#each req.items as item (item.id)}
						{#if editItemId === item.id}
							{@render itemEditor(false)}
						{:else}
							<div
								class="bg-card mb-2 flex items-start justify-between gap-3 rounded-[10px] border px-3 py-2.5"
							>
								{#if canEditItems}
									<Checkbox
										class="mt-0.5"
										checked={pendingPaid[item.id] ?? item.dibayar}
										disabled={itemBusy}
										onCheckedChange={() => togglePaid(item)}
										aria-label={`Tandai ${item.nama} sudah dibayar`}
									/>
								{/if}
								<div class="min-w-0 flex-1">
									<div class="flex flex-wrap items-center gap-1.5">
										<span class="text-[13.5px] font-semibold">{item.nama}</span>
										{#if pendingPaid[item.id] ?? item.dibayar}
											<span
												class="bg-status-diterima-surface text-status-diterima rounded px-1.5 py-px text-[10px] font-semibold"
											>
												Dibayar{pendingPaid[item.id] !== undefined ? ' — belum disimpan' : ''}
											</span>
										{/if}
									</div>
									{#if item.spesifikasi}
										<div class="text-muted-foreground mt-0.5 text-[11.5px]">{item.spesifikasi}</div>
									{/if}
									<div class="text-muted-foreground tabular mt-1 font-mono text-[11.5px]">
										{item.qty}
										{item.satuan} × {rupiah(Number(item.hargaSatuan))}
									</div>
								</div>
								<div class="flex shrink-0 flex-col items-end gap-1.5">
									<div class="tabular font-mono text-[13.5px] font-semibold whitespace-nowrap">
										{rupiah(subtotalOf(item))}
									</div>
									{#if canEditItems}
										<div class="flex gap-1">
											<Button
												variant="ghost"
												size="icon"
												class="size-7"
												disabled={itemBusy}
												onclick={() => startEditItem(item)}
											>
												<Pencil class="size-3.5" />
												<span class="sr-only">Ubah {item.nama}</span>
											</Button>
											<Button
												variant="ghost"
												size="icon"
												class="hover:text-destructive size-7"
												disabled={itemBusy || req.items.length <= 1}
												onclick={() => removeItem(item)}
											>
												<Trash2 class="size-3.5" />
												<span class="sr-only">Hapus {item.nama}</span>
											</Button>
										</div>
									{/if}
								</div>
							</div>
						{/if}
					{/each}

					{#if canEditItems}
						{#if editItemId === 'new'}
							{@render itemEditor(true)}
						{/if}
						{#if editItemId !== 'new'}
							<Button
								variant="outline"
								size="sm"
								class="mt-1"
								disabled={itemBusy}
								onclick={startAddItem}
							>
								<PlusCircle class="size-3.5" />
								Tambah Barang
							</Button>
						{/if}

						<!-- One save = one entry in Riwayat Status: the ticks changed since the
						     last save, plus this note and these files. -->
						<div class="bg-card mt-3 flex flex-col gap-2.5 rounded-[10px] border p-3">
							<div>
								<div class="text-[13px] font-semibold">Simpan Progres</div>
								<p class="text-muted-foreground mt-0.5 text-[11.5px]">
									Setiap simpanan tercatat di Riwayat Status, lengkap dengan catatan dan buktinya.
								</p>
							</div>
							<Textarea
								bind:value={progressNote}
								placeholder="Catatan progres (opsional) — mis. DP ke vendor A, no. transfer…"
								aria-label="Catatan progres"
								class="min-h-11 resize-y"
								disabled={itemBusy}
							/>
							<input
								bind:this={progressInput}
								type="file"
								multiple
								hidden
								onchange={pickProgressFiles}
							/>
							<Button
								variant="outline"
								size="sm"
								class="self-start"
								disabled={itemBusy}
								onclick={() => progressInput?.click()}
							>
								<Paperclip class="size-3.5" />
								Lampirkan bukti
							</Button>
							{@render pendingFileList(
								progressFiles,
								(i) => (progressFiles = progressFiles.filter((_, n) => n !== i)),
								itemBusy
							)}
							{#if progressWaitsOnTick}
								<p class="text-muted-foreground text-[11.5px]">
									Centang atau batalkan centang minimal satu barang untuk menyimpan catatan dan
									lampiran.
								</p>
							{/if}
							<Button
								size="sm"
								class="self-start"
								disabled={itemBusy || !paidDirty}
								onclick={saveProgress}
							>
								{#if itemBusy}
									<LoaderCircle class="size-3.5 animate-spin" />
								{:else}
									<Save class="size-3.5" />
								{/if}
								Simpan Progres{paidDirty ? ` (${Object.keys(pendingPaid).length} barang)` : ''}
							</Button>
						</div>
					{/if}

					<div class="mt-3.5 flex items-center justify-between border-t pt-3.5">
						<span class="text-sm font-semibold">Total estimasi</span>
						<span class="tabular font-mono text-[19px] font-semibold">{rupiah(totalOf(req))}</span>
					</div>

					{#if req.justifikasi}
						{@render sectionLabel('Justifikasi')}
						<p class="bg-card rounded-[10px] border px-3.5 py-3 text-[13.5px]">
							{req.justifikasi}
						</p>
					{/if}

					{#if req.lampiran.length > 0}
						{@render sectionLabel(`Lampiran (${req.lampiran.length})`)}
						<div class="flex flex-col gap-2">
							{#each req.lampiran as l (l.id)}
								<AttachmentRow lampiran={l} />
							{/each}
						</div>
					{/if}

					{@render sectionLabel('Riwayat Status')}
					<StatusTimeline riwayat={req.riwayat} />
				</div>
			</ScrollArea>

			{#if hasFooter}
				<Sheet.Footer class="bg-card gap-2.5 border-t p-4">
					{#if actions.length > 0}
						<Textarea
							bind:value={note}
							placeholder={actions.some((a) => a.correction)
								? 'Catatan — wajib diisi bila menolak; opsional untuk aksi lain…'
								: 'Catatan (opsional) — mis. alasan penolakan / nomor PO…'}
							aria-label="Catatan"
							aria-invalid={noteMissing && !note.trim()}
							class="min-h-11 resize-y"
						/>
					{/if}

					{#if canAttachOnReceive}
						<input bind:this={fileInput} type="file" multiple hidden onchange={pickReceiptFiles} />
						<div class="flex flex-col gap-2">
							<Button
								variant="outline"
								size="sm"
								class="self-start"
								disabled={acting}
								onclick={() => fileInput?.click()}
							>
								<Paperclip class="size-4" />
								Lampirkan bukti terima
							</Button>
							{@render pendingFileList(
								receiptFiles,
								(i) => (receiptFiles = receiptFiles.filter((_, n) => n !== i)),
								acting
							)}
						</div>
					{/if}
					{#if actions.some((a) => a.to === 'diterima') && hasUnpaid}
						<p class="text-muted-foreground text-[11.5px]">
							Tandai semua barang sudah dibayar dulu sebelum pengajuan bisa ditandai diterima.
						</p>
					{/if}
					<div class="flex flex-wrap gap-2.5">
						{#each actions as action (action.to)}
							{@const Icon = action.icon}
							<Button
								variant={action.variant}
								class={cn(action.class)}
								disabled={acting || (action.to === 'diterima' && hasUnpaid)}
								onclick={() => runAction(action)}
							>
								<Icon class="size-4" />
								{action.label}
							</Button>
						{/each}

						{#if canEditDraft}
							<Button disabled={acting} onclick={() => apply('diajukan')}>
								<Send class="size-4" />
								Ajukan ke Admin
							</Button>
							<Button variant="outline" disabled={acting} onclick={openEditor}>
								<Pencil class="size-4" />
								Ubah Draft
							</Button>
							<Button
								variant="outline"
								class="border-destructive/30 text-destructive hover:bg-destructive/10"
								disabled={acting}
								onclick={discard}
							>
								<Trash2 class="size-4" />
								Hapus Draft
							</Button>
						{/if}

						<!-- Straight to the form: resubmitting a rejection unchanged rarely
						     helps, and the form is also where the reviewer's note is shown. -->
						{#if canResubmit}
							<Button disabled={acting} onclick={openEditor}>
								<Pencil class="size-4" />
								Perbaiki & Ajukan Ulang
							</Button>
						{/if}
					</div>
				</Sheet.Footer>
			{/if}
		{/if}
	</Sheet.Content>
</Sheet.Root>

<Dialog.Root open={Boolean(confirming)} onOpenChange={(o) => !o && !acting && (confirming = null)}>
	<Dialog.Content>
		<Dialog.Header>
			<Dialog.Title>Tolak pengajuan ini?</Dialog.Title>
			<Dialog.Description>
				<span class="text-foreground font-semibold">{req?.kode}</span> sedang berstatus
				<span class="text-foreground font-semibold">{req ? STATUS[req.status].label : ''}</span>.
				Setelah ditolak, pemohon bisa memperbaiki lalu mengajukannya ulang.
			</Dialog.Description>
		</Dialog.Header>
		<!-- Resubmitting goes through the edit form, which replaces every item, so
		     the paid marks recorded during processing do not survive it. -->
		{#if req?.items.some((i) => i.dibayar)}
			<p class="text-muted-foreground text-[12.5px]">
				Ada barang yang sudah ditandai dibayar. Tanda itu akan hilang bila pemohon mengajukan ulang;
				riwayat pembayarannya tetap tercatat.
			</p>
		{/if}
		<p class="bg-muted/40 rounded-lg border px-3 py-2 text-[13px]">“{confirmNote}”</p>
		<Dialog.Footer>
			<Button variant="outline" onclick={() => (confirming = null)} disabled={acting}>Batal</Button>
			<Button
				class="bg-destructive hover:bg-destructive/90 text-white"
				onclick={confirmCorrection}
				disabled={acting}
			>
				{#if acting}
					<LoaderCircle class="size-4 animate-spin" />
					Menolak…
				{:else}
					<X class="size-4" />
					Tolak
				{/if}
			</Button>
		</Dialog.Footer>
	</Dialog.Content>
</Dialog.Root>

{#if previewFile}
	{@const file = previewFile}
	<AttachmentPreview
		bind:open={previewOpen}
		nama={file.name}
		ukuran={file.size}
		tipe={file.type}
		load={() => Promise.resolve(file)}
	/>
{/if}

{#snippet pendingFileList(files: File[], onRemove: (index: number) => void, disabled: boolean)}
	{#each files as file, i (`${file.name}:${i}`)}
		{@const previewable = previewKind(file.type, file.name) !== null}
		{@const Icon = kindIcon(previewKind(file.type, file.name))}
		<div class="bg-muted/40 flex items-center gap-2 rounded-lg border px-2.5 py-1.5">
			<Icon class="size-3.5 shrink-0" />
			{#if previewable}
				<!-- Mouse shortcut; the eye button below is the keyboard's way in. -->
				<button
					type="button"
					tabindex="-1"
					class="focus-visible:ring-ring/50 min-w-0 flex-1 cursor-pointer truncate rounded-sm text-left text-[12.5px] font-medium underline-offset-2 outline-none hover:underline focus-visible:ring-[3px]"
					onclick={() => openPreview(file)}
					title="Pratinjau {file.name}"
				>
					{file.name}
				</button>
			{:else}
				<span class="min-w-0 flex-1 truncate text-[12.5px] font-medium">{file.name}</span>
			{/if}
			<span class="text-muted-foreground tabular font-mono text-[11px]">
				{fmtSize(file.size)}
			</span>
			{#if previewable}
				<Button
					variant="ghost"
					size="icon"
					class="size-7"
					onclick={() => openPreview(file)}
					title="Pratinjau"
				>
					<Eye class="size-3.5" />
					<span class="sr-only">Pratinjau {file.name}</span>
				</Button>
			{/if}
			<Button
				variant="ghost"
				size="icon"
				class="hover:text-destructive size-7"
				{disabled}
				onclick={() => onRemove(i)}
			>
				<X class="size-3.5" />
				<span class="sr-only">Hapus {file.name}</span>
			</Button>
		</div>
	{/each}
{/snippet}

{#snippet sectionLabel(text: string)}
	<h3
		class="font-display text-muted-foreground mt-5 mb-2.5 text-xs font-semibold tracking-wider uppercase"
	>
		{text}
	</h3>
{/snippet}

{#snippet itemEditor(isNew: boolean)}
	<div class="bg-card mb-2 flex flex-col gap-2 rounded-[10px] border px-3 py-2.5">
		<div class="text-[12px] font-semibold">{isNew ? 'Barang baru' : 'Ubah barang'}</div>
		<Input bind:value={fNama} placeholder="Nama barang" aria-label="Nama barang" class="h-8.5" />
		<Input
			bind:value={fSpek}
			placeholder="Spesifikasi (opsional)"
			aria-label="Spesifikasi"
			class="h-8.5"
		/>
		<div class="grid grid-cols-3 gap-2">
			<Input
				bind:value={fQty}
				type="number"
				min="1"
				placeholder="Jumlah"
				aria-label="Jumlah"
				class="h-8.5"
			/>
			<Input bind:value={fSatuan} placeholder="Satuan" aria-label="Satuan" class="h-8.5" />
			<Input
				bind:value={fHarga}
				type="number"
				min="0"
				placeholder="Harga satuan"
				aria-label="Harga satuan"
				class="h-8.5"
			/>
		</div>
		<div class="flex justify-end gap-2">
			<Button variant="ghost" size="sm" disabled={itemBusy} onclick={cancelEditItem}>Batal</Button>
			<Button size="sm" disabled={itemBusy} onclick={saveEditItem}>
				{#if itemBusy}
					<LoaderCircle class="size-3.5 animate-spin" />
				{:else}
					<Save class="size-3.5" />
				{/if}
				Simpan
			</Button>
		</div>
	</div>
{/snippet}
