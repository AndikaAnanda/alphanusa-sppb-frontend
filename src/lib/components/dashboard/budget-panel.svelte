<script lang="ts">
	import Building2 from '@lucide/svelte/icons/building-2';
	import ShoppingCart from '@lucide/svelte/icons/shopping-cart';

	import * as Card from '$lib/components/ui/card';
	import { totalOf } from '$lib/domain';
	import { rupiah, rupiahShort } from '$lib/format';
	import type { PurchaseRequest } from '$lib/types';

	let { active, all }: { active: PurchaseRequest[]; all: PurchaseRequest[] } = $props();

	const sum = (list: PurchaseRequest[]) => list.reduce((s, r) => s + totalOf(r), 0);

	const capex = $derived(active.filter((r) => r.jenisAnggaran === 'capex'));
	const opex = $derived(active.filter((r) => r.jenisAnggaran === 'opex'));
	const capexVal = $derived(sum(capex));
	const opexVal = $derived(sum(opex));
	const total = $derived(capexVal + opexVal);
	// An even split reads better than a collapsed bar when nothing is in flight.
	const capexPct = $derived(total ? (capexVal / total) * 100 : 50);

	const internal = $derived(all.filter((r) => r.peruntukan === 'internal'));
	const penjualan = $derived(all.filter((r) => r.peruntukan === 'penjualan'));
	const internalVal = $derived(sum(active.filter((r) => r.peruntukan === 'internal')));
	const penjualanVal = $derived(sum(active.filter((r) => r.peruntukan === 'penjualan')));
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
				<div class="tabular font-mono text-[15px] font-semibold">{rupiah(capexVal)}</div>
				<div class="text-muted-foreground text-[11px]">{capex.length} pengajuan</div>
			</div>
		</div>
		<div class="flex items-start gap-2.5">
			<span class="bg-opex mt-1 size-2.5 shrink-0 rounded-sm"></span>
			<div>
				<div class="text-muted-foreground text-xs font-medium">OpEx · Belanja Operasional</div>
				<div class="tabular font-mono text-[15px] font-semibold">{rupiah(opexVal)}</div>
				<div class="text-muted-foreground text-[11px]">{opex.length} pengajuan</div>
			</div>
		</div>
	</div>

	<div class="mt-[18px] flex gap-2.5">
		<div class="flex-1 rounded-[10px] border p-3.5">
			<div class="text-muted-foreground flex items-center gap-1.5 text-[11.5px] font-medium">
				<Building2 class="size-3.5" />
				Kebutuhan Internal Kantor
			</div>
			<div class="font-display mt-1.5 text-xl font-semibold">{internal.length}</div>
			<div class="text-muted-foreground tabular mt-0.5 font-mono text-[11.5px]">
				{rupiahShort(internalVal)} berjalan
			</div>
		</div>
		<div class="flex-1 rounded-[10px] border p-3.5">
			<div class="text-muted-foreground flex items-center gap-1.5 text-[11.5px] font-medium">
				<ShoppingCart class="size-3.5" />
				Kebutuhan Penjualan
			</div>
			<div class="font-display mt-1.5 text-xl font-semibold">{penjualan.length}</div>
			<div class="text-muted-foreground tabular mt-0.5 font-mono text-[11.5px]">
				{rupiahShort(penjualanVal)} berjalan
			</div>
		</div>
	</div>
</Card.Root>
