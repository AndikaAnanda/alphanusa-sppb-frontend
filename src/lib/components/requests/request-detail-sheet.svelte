<script lang="ts">
	import { goto } from '$app/navigation';
	import Briefcase from '@lucide/svelte/icons/briefcase';
	import FileIcon from '@lucide/svelte/icons/file';
	import LoaderCircle from '@lucide/svelte/icons/loader-circle';
	import Paperclip from '@lucide/svelte/icons/paperclip';
	import Pencil from '@lucide/svelte/icons/pencil';
	import RotateCcw from '@lucide/svelte/icons/rotate-ccw';
	import Send from '@lucide/svelte/icons/send';
	import Trash2 from '@lucide/svelte/icons/trash-2';
	import TriangleAlert from '@lucide/svelte/icons/triangle-alert';
	import X from '@lucide/svelte/icons/x';
	import { toast } from 'svelte-sonner';

	import { getErrorMessage } from '$lib/api/client';
	import { uploadAttachment } from '$lib/api/requests';
	import AnggaranChip from '$lib/components/chips/anggaran-chip.svelte';
	import PrioritasChip from '$lib/components/chips/prioritas-chip.svelte';
	import StatusChip from '$lib/components/chips/status-chip.svelte';
	import AttachmentRow from '$lib/components/requests/attachment-row.svelte';
	import StatusTimeline from '$lib/components/requests/status-timeline.svelte';
	import { Button } from '$lib/components/ui/button';
	import { ScrollArea } from '$lib/components/ui/scroll-area';
	import * as Sheet from '$lib/components/ui/sheet';
	import { Textarea } from '$lib/components/ui/textarea';
	import { ANGGARAN, PERUNTUKAN } from '$lib/config/workflow';
	import { subtotalOf, totalOf, transitionsFor } from '$lib/domain';
	import { fmtDate, fmtSize, rupiah } from '$lib/format';
	import { auth } from '$lib/state/auth.svelte';
	import { requests } from '$lib/state/requests.svelte';
	import { MAX_FILE } from '$lib/storage';
	import { users } from '$lib/state/users.svelte';
	import type { StatusKey } from '$lib/types';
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

	let note = $state('');
	let acting = $state(false);
	/** Picked but not sent yet; they go up as part of marking the request received. */
	let receiptFiles = $state<File[]>([]);
	let fileInput: HTMLInputElement | null = $state(null);

	function pickFiles(event: Event) {
		const input = event.currentTarget as HTMLInputElement;
		const picked = Array.from(input.files ?? []);
		// Reset first so re-picking the same file still fires a change event.
		input.value = '';
		if (picked.length === 0) return;

		const tooBig = picked.filter((f) => f.size > MAX_FILE);
		if (tooBig.length > 0) {
			toast.error(`${tooBig.length} berkas dilewati`, {
				description: `Maksimal ${fmtSize(MAX_FILE)} per berkas: ${tooBig
					.map((f) => f.name)
					.join(', ')}`
			});
		}
		receiptFiles = [...receiptFiles, ...picked.filter((f) => f.size <= MAX_FILE)];
	}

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
					{#each req.items as item (item.id)}
						<div class="bg-card mb-2 flex justify-between gap-3 rounded-[10px] border px-3 py-2.5">
							<div class="min-w-0">
								<div class="text-[13.5px] font-semibold">{item.nama}</div>
								{#if item.spesifikasi}
									<div class="text-muted-foreground mt-0.5 text-[11.5px]">{item.spesifikasi}</div>
								{/if}
								<div class="text-muted-foreground tabular mt-1 font-mono text-[11.5px]">
									{item.qty}
									{item.satuan} × {rupiah(Number(item.hargaSatuan))}
								</div>
							</div>
							<div class="tabular font-mono text-[13.5px] font-semibold whitespace-nowrap">
								{rupiah(subtotalOf(item))}
							</div>
						</div>
					{/each}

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
							placeholder="Catatan (opsional) — mis. alasan penolakan / nomor PO…"
							aria-label="Catatan"
							class="min-h-11 resize-y"
						/>
					{/if}

					{#if canAttachOnReceive}
						<input bind:this={fileInput} type="file" multiple hidden onchange={pickFiles} />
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
							{#each receiptFiles as file, i (`${file.name}:${i}`)}
								<div class="bg-muted/40 flex items-center gap-2 rounded-lg border px-2.5 py-1.5">
									<FileIcon class="size-3.5 shrink-0" />
									<span class="min-w-0 flex-1 truncate text-[12.5px] font-medium">{file.name}</span>
									<span class="text-muted-foreground tabular font-mono text-[11px]">
										{fmtSize(file.size)}
									</span>
									<Button
										variant="ghost"
										size="icon"
										class="hover:text-destructive size-7"
										disabled={acting}
										onclick={() => (receiptFiles = receiptFiles.filter((_, n) => n !== i))}
									>
										<X class="size-3.5" />
										<span class="sr-only">Hapus {file.name}</span>
									</Button>
								</div>
							{/each}
						</div>
					{/if}
					<div class="flex flex-wrap gap-2.5">
						{#each actions as action (action.to)}
							{@const Icon = action.icon}
							<Button
								variant={action.variant}
								class={cn(action.class)}
								disabled={acting}
								onclick={() => apply(action.to)}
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

{#snippet sectionLabel(text: string)}
	<h3
		class="font-display text-muted-foreground mt-5 mb-2.5 text-xs font-semibold tracking-wider uppercase"
	>
		{text}
	</h3>
{/snippet}
