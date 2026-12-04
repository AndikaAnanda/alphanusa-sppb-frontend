<script lang="ts">
	import AttachmentRow from '$lib/components/requests/attachment-row.svelte';
	import { STATUS } from '$lib/config/workflow';
	import { fmtDateTime } from '$lib/format';
	import type { RiwayatEntry } from '$lib/types';
	import { cn } from '$lib/utils';

	let { riwayat }: { riwayat: RiwayatEntry[] } = $props();

	// Newest first — the current state is what the reader is looking for.
	const entries = $derived([...riwayat].reverse());
</script>

<ol
	class="before:bg-border relative pl-6.5 before:absolute before:top-1.5 before:bottom-1.5 before:left-2 before:w-0.5 before:content-['']"
>
	{#each entries as entry, i (i)}
		{@const meta = STATUS[entry.status]}
		<li class="relative pb-4 last:pb-0">
			<span
				class={cn(
					'border-background ring-border absolute top-0.5 -left-5.5 size-3.5 rounded-full border-2 ring-1',
					meta.dot
				)}
			></span>
			<div class="text-muted-foreground tabular font-mono text-[10.5px]">
				{fmtDateTime(entry.waktu)} · {entry.oleh}
			</div>
			{#if entry.progres}
				<div class="mt-0.5 text-[13px] font-semibold">Progres pembayaran</div>
				<div class="text-muted-foreground mt-0.5 text-xs">Barang: {entry.progres.barang}</div>
				{#if entry.progres.catatan}
					<div class="text-muted-foreground mt-0.5 text-xs">“{entry.progres.catatan}”</div>
				{/if}
			{:else}
				<div class="mt-0.5 text-[13px] font-semibold">{meta.label}</div>
				{#if entry.catatan}
					<div class="text-muted-foreground mt-0.5 text-xs">“{entry.catatan}”</div>
				{/if}
			{/if}
			{#if entry.lampiran.length > 0}
				<div class="mt-2 flex flex-col gap-1.5">
					{#each entry.lampiran as l (l.id)}
						<AttachmentRow lampiran={l} />
					{/each}
				</div>
			{/if}
		</li>
	{/each}
</ol>
