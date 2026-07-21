<script lang="ts">
	import { STATUS } from '$lib/config/workflow';
	import type { StatusKey } from '$lib/types';
	import { cn } from '$lib/utils';

	let { status, class: className }: { status: StatusKey; class?: string } = $props();

	const meta = $derived(STATUS[status]);
	const Icon = $derived(meta.icon);
</script>

<span
	class={cn(
		'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap',
		meta.chip,
		className
	)}
>
	<Icon class="size-3" />
	{meta.label}
</span>
