<script lang="ts">
	import FileSpreadsheet from '@lucide/svelte/icons/file-spreadsheet';
	import LoaderCircle from '@lucide/svelte/icons/loader-circle';
	import { toast } from 'svelte-sonner';

	import { getErrorMessage } from '$lib/api/client';
	import { Button } from '$lib/components/ui/button';
	import * as Dialog from '$lib/components/ui/dialog';
	import { Input } from '$lib/components/ui/input';
	import { Label } from '$lib/components/ui/label';
	import { toDateInput } from '$lib/format';
	import { requests } from '$lib/state/requests.svelte';

	let { open = $bindable(false) }: { open?: boolean } = $props();

	/** The cap the report is specified around: at most one month per export. */
	const MAX_SPAN_DAYS = 31;
	const DAY_MS = 86_400_000;

	type Mode = 'ini' | 'lalu' | 'custom';

	const PRESETS: { value: Mode; label: string }[] = [
		{ value: 'ini', label: 'Bulan Ini' },
		{ value: 'lalu', label: 'Bulan Lalu' },
		{ value: 'custom', label: 'Custom' }
	];

	/**
	 * The month `offset` months from this one. The current month stops at today —
	 * there is nothing filed in its remaining days — while a past month runs to
	 * its own last day. Both stay within MAX_SPAN_DAYS, since no month is longer.
	 */
	function monthRange(offset: number): { from: string; to: string } {
		const now = new Date();
		const start = new Date(now.getFullYear(), now.getMonth() + offset, 1);
		// Day 0 of the next month is the last day of this one.
		const end = offset === 0 ? now : new Date(now.getFullYear(), now.getMonth() + offset + 1, 0);
		return { from: toDateInput(start), to: toDateInput(end) };
	}

	let mode = $state<Mode>('ini');
	let from = $state(monthRange(0).from);
	let to = $state(monthRange(0).to);
	let exporting = $state(false);

	function pick(next: Mode) {
		mode = next;
		// Switching to Custom keeps the dates already on screen, so the preset that
		// was closest becomes the starting point rather than resetting the fields.
		if (next === 'custom') return;
		({ from, to } = monthRange(next === 'ini' ? 0 : -1));
	}

	/** Inclusive day count, so 1 Aug–31 Aug is 31 rather than 30. */
	const spanDays = (a: string, b: string) =>
		Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / DAY_MS) + 1;

	// Plain yyyy-mm-dd compares correctly as text, so no parsing is needed to
	// order the two dates.
	const error = $derived.by(() => {
		if (!from || !to) return 'Pilih tanggal mulai dan tanggal akhir.';
		if (from > to) return 'Tanggal mulai tidak boleh melewati tanggal akhir.';
		if (spanDays(from, to) > MAX_SPAN_DAYS) {
			return `Rentang maksimal ${MAX_SPAN_DAYS} hari (1 bulan).`;
		}
		return null;
	});

	async function run() {
		if (error || exporting) return;
		exporting = true;
		try {
			const count = await requests.exportRange(from, to);
			open = false;
			toast.success(
				count > 0 ? `${count} pengajuan diekspor.` : 'Tidak ada pengajuan pada rentang ini.',
				{ description: `${from} s/d ${to}` }
			);
		} catch (err) {
			toast.error('Gagal mengekspor', { description: getErrorMessage(err) });
		} finally {
			exporting = false;
		}
	}
</script>

<Dialog.Root bind:open>
	<Dialog.Content>
		<Dialog.Header>
			<Dialog.Title>Ekspor ke Spreadsheet</Dialog.Title>
			<Dialog.Description>
				Pilih rentang tanggal pengajuan dibuat. Maksimal {MAX_SPAN_DAYS} hari (1 bulan) per ekspor. Pilih
				<strong>Custom</strong> untuk mengatur tanggal sendiri.
			</Dialog.Description>
		</Dialog.Header>

		<div class="flex flex-wrap gap-2">
			{#each PRESETS as preset (preset.value)}
				<Button
					variant={mode === preset.value ? 'default' : 'outline'}
					size="sm"
					disabled={exporting}
					aria-pressed={mode === preset.value}
					onclick={() => pick(preset.value)}
				>
					{preset.label}
				</Button>
			{/each}
		</div>

		<!-- Left visible on the presets so the resolved range is never a guess,
		     but only editable once Custom is chosen. -->
		<div class="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
			<div class="space-y-1.5">
				<Label for="ex-from">Dari tanggal</Label>
				<Input
					id="ex-from"
					type="date"
					bind:value={from}
					max={to || undefined}
					disabled={exporting || mode !== 'custom'}
					aria-invalid={Boolean(error)}
				/>
			</div>
			<div class="space-y-1.5">
				<Label for="ex-to">Sampai tanggal</Label>
				<Input
					id="ex-to"
					type="date"
					bind:value={to}
					min={from || undefined}
					disabled={exporting || mode !== 'custom'}
					aria-invalid={Boolean(error)}
				/>
			</div>
		</div>

		{#if error}
			<p class="text-destructive text-[12.5px]" role="alert">{error}</p>
		{/if}

		<Dialog.Footer>
			<Button variant="outline" onclick={() => (open = false)} disabled={exporting}>Batal</Button>
			<Button onclick={run} disabled={exporting || Boolean(error)}>
				{#if exporting}
					<LoaderCircle class="size-4 animate-spin" />
					Menyiapkan…
				{:else}
					<FileSpreadsheet class="size-4" />
					Ekspor
				{/if}
			</Button>
		</Dialog.Footer>
	</Dialog.Content>
</Dialog.Root>
