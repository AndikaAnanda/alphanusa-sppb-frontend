<script lang="ts">
	import LoaderCircle from '@lucide/svelte/icons/loader-circle';
	import X from '@lucide/svelte/icons/x';
	import { toast } from 'svelte-sonner';

	import { getErrorMessage } from '$lib/api/client';
	import { Button } from '$lib/components/ui/button';
	import { Textarea } from '$lib/components/ui/textarea';
	import { transitionsFor } from '$lib/domain';
	import { BULK_TARGETS, requests } from '$lib/state/requests.svelte';
	import type { StatusKey } from '$lib/types';
	import { cn } from '$lib/utils';

	let note = $state('');

	const picked = $derived(requests.list.filter((r) => requests.isSelected(r.id)));

	/**
	 * Only the actions every selected request can take — the server applies one
	 * action to the whole batch, so offering something half the rows would refuse
	 * is a half-failure waiting to happen. Mixing statuses narrows this to none.
	 *
	 * `submit` has no batch route, so BULK_TARGETS filters it out of the FLOW
	 * transitions even when a selection is all drafts. Corrections such as
	 * rejecting an approved request opt out with `bulk: false`.
	 */
	const actions = $derived.by(() => {
		if (picked.length === 0) return [];
		const shared = picked
			.map((r) =>
				transitionsFor(r.status).filter((t) => t.bulk !== false && BULK_TARGETS.includes(t.to))
			)
			.reduce((acc, list) => acc.filter((t) => list.some((x) => x.to === t.to)));
		return shared;
	});

	/**
	 * A request only closes once every item is paid for, so a mass "Tandai
	 * Diterima" is held back while any selected request still has one open.
	 * The list rows carry their items, so this needs no extra fetch.
	 */
	const unpaidPicked = $derived(picked.filter((r) => r.items.some((i) => !i.dibayar)));

	async function run(to: StatusKey, label: string) {
		if (requests.bulkRunning) return;
		try {
			const n = await requests.bulkTransition(to, note.trim());
			note = '';
			toast.success(`${n} pengajuan diperbarui`, { description: `${label} berhasil dijalankan.` });
		} catch (err) {
			toast.error('Gagal menjalankan aksi massal', { description: getErrorMessage(err) });
		}
	}
</script>

{#if picked.length > 0}
	<div class="bg-card mb-3.5 flex flex-col gap-2.5 rounded-xl border p-3.5 shadow-sm">
		<div class="flex flex-wrap items-center gap-2">
			<span class="text-[13px] font-semibold">
				{picked.length} pengajuan dipilih
			</span>
			<Button
				variant="ghost"
				size="sm"
				class="ml-auto"
				disabled={requests.bulkRunning}
				onclick={() => requests.clearSelection()}
			>
				<X class="size-3.5" />
				Batal
			</Button>
		</div>

		{#if actions.length > 0}
			<Textarea
				bind:value={note}
				placeholder="Catatan (opsional) — berlaku untuk semua yang dipilih…"
				aria-label="Catatan aksi massal"
				class="min-h-11 resize-y"
				disabled={requests.bulkRunning}
			/>
			{#if actions.some((a) => a.to === 'diterima') && unpaidPicked.length > 0}
				<p class="text-muted-foreground text-[11.5px]">
					{unpaidPicked.length} pengajuan masih punya barang yang belum ditandai dibayar — tandai dulu
					lewat rinciannya sebelum bisa diterima.
				</p>
			{/if}
			<div class="flex flex-wrap gap-2.5">
				{#each actions as action (action.to)}
					{@const Icon = action.icon}
					<Button
						variant={action.variant}
						class={cn(action.class)}
						disabled={requests.bulkRunning || (action.to === 'diterima' && unpaidPicked.length > 0)}
						onclick={() => run(action.to, action.label)}
					>
						{#if requests.bulkRunning}
							<LoaderCircle class="size-4 animate-spin" />
						{:else}
							<Icon class="size-4" />
						{/if}
						{action.label}
					</Button>
				{/each}
			</div>
		{:else}
			<p class="text-muted-foreground text-[12.5px]">
				Aksi massal hanya untuk pengajuan dengan status yang sama, dan status itu masih punya
				langkah lanjutan.
			</p>
		{/if}
	</div>
{/if}
