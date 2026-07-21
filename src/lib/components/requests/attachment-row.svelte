<script lang="ts">
	import Download from '@lucide/svelte/icons/download';
	import FileIcon from '@lucide/svelte/icons/file';
	import X from '@lucide/svelte/icons/x';
	import { toast } from 'svelte-sonner';

	import { Button } from '$lib/components/ui/button';
	import { fmtSize } from '$lib/format';
	import { downloadDataUrl, loadFile } from '$lib/storage';
	import type { LampiranMeta } from '$lib/types';

	let {
		lampiran,
		/** Bytes held in memory before the request is saved; falls back to storage. */
		dataUrl,
		onRemove
	}: {
		lampiran: LampiranMeta;
		dataUrl?: string;
		onRemove?: (id: string) => void;
	} = $props();

	let missing = $state(false);

	function download() {
		const bytes = dataUrl ?? loadFile(lampiran.id);
		if (!bytes) {
			missing = true;
			toast.error('Berkas tidak tersedia', {
				description: 'Lampiran ini tidak ditemukan di penyimpanan browser.'
			});
			return;
		}
		downloadDataUrl(bytes, lampiran.nama);
	}
</script>

<div class="bg-card flex items-center gap-3 rounded-[10px] border px-3 py-2.5">
	<span class="bg-muted grid size-8 shrink-0 place-items-center rounded-lg">
		<FileIcon class="size-4" />
	</span>
	<div class="min-w-0 flex-1">
		<div class="truncate text-[13px] font-semibold">{lampiran.nama}</div>
		<div class="text-muted-foreground tabular font-mono text-[11px]">
			{fmtSize(lampiran.ukuran)}{missing ? ' · tidak tersedia' : ''}
		</div>
	</div>
	<Button variant="ghost" size="icon" class="size-8" onclick={download} title="Unduh">
		<Download class="size-4" />
		<span class="sr-only">Unduh {lampiran.nama}</span>
	</Button>
	{#if onRemove}
		<Button
			variant="ghost"
			size="icon"
			class="hover:text-destructive size-8"
			onclick={() => onRemove?.(lampiran.id)}
			title="Hapus"
		>
			<X class="size-4" />
			<span class="sr-only">Hapus {lampiran.nama}</span>
		</Button>
	{/if}
</div>
