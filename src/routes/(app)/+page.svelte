<script lang="ts">
	import Clock from '@lucide/svelte/icons/clock';
	import PackageCheck from '@lucide/svelte/icons/package-check';
	import RotateCcw from '@lucide/svelte/icons/rotate-ccw';
	import TriangleAlert from '@lucide/svelte/icons/triangle-alert';
	import Truck from '@lucide/svelte/icons/truck';
	import Wallet from '@lucide/svelte/icons/wallet';
	import { onMount } from 'svelte';

	import BudgetPanel from '$lib/components/dashboard/budget-panel.svelte';
	import QueuePanel from '$lib/components/dashboard/queue-panel.svelte';
	import StatCard from '$lib/components/dashboard/stat-card.svelte';
	import PageHead from '$lib/components/layout/page-head.svelte';
	import { Button } from '$lib/components/ui/button';
	import { rupiahShort } from '$lib/format';
	import { auth } from '$lib/state/auth.svelte';
	import { dashboard } from '$lib/state/dashboard.svelte';
	import { requests } from '$lib/state/requests.svelte';
	import type { DashboardBucket } from '$lib/types';

	onMount(() => {
		void dashboard.load();
	});

	const stats = $derived(dashboard.stats);

	/** Keeps the panels laid out while the first response is still on its way. */
	const empty: DashboardBucket = { count: 0, value: 0 };

	// A dash, not a zero — nothing has been counted yet, and "0" would be a lie.
	const show = (n: number | undefined) => n ?? '—';

	const activeCount = $derived(stats ? stats.pending + stats.approved + stats.processing : null);

	const cards = $derived([
		{
			label: 'Menunggu Persetujuan',
			value: show(stats?.pending),
			icon: Clock,
			tone: 'bg-status-diajukan-surface text-status-diajukan',
			hint: auth.isAdmin ? 'Perlu tindakan Anda' : 'Sedang direview'
		},
		{
			label: 'Sedang Diproses',
			value: show(stats?.processing),
			icon: Truck,
			tone: 'bg-status-diproses-surface text-status-diproses',
			hint: 'Dalam pengadaan'
		},
		{
			label: 'Selesai Diterima',
			value: show(stats?.received),
			icon: PackageCheck,
			tone: 'bg-status-diterima-surface text-status-diterima',
			hint: 'Barang sudah masuk'
		},
		{
			label: 'Nilai Aktif Berjalan',
			value: stats ? rupiahShort(stats.active_value) : '—',
			icon: Wallet,
			tone: 'bg-primary/10 text-primary',
			hint: activeCount === null ? 'Memuat…' : `${activeCount} pengajuan berjalan`
		}
	]);
</script>

<PageHead
	title="Dashboard"
	description="Ringkasan pengajuan pembelian barang dan nilai anggaran yang sedang berjalan."
/>

{#if dashboard.error}
	<div
		class="border-destructive/40 bg-destructive/5 mb-3.5 flex flex-wrap items-center gap-3 rounded-xl border p-3.5"
		role="alert"
	>
		<TriangleAlert class="text-destructive size-4 shrink-0" />
		<span class="flex-1 text-[13px]">{dashboard.error}</span>
		<Button
			variant="outline"
			size="sm"
			onclick={() => dashboard.load()}
			disabled={dashboard.loading}
		>
			<RotateCcw class="size-3.5" />
			Coba lagi
		</Button>
	</div>
{/if}

<div class="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
	{#each cards as card (card.label)}
		<StatCard {...card} />
	{/each}
</div>

<div class="mt-3.5 grid grid-cols-1 gap-3.5 lg:grid-cols-[1.4fr_1fr]">
	<BudgetPanel
		capex={stats?.capex ?? empty}
		opex={stats?.opex ?? empty}
		internal={stats?.internal ?? empty}
		penjualan={stats?.penjualan ?? empty}
	/>
	<!-- Still local: /dashboard returns figures only, and this panel needs the
	     requests themselves. It moves across with the /requests integration. -->
	<QueuePanel
		queue={requests.pending}
		isAdmin={auth.isAdmin}
		onOpen={(id) => (requests.openId = id)}
	/>
</div>
