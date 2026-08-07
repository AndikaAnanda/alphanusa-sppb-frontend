<script lang="ts">
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import { Pagination as PaginationPrimitive } from 'bits-ui';
	import { buttonVariants } from '$lib/components/ui/button/index.js';
	import { cn, type WithoutChild } from '$lib/utils.js';

	let {
		ref = $bindable(null),
		class: className,
		children,
		...restProps
	}: WithoutChild<PaginationPrimitive.PrevButtonProps> = $props();
</script>

<PaginationPrimitive.PrevButton
	bind:ref
	data-slot="pagination-prev"
	aria-label="Halaman sebelumnya"
	class={cn(buttonVariants({ variant: 'ghost', size: 'sm' }), 'gap-1 px-2.5', className)}
	{...restProps}
>
	{#if children}
		{@render children()}
	{:else}
		<ChevronLeft class="size-3.5" />
		<span class="hidden sm:inline">Sebelumnya</span>
	{/if}
</PaginationPrimitive.PrevButton>
