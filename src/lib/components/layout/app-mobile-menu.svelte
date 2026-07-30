<script lang="ts">
	import { page } from '$app/state';
	import Boxes from '@lucide/svelte/icons/boxes';
	import Menu from '@lucide/svelte/icons/menu';
	import ShieldCheck from '@lucide/svelte/icons/shield-check';
	import User from '@lucide/svelte/icons/user';

	import { Button } from '$lib/components/ui/button';
	import * as Sheet from '$lib/components/ui/sheet';
	import { auth } from '$lib/state/auth.svelte';
	import { requests } from '$lib/state/requests.svelte';
	import { cn } from '$lib/utils';
	import { isCurrentPath, navTabs } from './nav';

	let open = $state(false);

	const tabs = $derived(navTabs(auth.isAdmin));
	const pendingBadge = $derived(auth.isAdmin ? requests.pendingCount : 0);
	const RoleIcon = $derived(auth.isAdmin ? ShieldCheck : User);
</script>

<Button
	variant="ghost"
	size="icon"
	class="text-navy-muted hover:text-navy-foreground size-9 hover:bg-white/10 md:hidden"
	onclick={() => (open = true)}
	aria-label="Buka menu"
>
	<Menu class="size-5" />
</Button>

<Sheet.Root bind:open>
	<Sheet.Content side="left" class="bg-background flex w-72 max-w-[80%] flex-col gap-0 p-0">
		<Sheet.Header class="border-b p-5">
			<Sheet.Title class="flex items-center gap-2.5">
				<span class="bg-navy grid size-8 place-items-center rounded-lg">
					<Boxes class="size-4.5 text-white" />
				</span>
				<span class="font-display text-[17px] font-bold tracking-wide">SIPBB</span>
			</Sheet.Title>
			<Sheet.Description class="sr-only">Menu navigasi</Sheet.Description>
		</Sheet.Header>

		{#if auth.user}
			<div class="flex items-center gap-2.5 border-b px-5 py-3.5">
				<span class="bg-muted grid size-8 shrink-0 place-items-center rounded-md">
					<RoleIcon class="size-4" />
				</span>
				<div class="min-w-0 leading-tight">
					<div class="truncate text-[13px] font-semibold">{auth.user.name}</div>
					<div class="text-muted-foreground text-[11px]">
						{auth.isAdmin ? 'Admin' : 'Pemohon'}
					</div>
				</div>
			</div>
		{/if}

		<nav class="flex flex-col gap-1 p-3">
			{#each tabs as tab (tab.href)}
				{@const Icon = tab.icon}
				{@const current = isCurrentPath(page.url.pathname, tab.href)}
				<a
					href={tab.href}
					aria-current={current ? 'page' : undefined}
					onclick={() => (open = false)}
					class={cn(
						'flex items-center gap-3 rounded-lg px-3 py-2.5 text-[14px] font-semibold transition-colors',
						current ? 'bg-primary/10 text-primary' : 'text-foreground hover:bg-accent'
					)}
				>
					<Icon class="size-4.5" />
					{tab.label}
					{#if tab.href === '/daftar' && pendingBadge > 0}
						<span
							class="bg-destructive text-destructive-foreground ml-auto grid h-4 min-w-4 place-items-center rounded-full px-1 font-mono text-[10px] font-semibold"
						>
							{pendingBadge}
						</span>
					{/if}
				</a>
			{/each}
		</nav>
	</Sheet.Content>
</Sheet.Root>
