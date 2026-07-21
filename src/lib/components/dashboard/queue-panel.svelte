<script lang="ts">
	import ArrowRight from '@lucide/svelte/icons/arrow-right';
	import Check from '@lucide/svelte/icons/check';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';

	import AnggaranChip from '$lib/components/chips/anggaran-chip.svelte';
	import PrioritasChip from '$lib/components/chips/prioritas-chip.svelte';
	import { Button } from '$lib/components/ui/button';
	import * as Card from '$lib/components/ui/card';
	import { totalOf } from '$lib/domain';
	import { rupiahShort } from '$lib/format';
	import type { PurchaseRequest } from '$lib/types';

	let {
		queue,
		isLogistik,
		onOpen
	}: {
		queue: PurchaseRequest[];
		isLogistik: boolean;
		onOpen: (id: string) => void;
	} = $props();

	const preview = $derived(queue.slice(0, 4));
</script>

<Card.Root class="gap-0 p-[18px]">
	<h3 class="text-sm font-semibold">
		{isLogistik ? 'Perlu Ditindaklanjuti' : 'Menunggu Persetujuan'}
	</h3>
	<p class="text-muted-foreground mt-0.5 mb-4 text-xs">
		{isLogistik ? 'Pengajuan yang menunggu keputusan Anda' : 'Pengajuan Anda yang sedang direview'}
	</p>

	{#if queue.length === 0}
		<div class="text-muted-foreground py-6 text-center text-[13px]">
			<Check class="mx-auto size-6.5 opacity-50" />
			<div class="mt-2">Tidak ada antrean. Semua beres.</div>
		</div>
	{:else}
		<ul>
			{#each preview as req (req.id)}
				<li>
					<button
						type="button"
						onclick={() => onOpen(req.id)}
						class="hover:bg-accent/50 flex w-full items-center gap-3 border-b px-1 py-2.5 text-left transition-colors"
					>
						<div class="min-w-0 flex-1">
							<div class="flex flex-wrap items-center gap-2">
								<span class="text-muted-foreground font-mono text-[11.5px] font-semibold">
									{req.kode}
								</span>
								<AnggaranChip anggaran={req.jenisAnggaran} />
								<PrioritasChip prioritas={req.prioritas} />
							</div>
							<div class="mt-1 truncate text-[13.5px] font-semibold">{req.judul}</div>
						</div>
						<span class="tabular font-mono text-[13.5px] font-semibold whitespace-nowrap">
							{rupiahShort(totalOf(req))}
						</span>
						<ChevronRight class="text-muted-foreground size-4 shrink-0" />
					</button>
				</li>
			{/each}
		</ul>

		<Button href="/daftar" variant="outline" size="sm" class="mt-3.5 w-full">
			Lihat semua pengajuan
			<ArrowRight class="size-3.5" />
		</Button>
	{/if}
</Card.Root>
