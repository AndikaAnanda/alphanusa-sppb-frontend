<script lang="ts">
	import { goto } from '$app/navigation';

	import AppNav from '$lib/components/layout/app-nav.svelte';
	import AppTopbar from '$lib/components/layout/app-topbar.svelte';
	import RequestDetailSheet from '$lib/components/requests/request-detail-sheet.svelte';
	import { auth } from '$lib/state/auth.svelte';

	let { children } = $props();

	// There is no server to guard these routes — everything is prerendered and
	// served statically — so the check runs here, once auth has hydrated from
	// localStorage. Waiting for `loaded` avoids bouncing a signed-in user out
	// on the first frame, before init() has had a chance to run.
	$effect(() => {
		if (auth.loaded && !auth.isAuthenticated) void goto('/login', { replaceState: true });
	});
</script>

{#if auth.isAuthenticated}
	<div class="min-h-screen">
		<AppTopbar />
		<AppNav />
		<main class="mx-auto max-w-6xl px-5 pt-6 pb-16">
			{@render children()}
		</main>
	</div>

	<RequestDetailSheet />
{/if}
