<script lang="ts">
	import Download from '@lucide/svelte/icons/download';
	import ExternalLink from '@lucide/svelte/icons/external-link';
	import LoaderCircle from '@lucide/svelte/icons/loader-circle';
	import RotateCcw from '@lucide/svelte/icons/rotate-ccw';
	import { untrack } from 'svelte';

	import { getErrorMessage } from '$lib/api/client';
	import { Button } from '$lib/components/ui/button';
	import * as Dialog from '$lib/components/ui/dialog';
	import * as Tabs from '$lib/components/ui/tabs';
	import { fmtSize } from '$lib/format';
	import {
		framePalette,
		isCsv,
		kindIcon,
		kindLabel,
		previewKind,
		previewMime,
		renderDocx,
		renderSheets,
		SHEET_ROWS,
		TEXT_LIMIT,
		type SheetPreview
	} from '$lib/preview';
	import { triggerDownload } from '$lib/storage';

	let {
		open = $bindable(false),
		nama,
		ukuran,
		tipe,
		/** Fetches the bytes: from the API for a saved file, or locally for one not yet uploaded. */
		load
	}: {
		open?: boolean;
		nama: string;
		ukuran: number;
		tipe: string;
		load: () => Promise<Blob>;
	} = $props();

	type View =
		| { state: 'loading' }
		| { state: 'error'; message: string }
		| { state: 'image' | 'pdf'; url: string }
		| { state: 'text'; text: string }
		| { state: 'sheet'; sheets: SheetPreview[] }
		| { state: 'doc'; doc: string };

	const kind = $derived(previewKind(tipe, nama));
	const Icon = $derived(kindIcon(kind));

	let content: HTMLElement | null = $state(null);
	let view = $state.raw<View>({ state: 'loading' });
	let file = $state.raw<Blob | null>(null);
	/** Says when only part of the file is shown. */
	let note = $state('');
	let sheet = $state('0');
	let imageBroken = $state(false);
	/** Bumped on every load and on release, so a load that finishes late is dropped. */
	let run = 0;

	// Some browsers (Chrome on Android among them) have no built-in PDF viewer,
	// and an iframe there stays blank.
	const pdfInline = typeof navigator === 'undefined' || navigator.pdfViewerEnabled !== false;

	const canOpenTab = $derived(
		(view.state === 'image' && !imageBroken) || (view.state === 'pdf' && file !== null)
	);

	async function show(token: number) {
		// Reopened before the last close finished: that view's URL is still live.
		if (view.state === 'image' || view.state === 'pdf') URL.revokeObjectURL(view.url);
		view = { state: 'loading' };
		note = '';
		sheet = '0';
		imageBroken = false;
		try {
			const k = kind;
			if (!k) throw new Error('unsupported');
			const raw = await load();
			if (token !== run) return;
			const blob = new Blob([raw], { type: previewMime(k, tipe, nama) });
			file = blob;
			if (k === 'image' || k === 'pdf') {
				view = { state: k, url: URL.createObjectURL(blob) };
			} else if (k === 'text') {
				const text = await blob.slice(0, TEXT_LIMIT).text();
				if (token !== run) return;
				if (blob.size > TEXT_LIMIT) note = `Menampilkan ${fmtSize(TEXT_LIMIT)} pertama.`;
				view = { state: 'text', text };
			} else if (k === 'sheet') {
				const { sheets, truncated } = await renderSheets(blob, isCsv(tipe, nama), framePalette());
				if (token !== run) return;
				if (sheets.length === 0) throw new Error('no sheets');
				if (truncated) note = `Menampilkan ${SHEET_ROWS} baris pertama tiap sheet.`;
				view = { state: 'sheet', sheets };
			} else {
				const doc = await renderDocx(blob, framePalette());
				if (token !== run) return;
				view = { state: 'doc', doc };
			}
		} catch (err) {
			if (token !== run) return;
			view = {
				state: 'error',
				message: getErrorMessage(
					err,
					'Berkas ini tidak bisa ditampilkan. Unduh untuk membukanya dengan aplikasi lain.'
				)
			};
		}
	}

	function release() {
		run++;
		if (view.state === 'image' || view.state === 'pdf') URL.revokeObjectURL(view.url);
		view = { state: 'loading' };
		file = null;
	}

	$effect(() => {
		if (open) untrack(() => void show(++run));
	});
	// Unmounting while open (say, the sheet behind it closing) still frees the URL.
	$effect(() => () => untrack(release));

	/** A URL of its own, revoked on a delay: the browser still needs it while the save or tab starts. */
	function withUrl(use: (url: string) => void) {
		if (!file) return;
		const url = URL.createObjectURL(file);
		use(url);
		setTimeout(() => URL.revokeObjectURL(url), 60_000);
	}

	const download = () => withUrl((url) => triggerDownload(url, nama));
	const openInTab = () => withUrl((url) => window.open(url, '_blank', 'noopener'));
</script>

<!-- Cleared once the close animation is done, so the content doesn't flash a
     spinner on its way out. -->
<Dialog.Root bind:open onOpenChangeComplete={(o) => !o && !open && release()}>
	<!-- Focus starts on the dialog itself, not inside it: the first tabbable
	     element is often the preview iframe, and landing there skips the title a
	     screen reader should announce first. -->
	<Dialog.Content
		bind:ref={content}
		onOpenAutoFocus={(e) => {
			e.preventDefault();
			content?.focus();
		}}
		class="flex max-h-[calc(100dvh-2rem)] flex-col gap-0 overflow-hidden p-0 sm:max-w-3xl"
	>
		<Dialog.Header class="border-b p-4 pr-14">
			<div class="flex min-w-0 items-center gap-3">
				<span class="bg-muted grid size-8 shrink-0 place-items-center rounded-lg">
					<Icon class="size-4" />
				</span>
				<div class="min-w-0 text-left">
					<Dialog.Title class="truncate text-[13.5px] leading-snug font-semibold">
						{nama}
					</Dialog.Title>
					<Dialog.Description class="tabular mt-0.5 font-mono text-[11px]">
						{kindLabel(tipe, nama)} · {fmtSize(ukuran)}
					</Dialog.Description>
				</div>
			</div>
		</Dialog.Header>

		{#if view.state === 'sheet' && view.sheets.length > 1}
			<Tabs.Root bind:value={sheet} class="border-b px-3 py-2">
				<div class="overflow-x-auto">
					<Tabs.List class="h-8">
						{#each view.sheets as s, i (i)}
							<Tabs.Trigger value={String(i)} class="flex-none px-2.5 text-[12.5px]">
								{s.name}
							</Tabs.Trigger>
						{/each}
					</Tabs.List>
				</div>
			</Tabs.Root>
		{/if}

		<div
			class="bg-muted/40 relative h-[60vh] min-h-0 shrink sm:h-[min(70vh,720px)]"
			aria-busy={view.state === 'loading'}
		>
			{#if view.state === 'loading'}
				<div
					class="text-muted-foreground absolute inset-0 flex flex-col items-center justify-center gap-2 text-[12.5px]"
				>
					<LoaderCircle class="size-5 animate-spin" />
					Memuat pratinjau…
				</div>
			{:else if view.state === 'error'}
				{@render notice(view.message, true)}
			{:else if view.state === 'image'}
				{#if imageBroken}
					{@render notice('Gambar ini tidak bisa ditampilkan browser. Unduh untuk membukanya.')}
				{:else}
					<img
						src={view.url}
						alt={nama}
						class="absolute inset-0 m-auto max-h-[calc(100%-2rem)] max-w-[calc(100%-2rem)] rounded-md object-contain shadow-sm"
						onerror={() => (imageBroken = true)}
					/>
				{/if}
			{:else if view.state === 'pdf'}
				{#if pdfInline}
					<iframe
						src={view.url}
						title="Pratinjau {nama}"
						class="absolute inset-0 size-full border-0"
					></iframe>
				{:else}
					{@render notice(
						'Browser ini tidak bisa menampilkan PDF di dalam halaman. Buka di tab baru atau unduh berkasnya.'
					)}
				{/if}
			{:else if view.state === 'text'}
				<!-- Focusable so the text can be scrolled from the keyboard (WCAG 2.1.1). -->
				<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
				<pre
					tabindex="0"
					aria-label="Isi {nama}"
					class="absolute inset-0 overflow-auto p-4 font-mono text-[12px] leading-relaxed wrap-break-word whitespace-pre-wrap">{view.text}</pre>
			{:else if view.state === 'sheet'}
				<!-- No sandbox tokens: no scripts, no same-origin access. See `frameDoc`. -->
				<iframe
					sandbox=""
					srcdoc={view.sheets[Number(sheet)]?.doc}
					title="Pratinjau {nama}"
					class="absolute inset-0 size-full border-0"
				></iframe>
			{:else if view.state === 'doc'}
				<iframe
					sandbox=""
					srcdoc={view.doc}
					title="Pratinjau {nama}"
					class="absolute inset-0 size-full border-0"
				></iframe>
			{/if}
		</div>

		<Dialog.Footer class="flex-row flex-wrap items-center justify-end gap-2 border-t p-3">
			{#if note}
				<p class="text-muted-foreground mr-auto text-[11.5px]">{note}</p>
			{/if}
			{#if canOpenTab}
				<Button variant="outline" size="sm" onclick={openInTab}>
					<ExternalLink class="size-4" />
					Buka di tab baru
				</Button>
			{/if}
			<Button size="sm" onclick={download} disabled={!file}>
				<Download class="size-4" />
				Unduh
			</Button>
		</Dialog.Footer>
	</Dialog.Content>
</Dialog.Root>

{#snippet notice(message: string, retry = false)}
	<div class="absolute inset-0 grid place-items-center p-6">
		<div class="flex max-w-sm flex-col items-center text-center">
			<span class="bg-card mb-3 grid size-10 place-items-center rounded-lg border">
				<Icon class="text-muted-foreground size-5" />
			</span>
			<p class="text-muted-foreground text-[12.5px]" role={retry ? 'alert' : undefined}>
				{message}
			</p>
			{#if retry}
				<Button variant="outline" size="sm" class="mt-3" onclick={() => void show(++run)}>
					<RotateCcw class="size-4" />
					Coba lagi
				</Button>
			{/if}
		</div>
	</div>
{/snippet}
