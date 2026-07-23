<script lang="ts">
	import { goto } from '$app/navigation';
	import Boxes from '@lucide/svelte/icons/boxes';
	import LogOut from '@lucide/svelte/icons/log-out';
	import Moon from '@lucide/svelte/icons/moon';
	import RotateCcw from '@lucide/svelte/icons/rotate-ccw';
	import ShieldCheck from '@lucide/svelte/icons/shield-check';
	import Sun from '@lucide/svelte/icons/sun';
	import User from '@lucide/svelte/icons/user';
	import { toggleMode } from 'mode-watcher';
	import { toast } from 'svelte-sonner';

	import { Button } from '$lib/components/ui/button';
	import { auth } from '$lib/state/auth.svelte';
	import { requests } from '$lib/state/requests.svelte';

	// Role comes from the signed-in account now, so it is shown, not chosen.
	const RoleIcon = $derived(auth.isAdmin ? ShieldCheck : User);

	function resetData() {
		requests.reset();
		toast.success('Data dikembalikan ke contoh awal.');
	}

	function logout() {
		auth.logout();
		void goto('/login', { replaceState: true });
	}
</script>

<header class="bg-navy text-navy-foreground sticky top-0 z-30">
	<div class="mx-auto flex h-15 max-w-6xl items-center gap-4 px-5">
		<a href="/" class="flex items-center gap-3">
			<span
				class="grid size-8 place-items-center rounded-lg bg-gradient-to-br from-sky-500/80 to-blue-900 ring-1 ring-white/15 ring-inset"
			>
				<Boxes class="size-4.5 text-white" />
			</span>
			<span class="font-display text-[17px] leading-none font-bold tracking-wide">
				SIPBB
				<small
					class="text-navy-muted mt-1 block font-sans text-[10.5px] font-normal tracking-wider"
				>
					Sistem Pengajuan Pembelian Barang
				</small>
			</span>
		</a>

		<div class="ml-auto flex items-center gap-2">
			{#if auth.user}
				<div
					class="flex items-center gap-2.5 rounded-[10px] border border-white/10 bg-white/8 py-1.5 pr-3.5 pl-2.5"
				>
					<span class="grid size-7 shrink-0 place-items-center rounded-md bg-white/10">
						<RoleIcon class="size-3.5" />
					</span>
					<div class="leading-tight">
						<div class="max-w-[9rem] truncate text-[12.5px] font-semibold">{auth.user.name}</div>
						<div class="text-navy-muted text-[10.5px]">
							{auth.isAdmin ? 'Admin' : 'Pemohon'}
						</div>
					</div>
				</div>
			{/if}

			<Button
				variant="ghost"
				size="icon"
				onclick={resetData}
				title="Muat ulang data contoh"
				class="text-navy-muted hover:text-navy-foreground size-9 hover:bg-white/10"
			>
				<RotateCcw class="size-4" />
				<span class="sr-only">Muat ulang data contoh</span>
			</Button>

			<Button
				variant="ghost"
				size="icon"
				onclick={toggleMode}
				title="Ganti tema"
				class="text-navy-muted hover:text-navy-foreground size-9 hover:bg-white/10"
			>
				<Sun class="size-4 dark:hidden" />
				<Moon class="hidden size-4 dark:block" />
				<span class="sr-only">Ganti tema</span>
			</Button>

			<Button
				variant="ghost"
				size="icon"
				onclick={logout}
				title="Keluar"
				class="text-navy-muted hover:text-navy-foreground size-9 hover:bg-white/10"
			>
				<LogOut class="size-4" />
				<span class="sr-only">Keluar</span>
			</Button>
		</div>
	</div>
</header>
