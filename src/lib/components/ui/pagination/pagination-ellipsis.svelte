<script lang="ts">
	import Ellipsis from '@lucide/svelte/icons/ellipsis';
	import type { HTMLAttributes } from 'svelte/elements';
	import { cn, type WithElementRef } from '$lib/utils.js';

	let {
		ref = $bindable(null),
		class: className,
		children,
		...restProps
	}: WithElementRef<HTMLAttributes<HTMLSpanElement>, HTMLSpanElement> = $props();
</script>

<span
	bind:this={ref}
	aria-hidden="true"
	data-slot="pagination-ellipsis"
	class={cn('flex size-8 items-center justify-center', className)}
	{...restProps}
>
	{#if children}
		{@render children()}
	{:else}
		<Ellipsis class="text-muted-foreground size-4" />
		<span class="sr-only">Halaman lainnya</span>
	{/if}
</span>
