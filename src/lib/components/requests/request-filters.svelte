<script lang="ts">
	import Search from '@lucide/svelte/icons/search';
	import X from '@lucide/svelte/icons/x';
	import { untrack } from 'svelte';

	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import * as Select from '$lib/components/ui/select';
	import { ANGGARAN, STATUS } from '$lib/config/workflow';
	import { toDateInput } from '$lib/format';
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

	/** `custom` is never chosen from the list — it is what the trigger reads when
	 *  the dates were typed in by hand and match no preset. */
	type PeriodKey = 'semua' | 'bulan-ini' | 'bulan-lalu' | 'tahun-ini' | 'tahun-lalu' | 'custom';

	const periodOptions: Option[] = [
		{ value: 'semua', label: 'Semua Periode' },
		{ value: 'bulan-ini', label: 'Bulan Ini' },
		{ value: 'bulan-lalu', label: 'Bulan Lalu' },
		{ value: 'tahun-ini', label: 'Tahun Ini' },
		{ value: 'tahun-lalu', label: 'Tahun Lalu' }
	];
	const periodLabel: Record<PeriodKey, string> = {
		semua: 'Semua Periode',
		'bulan-ini': 'Bulan Ini',
		'bulan-lalu': 'Bulan Lalu',
		'tahun-ini': 'Tahun Ini',
		'tahun-lalu': 'Tahun Lalu',
		custom: 'Kustom'
	};

	const span = (start: Date, end: Date) => ({
		startDate: toDateInput(start),
		endDate: toDateInput(end)
	});

	/**
	 * Whole periods, not period-to-date: the end being a fixed calendar boundary
	 * is what lets the active preset be recognised back from the dates below.
	 * Day 0 of a month is the last day of the one before it.
	 */
	function periodRange(key: PeriodKey): { startDate: string; endDate: string } {
		const now = new Date();
		const y = now.getFullYear();
		const m = now.getMonth();
		switch (key) {
			case 'bulan-ini':
				return span(new Date(y, m, 1), new Date(y, m + 1, 0));
			case 'bulan-lalu':
				return span(new Date(y, m - 1, 1), new Date(y, m, 0));
			case 'tahun-ini':
				return span(new Date(y, 0, 1), new Date(y, 11, 31));
			case 'tahun-lalu':
				return span(new Date(y - 1, 0, 1), new Date(y - 1, 11, 31));
			default:
				return { startDate: '', endDate: '' };
		}
	}

	// Read back off the dates rather than stored separately, so editing a date by
	// hand flips the select to Kustom on its own and the two can never disagree.
	const activePeriod = $derived.by((): PeriodKey => {
		const { startDate, endDate } = requests.filters;
		if (!startDate && !endDate) return 'semua';
		const presets: PeriodKey[] = ['bulan-ini', 'bulan-lalu', 'tahun-ini', 'tahun-lalu'];
		return (
			presets.find((k) => {
				const r = periodRange(k);
				return r.startDate === startDate && r.endDate === endDate;
			}) ?? 'custom'
		);
	});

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

	<!-- Kustom is not one of the items, so it reads back as nothing selected —
	     which is exactly right: no preset is active. -->
	<Select.Root
		type="single"
		bind:value={
			() => (activePeriod === 'custom' ? '' : activePeriod),
			(v) => requests.applyFilters(periodRange(v as PeriodKey))
		}
	>
		<Select.Trigger class="bg-card h-9.5 w-full sm:w-[165px]" aria-label="Filter periode">
			{periodLabel[activePeriod]}
		</Select.Trigger>
		<Select.Content>
			{#each periodOptions as opt (opt.value)}
				<Select.Item value={opt.value} label={opt.label} />
			{/each}
		</Select.Content>
	</Select.Root>

	<!-- `onchange`, not `oninput`: typing a date by hand emits a half-finished
	     value on every keystroke, and each one would fire its own query. -->
	<div class="flex w-full items-center gap-2 sm:w-auto">
		<Input
			type="date"
			value={requests.filters.startDate}
			onchange={(e) => requests.applyFilters({ startDate: e.currentTarget.value })}
			max={requests.filters.endDate || undefined}
			aria-label="Dibuat dari tanggal"
			class="bg-card h-9.5 min-w-0 flex-1 sm:w-40 sm:flex-none"
		/>
		<span class="text-muted-foreground shrink-0 text-xs">s/d</span>
		<Input
			type="date"
			value={requests.filters.endDate}
			onchange={(e) => requests.applyFilters({ endDate: e.currentTarget.value })}
			min={requests.filters.startDate || undefined}
			aria-label="Dibuat sampai tanggal"
			class="bg-card h-9.5 min-w-0 flex-1 sm:w-40 sm:flex-none"
		/>
	</div>

	{#if requests.hasActiveFilters}
		<Button variant="ghost" size="sm" onclick={reset}>
			<X class="size-3.5" />
			Reset
		</Button>
	{/if}
</div>
