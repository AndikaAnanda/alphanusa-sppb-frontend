<script lang="ts">
	import Search from '@lucide/svelte/icons/search';
	import X from '@lucide/svelte/icons/x';

	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import * as Select from '$lib/components/ui/select';
	import { ANGGARAN, PERUNTUKAN, STATUS } from '$lib/config/workflow';
	import { requests } from '$lib/state/requests.svelte';
	import type { AnggaranKey, PeruntukanKey, StatusKey } from '$lib/types';

	type Option = { value: string; label: string };

	const statusOptions: Option[] = [
		{ value: 'all', label: 'Semua Status' },
		...Object.entries(STATUS).map(([value, meta]) => ({ value, label: meta.label }))
	];
	const anggaranOptions: Option[] = [
		{ value: 'all', label: 'Semua Anggaran' },
		...Object.entries(ANGGARAN).map(([value, meta]) => ({ value, label: meta.label }))
	];
	const peruntukanOptions: Option[] = [
		{ value: 'all', label: 'Semua Peruntukan' },
		...Object.entries(PERUNTUKAN).map(([value, meta]) => ({ value, label: meta.short }))
	];

	const labelOf = (options: Option[], value: string) =>
		options.find((o) => o.value === value)?.label ?? options[0].label;
</script>

<div class="mb-4 flex flex-wrap items-center gap-2.5">
	<div class="relative min-w-[200px] flex-1">
		<Search class="text-muted-foreground pointer-events-none absolute top-2.5 left-3 size-4" />
		<Input
			bind:value={requests.filters.q}
			placeholder="Cari judul, kode, pemohon, atau barang…"
			aria-label="Cari pengajuan"
			class="bg-card h-9.5 pl-9"
		/>
	</div>

	<Select.Root
		type="single"
		bind:value={
			() => requests.filters.status, (v) => (requests.filters.status = v as StatusKey | 'all')
		}
	>
		<Select.Trigger class="bg-card h-9.5 w-[190px]" aria-label="Filter status">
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
			() => requests.filters.anggaran, (v) => (requests.filters.anggaran = v as AnggaranKey | 'all')
		}
	>
		<Select.Trigger class="bg-card h-9.5 w-[165px]" aria-label="Filter anggaran">
			{labelOf(anggaranOptions, requests.filters.anggaran)}
		</Select.Trigger>
		<Select.Content>
			{#each anggaranOptions as opt (opt.value)}
				<Select.Item value={opt.value} label={opt.label} />
			{/each}
		</Select.Content>
	</Select.Root>

	<Select.Root
		type="single"
		bind:value={
			() => requests.filters.peruntukan,
			(v) => (requests.filters.peruntukan = v as PeruntukanKey | 'all')
		}
	>
		<Select.Trigger class="bg-card h-9.5 w-[180px]" aria-label="Filter peruntukan">
			{labelOf(peruntukanOptions, requests.filters.peruntukan)}
		</Select.Trigger>
		<Select.Content>
			{#each peruntukanOptions as opt (opt.value)}
				<Select.Item value={opt.value} label={opt.label} />
			{/each}
		</Select.Content>
	</Select.Root>

	{#if requests.hasActiveFilters}
		<Button variant="ghost" size="sm" onclick={() => requests.resetFilters()}>
			<X class="size-3.5" />
			Reset
		</Button>
	{/if}
</div>
