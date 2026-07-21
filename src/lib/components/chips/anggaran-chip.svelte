<script lang="ts">
	import { ANGGARAN } from '$lib/config/workflow';
	import type { AnggaranKey } from '$lib/types';
	import { cn } from '$lib/utils';

	let { anggaran, class: className }: { anggaran: AnggaranKey; class?: string } = $props();

	const meta = $derived(ANGGARAN[anggaran]);
</script>

<span
	class={cn(
		'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-mono text-[11px] font-semibold tracking-wide whitespace-nowrap',
		meta.chip,
		className
	)}
>
	<span class={cn('size-1.5 rounded-full', meta.dot)}></span>
	{meta.label}
</span>
