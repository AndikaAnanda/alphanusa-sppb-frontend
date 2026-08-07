<script lang="ts">
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import { Pagination as PaginationPrimitive } from 'bits-ui';
	import { buttonVariants } from '$lib/components/ui/button/index.js';
	import { cn, type WithoutChild } from '$lib/utils.js';

	let {
		ref = $bindable(null),
		class: className,
		children,
		...restProps
	}: WithoutChild<PaginationPrimitive.NextButtonProps> = $props();
</script>

<PaginationPrimitive.NextButton
	bind:ref
	data-slot="pagination-next"
	aria-label="Halaman berikutnya"
	class={cn(buttonVariants({ variant: 'ghost', size: 'sm' }), 'gap-1 px-2.5', className)}
	{...restProps}
>
	{#if children}
		{@render children()}
	{:else}
		<span class="hidden sm:inline">Berikutnya</span>
		<ChevronRight class="size-3.5" />
	{/if}
</PaginationPrimitive.NextButton>
