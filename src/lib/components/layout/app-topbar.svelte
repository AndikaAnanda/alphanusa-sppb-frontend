<script lang="ts">
	import Boxes from '@lucide/svelte/icons/boxes';
	import Moon from '@lucide/svelte/icons/moon';
	import RotateCcw from '@lucide/svelte/icons/rotate-ccw';
	import Sun from '@lucide/svelte/icons/sun';
	import Truck from '@lucide/svelte/icons/truck';
	import User from '@lucide/svelte/icons/user';
	import { toggleMode } from 'mode-watcher';
	import { toast } from 'svelte-sonner';

	import { Button } from '$lib/components/ui/button';
	import { requests } from '$lib/state/requests.svelte';
	import { session } from '$lib/state/session.svelte';
	import type { Role } from '$lib/types';
	import { cn } from '$lib/utils';

	const roles: { key: Role; label: string; icon: typeof User }[] = [
		{ key: 'pemohon', label: 'Pemohon', icon: User },
		{ key: 'logistik', label: 'Logistik', icon: Truck }
	];

	function resetData() {
		requests.reset();
		toast.success('Data dikembalikan ke contoh awal.');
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
			<div class="flex rounded-[10px] border border-white/10 bg-white/8 p-[3px]">
				{#each roles as role (role.key)}
					{@const Icon = role.icon}
					<button
						type="button"
						onclick={() => session.setRole(role.key)}
						aria-pressed={session.role === role.key}
						class={cn(
							'flex cursor-pointer items-center gap-1.5 rounded-md px-3 py-1.5 text-[12.5px] font-semibold transition-colors',
							session.role === role.key
								? 'bg-background text-foreground'
								: 'text-navy-muted hover:text-navy-foreground'
						)}
					>
						<Icon class="size-3.5" />
						{role.label}
					</button>
				{/each}
			</div>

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
		</div>
	</div>
</header>
