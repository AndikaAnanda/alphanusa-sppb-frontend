<script lang="ts">
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import PlusCircle from '@lucide/svelte/icons/circle-plus';
	import ClipboardList from '@lucide/svelte/icons/clipboard-list';
	import LoaderCircle from '@lucide/svelte/icons/loader-circle';
	import RotateCcw from '@lucide/svelte/icons/rotate-ccw';
	import TriangleAlert from '@lucide/svelte/icons/triangle-alert';
	import { onMount } from 'svelte';

	import PageHead from '$lib/components/layout/page-head.svelte';
	import RequestCard from '$lib/components/requests/request-card.svelte';
	import RequestFilters from '$lib/components/requests/request-filters.svelte';
	import { Button } from '$lib/components/ui/button';
	import * as Card from '$lib/components/ui/card';
	import { auth } from '$lib/state/auth.svelte';
	import { requests } from '$lib/state/requests.svelte';

	onMount(() => {
		void requests.fetchList();
	});

	const list = $derived(requests.list);
	const meta = $derived(requests.meta);
	const pages = $derived(meta?.pages ?? 1);
</script>

<PageHead
	title="Daftar Pengajuan"
	description={auth.isAdmin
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

{#if requests.error}
	<div
		class="border-destructive/40 bg-destructive/5 mb-3.5 flex flex-wrap items-center gap-3 rounded-xl border p-3.5"
		role="alert"
	>
		<TriangleAlert class="text-destructive size-4 shrink-0" />
		<span class="flex-1 text-[13px]">{requests.error}</span>
		<Button
			variant="outline"
			size="sm"
			onclick={() => requests.fetchList()}
			disabled={requests.loading}
		>
			<RotateCcw class="size-3.5" />
			Coba lagi
		</Button>
	</div>
{:else if requests.loading && list.length === 0}
	<div class="text-muted-foreground flex items-center justify-center gap-2 py-13 text-[13px]">
		<LoaderCircle class="size-4 animate-spin" />
		Memuat pengajuan…
	</div>
{:else if list.length === 0}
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
	<p class="text-muted-foreground mb-3 flex items-center gap-2 text-xs">
		Menampilkan {list.length} dari {meta?.total ?? list.length} pengajuan
		{#if requests.loading}
			<LoaderCircle class="size-3 animate-spin" />
		{/if}
	</p>

	{#each list as req (req.id)}
		<RequestCard {req} onOpen={(id) => void requests.openDetail(id)} />
	{/each}

	{#if pages > 1}
		<div class="mt-4 flex items-center justify-center gap-3">
			<Button
				variant="outline"
				size="sm"
				disabled={requests.page <= 1 || requests.loading}
				onclick={() => requests.setPage(requests.page - 1)}
			>
				<ChevronLeft class="size-3.5" />
				Sebelumnya
			</Button>
			<span class="text-muted-foreground text-xs">
				Halaman {requests.page} dari {pages}
			</span>
			<Button
				variant="outline"
				size="sm"
				disabled={requests.page >= pages || requests.loading}
				onclick={() => requests.setPage(requests.page + 1)}
			>
				Berikutnya
				<ChevronRight class="size-3.5" />
			</Button>
		</div>
	{/if}
{/if}
