<script lang="ts">
	import { ModeWatcher } from 'mode-watcher';
	import { onMount } from 'svelte';

	import '../app.css';
	import favicon from '$lib/assets/favicon.svg';
	import AppNav from '$lib/components/layout/app-nav.svelte';
	import AppTopbar from '$lib/components/layout/app-topbar.svelte';
	import RequestDetailSheet from '$lib/components/requests/request-detail-sheet.svelte';
	import { Toaster } from '$lib/components/ui/sonner';
	import { requests } from '$lib/state/requests.svelte';
	import { session } from '$lib/state/session.svelte';

	let { children } = $props();

	// Hydrate from localStorage on the client only, then mirror every change back.
	// onMount rather than $effect: init() writes the same `loaded` flag it reads,
	// which would invalidate an effect and run it a second time for nothing.
	onMount(() => {
		requests.init();
		session.init();

		// Writes are debounced, so make sure the last one lands before we lose the tab.
		const flush = () => requests.flush();
		const flushIfHidden = () => {
			if (document.visibilityState === 'hidden') flush();
		};
		document.addEventListener('visibilitychange', flushIfHidden);
		window.addEventListener('pagehide', flush);

		return () => {
			document.removeEventListener('visibilitychange', flushIfHidden);
			window.removeEventListener('pagehide', flush);
			flush();
		};
	});

	$effect(() => {
		requests.persist();
	});

	$effect(() => {
		session.persist();
	});
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
	<title>SIPBB — Sistem Pengajuan Pembelian Barang</title>
	<meta
		name="description"
		content="Sistem pengajuan dan persetujuan pembelian barang: dashboard anggaran, pengajuan, dan pelacakan status."
	/>
</svelte:head>

<ModeWatcher />
<Toaster position="top-right" richColors />

<div class="min-h-screen">
	<AppTopbar />
	<AppNav />
	<main class="mx-auto max-w-6xl px-5 pt-6 pb-16">
		{@render children()}
	</main>
</div>

<RequestDetailSheet />
