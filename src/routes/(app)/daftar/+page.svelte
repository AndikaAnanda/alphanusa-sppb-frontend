<script lang="ts">
	import PlusCircle from '@lucide/svelte/icons/circle-plus';
	import ClipboardList from '@lucide/svelte/icons/clipboard-list';
	import FileSpreadsheet from '@lucide/svelte/icons/file-spreadsheet';
	import LoaderCircle from '@lucide/svelte/icons/loader-circle';
	import RotateCcw from '@lucide/svelte/icons/rotate-ccw';
	import TriangleAlert from '@lucide/svelte/icons/triangle-alert';
	import { onMount } from 'svelte';

	import PageHead from '$lib/components/layout/page-head.svelte';
	import BulkActionBar from '$lib/components/requests/bulk-action-bar.svelte';
	import ExportDialog from '$lib/components/requests/export-dialog.svelte';
	import RequestCard from '$lib/components/requests/request-card.svelte';
	import RequestFilters from '$lib/components/requests/request-filters.svelte';
	import { Button } from '$lib/components/ui/button';
	import * as Card from '$lib/components/ui/card';
	import { Checkbox } from '$lib/components/ui/checkbox';
	import * as Pagination from '$lib/components/ui/pagination';
	import { auth } from '$lib/state/auth.svelte';
	import { requests } from '$lib/state/requests.svelte';

	onMount(() => {
		void requests.fetchList();
	});

	let exportOpen = $state(false);

	const list = $derived(requests.list);
	const meta = $derived(requests.meta);
	const pages = $derived(meta?.pages ?? 1);

	// Same test the detail sheet uses to show its action buttons — a pemohon has
	// nothing to bulk-apply, so they get the list exactly as it was.
	const canBulk = $derived(auth.isAdmin);
	const pageIds = $derived(list.map((r) => r.id));
	const allOnPageSelected = $derived(
		pageIds.length > 0 && pageIds.every((id) => requests.isSelected(id))
	);
</script>

<PageHead
	title="Daftar Pengajuan"
	description={auth.isAdmin
		? 'Kelola dan proses seluruh pengajuan pembelian barang.'
		: 'Pantau status pengajuan pembelian barang.'}
>
	{#snippet actions()}
		<Button variant="outline" size="sm" onclick={() => (exportOpen = true)}>
			<FileSpreadsheet class="size-4" />
			Ekspor Excel
		</Button>
		<Button href="/buat" size="sm">
			<PlusCircle class="size-4" />
			Buat Pengajuan
		</Button>
	{/snippet}
</PageHead>

<ExportDialog bind:open={exportOpen} />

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
	{#if canBulk}
		<BulkActionBar />
	{/if}

	<div class="mb-3 flex items-center gap-2.5">
		{#if canBulk}
			<Checkbox
				checked={allOnPageSelected}
				indeterminate={requests.selected.length > 0 && !allOnPageSelected}
				onCheckedChange={() => requests.toggleAll(pageIds)}
				aria-label="Pilih semua di halaman ini"
			/>
			<span class="text-muted-foreground text-xs">Pilih semua</span>
			<span class="text-muted-foreground/50 text-xs">·</span>
		{/if}
		<p class="text-muted-foreground flex items-center gap-2 text-xs">
			Menampilkan {list.length} dari {meta?.total ?? list.length} pengajuan
			{#if requests.loading}
				<LoaderCircle class="size-3 animate-spin" />
			{/if}
		</p>
	</div>

	{#each list as req (req.id)}
		<RequestCard
			{req}
			onOpen={(id) => void requests.openDetail(id)}
			selectable={canBulk}
			selected={requests.isSelected(req.id)}
			onToggle={(id) => requests.toggleSelect(id)}
		/>
	{/each}

	<!-- Always rendered, even at a single page: the controls disable themselves,
	     and keeping them in place stops the page height from shifting as filters
	     narrow the results. -->
	<Pagination.Root
		class="mt-4"
		count={meta?.total ?? list.length}
		perPage={requests.limit}
		page={requests.page}
		onPageChange={(p) => requests.setPage(p)}
	>
		{#snippet children({ pages: pageItems, currentPage })}
			<Pagination.Content>
				<Pagination.Item>
					<Pagination.PrevButton disabled={currentPage <= 1 || requests.loading} />
				</Pagination.Item>
				{#each pageItems as p (p.key)}
					<Pagination.Item>
						{#if p.type === 'ellipsis'}
							<Pagination.Ellipsis />
						{:else}
							<Pagination.Link page={p} isActive={currentPage === p.value} />
						{/if}
					</Pagination.Item>
				{/each}
				<Pagination.Item>
					<Pagination.NextButton disabled={currentPage >= pages || requests.loading} />
				</Pagination.Item>
			</Pagination.Content>
		{/snippet}
	</Pagination.Root>
{/if}
