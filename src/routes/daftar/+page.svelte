<script lang="ts">
	import ClipboardList from '@lucide/svelte/icons/clipboard-list';
	import PlusCircle from '@lucide/svelte/icons/circle-plus';

	import PageHead from '$lib/components/layout/page-head.svelte';
	import RequestCard from '$lib/components/requests/request-card.svelte';
	import RequestFilters from '$lib/components/requests/request-filters.svelte';
	import { Button } from '$lib/components/ui/button';
	import * as Card from '$lib/components/ui/card';
	import { rupiah } from '$lib/format';
	import { requests } from '$lib/state/requests.svelte';
	import { session } from '$lib/state/session.svelte';

	const list = $derived(requests.filtered);
	const listValue = $derived(requests.totalValue(list));
</script>

<PageHead
	title="Daftar Pengajuan"
	description={session.isLogistik
		? 'Kelola dan proses seluruh pengajuan pembelian barang.'
		: 'Pantau status pengajuan pembelian barang.'}
>
	{#snippet actions()}
		<Button href="/buat" size="sm">
			<PlusCircle class="size-4" />
			Buat Pengajuan
		</Button>
	{/snippet}
</PageHead>

<RequestFilters />

{#if list.length === 0}
	<Card.Root class="items-center px-5 py-13 text-center">
		<div class="bg-muted text-muted-foreground grid size-13 place-items-center rounded-xl">
			<ClipboardList class="size-6" />
		</div>
		<h3 class="mt-3.5 text-[15px] font-semibold">Belum ada pengajuan yang cocok</h3>
		<p class="text-muted-foreground mt-1 text-[13px]">
			{requests.hasActiveFilters
				? 'Ubah atau reset filter untuk melihat pengajuan lain.'
				: 'Buat pengajuan pembelian baru untuk memulai.'}
		</p>
		<div class="mt-4 flex gap-2">
			{#if requests.hasActiveFilters}
				<Button variant="outline" size="sm" onclick={() => requests.resetFilters()}>
					Reset filter
				</Button>
			{/if}
			<Button href="/buat" size="sm">
				<PlusCircle class="size-4" />
				Buat Pengajuan
			</Button>
		</div>
	</Card.Root>
{:else}
	<p class="text-muted-foreground mb-3 text-xs">
		Menampilkan {list.length} dari {requests.items.length} pengajuan · total
		<span class="tabular text-foreground font-mono font-semibold">{rupiah(listValue)}</span>
	</p>

	{#each list as req (req.id)}
		<RequestCard {req} onOpen={(id) => (requests.openId = id)} />
	{/each}
{/if}
