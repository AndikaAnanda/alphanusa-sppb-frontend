<script lang="ts">
	import Building2 from '@lucide/svelte/icons/building-2';
	import ShoppingCart from '@lucide/svelte/icons/shopping-cart';

	import * as Card from '$lib/components/ui/card';
	import { rupiah, rupiahShort } from '$lib/format';
	import type { DashboardBucket } from '$lib/types';

	// The API aggregates these now, so this component only lays them out.
	let {
		capex,
		opex,
		internal,
		penjualan
	}: {
		capex: DashboardBucket;
		opex: DashboardBucket;
		internal: DashboardBucket;
		penjualan: DashboardBucket;
	} = $props();

	const total = $derived(capex.value + opex.value);
	// An even split reads better than a collapsed bar when nothing is in flight.
	const capexPct = $derived(total ? (capex.value / total) * 100 : 50);
</script>

<Card.Root class="gap-0 p-[18px]">
	<h3 class="text-sm font-semibold">Nilai Anggaran Berjalan</h3>
	<p class="text-muted-foreground mt-0.5 mb-4 text-xs">
		Total pengajuan aktif dipecah menurut klasifikasi anggaran
	</p>

	<div class="bg-muted flex h-[15px] overflow-hidden rounded-lg" role="presentation">
		<span class="bg-capex block h-full transition-all" style="width:{capexPct}%"></span>
		<span class="bg-opex block h-full transition-all" style="width:{100 - capexPct}%"></span>
	</div>

	<div class="mt-3.5 flex flex-wrap gap-5">
		<div class="flex items-start gap-2.5">
			<span class="bg-capex mt-1 size-2.5 shrink-0 rounded-sm"></span>
			<div>
				<div class="text-muted-foreground text-xs font-medium">CapEx · Belanja Modal</div>
				<div class="tabular font-mono text-[15px] font-semibold">{rupiah(capex.value)}</div>
				<div class="text-muted-foreground text-[11px]">{capex.count} pengajuan</div>
			</div>
		</div>
		<div class="flex items-start gap-2.5">
			<span class="bg-opex mt-1 size-2.5 shrink-0 rounded-sm"></span>
			<div>
				<div class="text-muted-foreground text-xs font-medium">OpEx · Belanja Operasional</div>
				<div class="tabular font-mono text-[15px] font-semibold">{rupiah(opex.value)}</div>
				<div class="text-muted-foreground text-[11px]">{opex.count} pengajuan</div>
			</div>
		</div>
	</div>

	<div class="mt-[18px] flex gap-2.5">
		<div class="flex-1 rounded-[10px] border p-3.5">
			<div class="text-muted-foreground flex items-center gap-1.5 text-[11.5px] font-medium">
				<Building2 class="size-3.5" />
				Kebutuhan Internal Kantor
			</div>
			<div class="font-display mt-1.5 text-xl font-semibold">{internal.count}</div>
			<div class="text-muted-foreground tabular mt-0.5 font-mono text-[11.5px]">
				{rupiahShort(internal.value)} berjalan
			</div>
		</div>
		<div class="flex-1 rounded-[10px] border p-3.5">
			<div class="text-muted-foreground flex items-center gap-1.5 text-[11.5px] font-medium">
				<ShoppingCart class="size-3.5" />
				Kebutuhan Penjualan
			</div>
			<div class="font-display mt-1.5 text-xl font-semibold">{penjualan.count}</div>
			<div class="text-muted-foreground tabular mt-0.5 font-mono text-[11.5px]">
				{rupiahShort(penjualan.value)} berjalan
			</div>
		</div>
	</div>
</Card.Root>
