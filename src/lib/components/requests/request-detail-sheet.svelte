<script lang="ts">
	import Briefcase from '@lucide/svelte/icons/briefcase';
	import RotateCcw from '@lucide/svelte/icons/rotate-ccw';
	import Send from '@lucide/svelte/icons/send';
	import Trash2 from '@lucide/svelte/icons/trash-2';
	import { toast } from 'svelte-sonner';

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
	import { fmtDate, fmtWhatsapp, rupiah, waLink } from '$lib/format';
	import { auth } from '$lib/state/auth.svelte';
	import { requests } from '$lib/state/requests.svelte';
	import type { StatusKey } from '$lib/types';
	import { cn } from '$lib/utils';

	const req = $derived(requests.open);
	const anggaran = $derived(req ? ANGGARAN[req.jenisAnggaran] : null);
	const peruntukan = $derived(req ? PERUNTUKAN[req.peruntukan] : null);

	/** Only logistik decides; the requester can resubmit or discard their own. */
	const actions = $derived(auth.isLogistik && req ? transitionsFor(req.status) : []);
	const canResubmit = $derived(!auth.isLogistik && req?.status === 'ditolak');
	const canDiscardDraft = $derived(!auth.isLogistik && req?.status === 'draft');
	const hasFooter = $derived(actions.length > 0 || canResubmit || canDiscardDraft);

	let note = $state('');

	function apply(to: StatusKey) {
		if (!req) return;
		requests.transition(req.id, to, auth.actorFor(req.pemohon), note.trim());
		note = '';
		toast.success(`${req.kode} diperbarui`, { description: `Status menjadi “${to}”.` });
	}

	function discard() {
		if (!req) return;
		const kode = req.kode;
		requests.remove(req.id);
		toast.success(`${kode} dihapus.`);
	}

	function onOpenChange(open: boolean) {
		if (!open) {
			requests.openId = null;
			note = '';
		}
	}
</script>

<Sheet.Root open={Boolean(req)} {onOpenChange}>
	{#if req && anggaran && peruntukan}
		{@const PeruntukanIcon = peruntukan.icon}
		<Sheet.Content
			side="right"
			class="bg-background flex w-full flex-col gap-0 p-0 sm:max-w-[560px]"
		>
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

			<ScrollArea class="flex-1">
				<div class="px-5 py-4.5">
					<dl class="grid grid-cols-1 gap-3 sm:grid-cols-2">
						<div class="bg-card rounded-[10px] border px-3 py-2.5">
							<dt class="text-muted-foreground text-[11px] font-medium">Pemohon</dt>
							<dd class="mt-0.5 text-[13.5px] font-semibold">{req.pemohon}</dd>
						</div>
						<div class="bg-card rounded-[10px] border px-3 py-2.5">
							<dt class="text-muted-foreground text-[11px] font-medium">Departemen</dt>
							<dd class="mt-0.5 text-[13.5px] font-semibold">{req.departemen}</dd>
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

						{#if req.picNama}
							<div class="bg-card rounded-[10px] border px-3 py-2.5 sm:col-span-2">
								<dt class="text-muted-foreground text-[11px] font-medium">PIC tujuan</dt>
								<dd class="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5">
									<span class="text-[13.5px] font-semibold">{req.picNama}</span>
									{#if req.picWhatsapp}
										<a
											href={waLink(req.picWhatsapp)}
											target="_blank"
											rel="noreferrer"
											class="text-muted-foreground hover:text-primary tabular font-mono text-[11.5px] underline underline-offset-2"
										>
											{fmtWhatsapp(req.picWhatsapp)}
										</a>
									{/if}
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
					<div class="flex flex-wrap gap-2.5">
						{#each actions as action (action.to)}
							{@const Icon = action.icon}
							<Button
								variant={action.variant}
								class={cn(action.class)}
								onclick={() => apply(action.to)}
							>
								<Icon class="size-4" />
								{action.label}
							</Button>
						{/each}

						{#if canDiscardDraft}
							<Button onclick={() => apply('diajukan')}>
								<Send class="size-4" />
								Ajukan ke Logistik
							</Button>
							<Button
								variant="outline"
								class="border-destructive/30 text-destructive hover:bg-destructive/10"
								onclick={discard}
							>
								<Trash2 class="size-4" />
								Hapus Draft
							</Button>
						{/if}

						{#if canResubmit}
							<Button onclick={() => apply('diajukan')}>
								<RotateCcw class="size-4" />
								Ajukan Ulang
							</Button>
						{/if}
					</div>
				</Sheet.Footer>
			{/if}
		</Sheet.Content>
	{/if}
</Sheet.Root>

{#snippet sectionLabel(text: string)}
	<h3
		class="font-display text-muted-foreground mt-5 mb-2.5 text-xs font-semibold tracking-wider uppercase"
	>
		{text}
	</h3>
{/snippet}
