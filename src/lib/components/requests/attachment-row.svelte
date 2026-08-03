<script lang="ts">
	import Download from '@lucide/svelte/icons/download';
	import FileIcon from '@lucide/svelte/icons/file';
	import LoaderCircle from '@lucide/svelte/icons/loader-circle';
	import X from '@lucide/svelte/icons/x';
	import { toast } from 'svelte-sonner';

	import { getErrorMessage } from '$lib/api/client';
	import { fetchAttachmentBlob } from '$lib/api/requests';
	import { Button } from '$lib/components/ui/button';
	import { fmtSize } from '$lib/format';
	import { triggerDownload } from '$lib/storage';
	import type { LampiranMeta } from '$lib/types';

	let {
		lampiran,
		/** Set only for a file still waiting to be uploaded; saved ones come from the API. */
		dataUrl,
		onRemove
	}: {
		lampiran: LampiranMeta;
		dataUrl?: string;
		onRemove?: (id: string) => void;
	} = $props();

	let loading = $state(false);

	async function download() {
		if (dataUrl) {
			triggerDownload(dataUrl, lampiran.nama);
			return;
		}
		if (loading) return;
		loading = true;
		try {
			const url = URL.createObjectURL(await fetchAttachmentBlob(lampiran.id));
			triggerDownload(url, lampiran.nama);
			// Revoked on a delay, not straight away: the browser needs the URL to
			// still resolve while it starts writing the file.
			setTimeout(() => URL.revokeObjectURL(url), 60_000);
		} catch (err) {
			toast.error('Gagal mengunduh lampiran', { description: getErrorMessage(err) });
		} finally {
			loading = false;
		}
	}
</script>

<div class="bg-card flex items-center gap-3 rounded-[10px] border px-3 py-2.5">
	<span class="bg-muted grid size-8 shrink-0 place-items-center rounded-lg">
		<FileIcon class="size-4" />
	</span>
	<div class="min-w-0 flex-1">
		<div class="truncate text-[13px] font-semibold">{lampiran.nama}</div>
		<div class="text-muted-foreground tabular font-mono text-[11px]">
			{fmtSize(lampiran.ukuran)}
		</div>
	</div>
	<Button
		variant="ghost"
		size="icon"
		class="size-8"
		disabled={loading}
		onclick={download}
		title="Unduh"
	>
		{#if loading}
			<LoaderCircle class="size-4 animate-spin" />
		{:else}
			<Download class="size-4" />
		{/if}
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
