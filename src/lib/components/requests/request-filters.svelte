<script lang="ts">
	import Search from '@lucide/svelte/icons/search';
	import X from '@lucide/svelte/icons/x';
	import { untrack } from 'svelte';

	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import * as Select from '$lib/components/ui/select';
	import { ANGGARAN, STATUS } from '$lib/config/workflow';
	import { requests } from '$lib/state/requests.svelte';
	import type { AnggaranKey, StatusKey } from '$lib/types';

	type Option = { value: string; label: string };

	const statusOptions: Option[] = [
		{ value: 'all', label: 'Semua Status' },
		...Object.entries(STATUS).map(([value, meta]) => ({ value, label: meta.label }))
	];
	const anggaranOptions: Option[] = [
		{ value: 'all', label: 'Semua Anggaran' },
		...Object.entries(ANGGARAN).map(([value, meta]) => ({ value, label: meta.label }))
	];

	const labelOf = (options: Option[], value: string) =>
		options.find((o) => o.value === value)?.label ?? options[0].label;

	// Local copy so the field stays responsive while the request it triggers is
	// still in flight; the store only hears about it once typing settles.
	let q = $state(requests.filters.q);
	let timer: ReturnType<typeof setTimeout> | null = null;

	function onSearch(value: string) {
		q = value;
		if (timer !== null) clearTimeout(timer);
		timer = setTimeout(() => {
			timer = null;
			requests.applyFilters({ q });
		}, 300);
	}

	function reset() {
		if (timer !== null) clearTimeout(timer);
		timer = null;
		q = '';
		requests.resetFilters();
	}

	// Adopt filter resets that bypass this component — e.g. the empty-state
	// "Reset filter" button on /daftar calls the store directly. Depends only on
	// the store value (local `q` is untracked) so it never fires mid-typing and
	// clobbers an in-progress query before its debounce settles.
	$effect(() => {
		const storeQ = requests.filters.q;
		if (timer === null && untrack(() => q) !== storeQ) q = storeQ;
	});
</script>

<div class="mb-4 flex flex-wrap items-center gap-2.5">
	<div class="relative w-full min-w-[200px] sm:w-auto sm:flex-1">
		<Search class="text-muted-foreground pointer-events-none absolute top-2.5 left-3 size-4" />
		<Input
			value={q}
			oninput={(e) => onSearch(e.currentTarget.value)}
			placeholder="Cari judul atau kode…"
			aria-label="Cari pengajuan"
			class="bg-card h-9.5 pl-9"
		/>
	</div>

	<Select.Root
		type="single"
		bind:value={
			() => requests.filters.status,
			(v) => requests.applyFilters({ status: v as StatusKey | 'all' })
		}
	>
		<Select.Trigger class="bg-card h-9.5 w-full sm:w-[190px]" aria-label="Filter status">
			{labelOf(statusOptions, requests.filters.status)}
		</Select.Trigger>
		<Select.Content>
			{#each statusOptions as opt (opt.value)}
				<Select.Item value={opt.value} label={opt.label} />
			{/each}
		</Select.Content>
	</Select.Root>

	<Select.Root
		type="single"
		bind:value={
			() => requests.filters.anggaran,
			(v) => requests.applyFilters({ anggaran: v as AnggaranKey | 'all' })
		}
	>
		<Select.Trigger class="bg-card h-9.5 w-full sm:w-[165px]" aria-label="Filter anggaran">
			{labelOf(anggaranOptions, requests.filters.anggaran)}
		</Select.Trigger>
		<Select.Content>
			{#each anggaranOptions as opt (opt.value)}
				<Select.Item value={opt.value} label={opt.label} />
			{/each}
		</Select.Content>
	</Select.Root>

	{#if requests.hasActiveFilters}
		<Button variant="ghost" size="sm" onclick={reset}>
			<X class="size-3.5" />
			Reset
		</Button>
	{/if}
</div>
