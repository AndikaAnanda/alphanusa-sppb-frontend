<script lang="ts">
	import { goto } from '$app/navigation';

	import AppNav from '$lib/components/layout/app-nav.svelte';
	import AppTopbar from '$lib/components/layout/app-topbar.svelte';
	import RequestDetailSheet from '$lib/components/requests/request-detail-sheet.svelte';
	import { auth } from '$lib/state/auth.svelte';
	import { requests } from '$lib/state/requests.svelte';
	import { users } from '$lib/state/users.svelte';

	let { children } = $props();

	// Loaded here rather than on the dashboard because the nav badge reads the
	// same figures and the nav is rendered on every page in this group. An
	// effect rather than onMount: this layout mounts before the root has
	// hydrated auth, so the role is not known yet at that point.
	//
	// Everyone signed in, not just admins: the API now scopes `status=diajukan`
	// to the caller, so a requester gets their own pending submissions — which is
	// what the queue panel has always had copy for. The nav badge stays
	// admin-only on its own.
	let queueRequested = false;
	$effect(() => {
		if (auth.isAuthenticated && !queueRequested) {
			queueRequested = true;
			void requests.fetchQueue();
		}
	});

	// The roster feeds the admin picker on /buat and resolves pic ids to names
	// in the detail sheet, so everyone signed in needs it, not just admins.
	let usersRequested = false;
	$effect(() => {
		if (auth.isAuthenticated && !usersRequested) {
			usersRequested = true;
			void users.load();
		}
	});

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
