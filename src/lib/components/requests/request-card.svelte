<script lang="ts">
	import Boxes from '@lucide/svelte/icons/boxes';
	import Calendar from '@lucide/svelte/icons/calendar';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import Paperclip from '@lucide/svelte/icons/paperclip';
	import User from '@lucide/svelte/icons/user';

	import AnggaranChip from '$lib/components/chips/anggaran-chip.svelte';
	import PrioritasChip from '$lib/components/chips/prioritas-chip.svelte';
	import StatusChip from '$lib/components/chips/status-chip.svelte';
	import { Checkbox } from '$lib/components/ui/checkbox';
	import { ANGGARAN, PERUNTUKAN } from '$lib/config/workflow';
	import { totalOf } from '$lib/domain';
	import { fmtDate, rupiah } from '$lib/format';
	import type { PurchaseRequest } from '$lib/types';
	import { cn } from '$lib/utils';

	let {
		req,
		onOpen,
		selectable = false,
		selected = false,
		onToggle
	}: {
		req: PurchaseRequest;
		onOpen: (id: string) => void;
		/** Off by default, so every caller but /daftar renders exactly as before. */
		selectable?: boolean;
		selected?: boolean;
		onToggle?: (id: string) => void;
	} = $props();

	const anggaran = $derived(ANGGARAN[req.jenisAnggaran]);
	const peruntukan = $derived(PERUNTUKAN[req.peruntukan]);
	const PeruntukanIcon = $derived(peruntukan.icon);
</script>

<!-- The checkbox has to sit outside the button, not inside it: a control nested
     in a <button> is invalid HTML and its click would race the card's onOpen. So
     this wrapper owns the frame, and the button covers everything but the tick. -->
<div
	class={cn(
		'bg-card hover:border-primary/40 mb-3 flex items-stretch overflow-hidden rounded-xl border transition-all hover:shadow-sm max-md:flex-wrap',
		selected && 'border-primary/60 ring-primary/20 ring-2'
	)}
>
	<!-- Colour spine encodes the budget class at a glance down the whole list. -->
	<span class={cn('w-[5px] shrink-0 max-md:h-[5px] max-md:w-full', anggaran.spine)}></span>

	{#if selectable}
		<div class="flex shrink-0 items-center pl-3 max-md:py-2.5">
			<Checkbox
				checked={selected}
				onCheckedChange={() => onToggle?.(req.id)}
				aria-label={`Pilih ${req.kode}`}
			/>
		</div>
	{/if}

	<button
		type="button"
		onclick={() => onOpen(req.id)}
		class="flex min-w-0 flex-1 items-stretch text-left max-md:flex-wrap"
	>
		<div class="min-w-0 flex-1 px-4 py-3.5">
			<div class="flex flex-wrap items-center gap-2">
				<span class="text-muted-foreground font-mono text-[11.5px] font-semibold">{req.kode}</span>
				<StatusChip status={req.status} />
				<AnggaranChip anggaran={req.jenisAnggaran} />
				<PrioritasChip prioritas={req.prioritas} />
			</div>

			<div class="font-display mt-1.5 text-[15px] font-semibold">{req.judul}</div>

			<div class="text-muted-foreground mt-2 flex flex-wrap gap-x-3.5 gap-y-1 text-xs">
				<span class="flex items-center gap-1.5"><User class="size-3" />{req.pemohon}</span>
				<span class="flex items-center gap-1.5">
					<PeruntukanIcon class="size-3" />{peruntukan.short}
				</span>
				<span class="flex items-center gap-1.5">
					<Boxes class="size-3" />{req.items.length} item
				</span>
				<span class="flex items-center gap-1.5">
					<Calendar class="size-3" />{fmtDate(req.tanggalDibutuhkan)}
				</span>
				{#if req.lampiran.length > 0}
					<span class="flex items-center gap-1.5">
						<Paperclip class="size-3" />{req.lampiran.length} lampiran
					</span>
				{/if}
			</div>
		</div>

		<div
			class="flex shrink-0 flex-col items-end justify-center gap-1.5 border-l px-4 py-3.5 max-md:w-full max-md:flex-row max-md:items-center max-md:justify-between max-md:border-t max-md:border-l-0"
		>
			<div class="tabular text-right font-mono text-[15.5px] font-semibold whitespace-nowrap">
				{rupiah(totalOf(req))}
				<small class="text-muted-foreground block text-[11px] font-normal">estimasi</small>
			</div>
			<ChevronRight class="text-muted-foreground size-4" />
		</div>
	</button>
</div>
