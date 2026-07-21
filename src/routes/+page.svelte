<script lang="ts">
	import Clock from '@lucide/svelte/icons/clock';
	import PackageCheck from '@lucide/svelte/icons/package-check';
	import Truck from '@lucide/svelte/icons/truck';
	import Wallet from '@lucide/svelte/icons/wallet';

	import BudgetPanel from '$lib/components/dashboard/budget-panel.svelte';
	import QueuePanel from '$lib/components/dashboard/queue-panel.svelte';
	import StatCard from '$lib/components/dashboard/stat-card.svelte';
	import PageHead from '$lib/components/layout/page-head.svelte';
	import { rupiahShort } from '$lib/format';
	import { requests } from '$lib/state/requests.svelte';
	import { session } from '$lib/state/session.svelte';

	const active = $derived(requests.active);
	const activeValue = $derived(requests.totalValue(active));

	const stats = $derived([
		{
			label: 'Menunggu Persetujuan',
			value: requests.pending.length,
			icon: Clock,
			tone: 'bg-status-diajukan-surface text-status-diajukan',
			hint: session.isLogistik ? 'Perlu tindakan Anda' : 'Sedang direview'
		},
		{
			label: 'Sedang Diproses',
			value: requests.countByStatus('diproses'),
			icon: Truck,
			tone: 'bg-status-diproses-surface text-status-diproses',
			hint: 'Dalam pengadaan'
		},
		{
			label: 'Selesai Diterima',
			value: requests.countByStatus('diterima'),
			icon: PackageCheck,
			tone: 'bg-status-diterima-surface text-status-diterima',
			hint: 'Barang sudah masuk'
		},
		{
			label: 'Nilai Aktif Berjalan',
			value: rupiahShort(activeValue),
			icon: Wallet,
			tone: 'bg-primary/10 text-primary',
			hint: `${active.length} pengajuan berjalan`
		}
	]);
</script>

<PageHead
	title="Dashboard"
	description="Ringkasan pengajuan pembelian barang dan nilai anggaran yang sedang berjalan."
/>

<div class="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
	{#each stats as stat (stat.label)}
		<StatCard {...stat} />
	{/each}
</div>

<div class="mt-3.5 grid grid-cols-1 gap-3.5 lg:grid-cols-[1.4fr_1fr]">
	<BudgetPanel {active} all={requests.items} />
	<QueuePanel
		queue={requests.pending}
		isLogistik={session.isLogistik}
		onOpen={(id) => (requests.openId = id)}
	/>
</div>
