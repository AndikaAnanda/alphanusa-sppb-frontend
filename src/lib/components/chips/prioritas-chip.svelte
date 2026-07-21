<script lang="ts">
	import { PRIORITAS } from '$lib/config/workflow';
	import type { PrioritasKey } from '$lib/types';
	import { cn } from '$lib/utils';

	let { prioritas, class: className }: { prioritas: PrioritasKey; class?: string } = $props();

	const meta = $derived(PRIORITAS[prioritas]);
	const Icon = $derived(meta.icon);
</script>

<!-- Normal priority is the default and carries no signal, so it stays unlabelled. -->
{#if prioritas !== 'normal'}
	<span
		class={cn(
			'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap',
			meta.chip,
			className
		)}
	>
		{#if Icon}
			<Icon class="size-3" />
		{/if}
		{meta.label}
	</span>
{/if}
