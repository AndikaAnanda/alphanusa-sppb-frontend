<script lang="ts">
	import { Pagination as PaginationPrimitive } from 'bits-ui';
	import { cn, type WithoutChildrenOrChild } from '$lib/utils.js';

	let {
		ref = $bindable(null),
		class: className,
		page = $bindable(1),
		count = 0,
		perPage = 10,
		siblingCount = 1,
		children,
		...restProps
	}: WithoutChildrenOrChild<PaginationPrimitive.RootProps> & {
		children?: PaginationPrimitive.RootProps['children'];
	} = $props();
</script>

<PaginationPrimitive.Root
	bind:ref
	bind:page
	{count}
	{perPage}
	{siblingCount}
	data-slot="pagination"
	class={cn('mx-auto flex w-full flex-col items-center gap-1', className)}
	{...restProps}
>
	{#snippet children({ pages, range, currentPage })}
		{@render children?.({ pages, range, currentPage })}
	{/snippet}
</PaginationPrimitive.Root>
