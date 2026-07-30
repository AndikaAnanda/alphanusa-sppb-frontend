<script lang="ts">
	import { ModeWatcher } from 'mode-watcher';
	import { onMount } from 'svelte';

	import '../app.css';
	import favicon from '$lib/assets/favicon.svg';
	import { Toaster } from '$lib/components/ui/sonner';
	import { auth } from '$lib/state/auth.svelte';

	let { children } = $props();

	// Hydrate from localStorage on the client only, then mirror every change back.
	// onMount rather than $effect: init() writes the same `loaded` flag it reads,
	// which would invalidate an effect and run it a second time for nothing.
	onMount(() => {
		auth.init();

		// A stored token may have expired while the tab was closed. Asking the API
		// who it belongs to both proves it still works and refreshes the profile;
		// a rejection drops the session, which the route guard turns into /login.
		if (auth.token) void auth.refresh().catch(() => auth.logout());
	});

	$effect(() => {
		auth.persist();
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

{@render children()}
