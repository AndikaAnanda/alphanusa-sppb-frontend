<script lang="ts">
	import Download from '@lucide/svelte/icons/download';
	import Eye from '@lucide/svelte/icons/eye';
	import LoaderCircle from '@lucide/svelte/icons/loader-circle';
	import X from '@lucide/svelte/icons/x';
	import { toast } from 'svelte-sonner';

	import { getErrorMessage } from '$lib/api/client';
	import { fetchAttachmentBlob } from '$lib/api/requests';
	import AttachmentPreview from '$lib/components/requests/attachment-preview.svelte';
	import { Button } from '$lib/components/ui/button';
	import { fmtSize } from '$lib/format';
	import { kindIcon, previewKind } from '$lib/preview';
	import { dataUrlToBlob, triggerDownload } from '$lib/storage';
	import type { LampiranMeta } from '$lib/types';

	let {
		lampiran,
		/** Set only for a file still waiting to be uploaded; saved ones come from the API. */
		dataUrl,
		/** Appended to the size line, e.g. "tersimpan". */
		hint,
		/** Shows the remove button as busy while its removal is in flight. */
		removing = false,
		onRemove
	}: {
		lampiran: LampiranMeta;
		dataUrl?: string;
		hint?: string;
		removing?: boolean;
		onRemove?: (id: string) => void;
	} = $props();

	let loading = $state(false);
	let previewOpen = $state(false);

	const kind = $derived(previewKind(lampiran.tipe, lampiran.nama));
	const Icon = $derived(kindIcon(kind));

	const loadBlob = () => (dataUrl ? dataUrlToBlob(dataUrl) : fetchAttachmentBlob(lampiran.id));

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
		<Icon class="size-4" />
	</span>
	<div class="min-w-0 flex-1">
		{#if kind}
			<!-- A mouse shortcut for the eye button, which is the keyboard's way in:
			     out of the tab order so each file isn't two stops for one action. -->
			<button
				type="button"
				tabindex="-1"
				class="focus-visible:ring-ring/50 block max-w-full cursor-pointer truncate rounded-sm text-left text-[13px] font-semibold underline-offset-2 outline-none hover:underline focus-visible:ring-[3px]"
				onclick={() => (previewOpen = true)}
				title="Pratinjau {lampiran.nama}"
			>
				{lampiran.nama}
			</button>
		{:else}
			<div class="truncate text-[13px] font-semibold">{lampiran.nama}</div>
		{/if}
		<div class="text-muted-foreground tabular font-mono text-[11px]">
			{fmtSize(lampiran.ukuran)}{hint ? ` · ${hint}` : ''}
		</div>
	</div>
	{#if kind}
		<Button
			variant="ghost"
			size="icon"
			class="size-8"
			onclick={() => (previewOpen = true)}
			title="Pratinjau"
		>
			<Eye class="size-4" />
			<span class="sr-only">Pratinjau {lampiran.nama}</span>
		</Button>
	{/if}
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
			disabled={removing}
			onclick={() => onRemove?.(lampiran.id)}
			title="Hapus"
		>
			{#if removing}
				<LoaderCircle class="size-4 animate-spin" />
			{:else}
				<X class="size-4" />
			{/if}
			<span class="sr-only">Hapus {lampiran.nama}</span>
		</Button>
	{/if}
</div>

{#if kind}
	<AttachmentPreview
		bind:open={previewOpen}
		nama={lampiran.nama}
		ukuran={lampiran.ukuran}
		tipe={lampiran.tipe}
		load={loadBlob}
	/>
{/if}
