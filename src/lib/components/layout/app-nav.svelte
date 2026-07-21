<script lang="ts">
	import { page } from '$app/state';
	import PlusCircle from '@lucide/svelte/icons/circle-plus';
	import ClipboardList from '@lucide/svelte/icons/clipboard-list';
	import LayoutDashboard from '@lucide/svelte/icons/layout-dashboard';

	import { requests } from '$lib/state/requests.svelte';
	import { session } from '$lib/state/session.svelte';
	import { cn } from '$lib/utils';

	const tabs = [
		{ href: '/', label: 'Dashboard', icon: LayoutDashboard },
		{ href: '/buat', label: 'Buat Pengajuan', icon: PlusCircle },
		{ href: '/daftar', label: 'Daftar Pengajuan', icon: ClipboardList }
	];

	const isCurrent = (href: string) =>
		href === '/' ? page.url.pathname === '/' : page.url.pathname.startsWith(href);

	/** Logistik is the one who acts on the queue, so only they see the count. */
	const pendingBadge = $derived(session.isLogistik ? requests.pending.length : 0);
</script>

<nav class="bg-card sticky top-15 z-20 border-b">
	<div class="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-5">
		{#each tabs as tab (tab.href)}
			{@const Icon = tab.icon}
			{@const current = isCurrent(tab.href)}
			<a
				href={tab.href}
				aria-current={current ? 'page' : undefined}
				class={cn(
					'-mb-px flex items-center gap-2 border-b-2 px-3.5 py-3.5 text-[13.5px] font-semibold whitespace-nowrap transition-colors',
					current
						? 'border-primary text-primary'
						: 'text-muted-foreground hover:text-foreground border-transparent'
				)}
			>
				<Icon class="size-4" />
				{tab.label}
				{#if tab.href === '/daftar' && pendingBadge > 0}
					<span
						class="bg-destructive text-destructive-foreground grid h-4 min-w-4 place-items-center rounded-full px-1 font-mono text-[10px] font-semibold"
					>
						{pendingBadge}
					</span>
				{/if}
			</a>
		{/each}
	</div>
</nav>
