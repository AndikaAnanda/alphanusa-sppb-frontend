<script lang="ts">
	import { Pagination as PaginationPrimitive } from 'bits-ui';
	import { buttonVariants } from '$lib/components/ui/button/index.js';
	import { cn, type WithoutChild } from '$lib/utils.js';

	let {
		ref = $bindable(null),
		class: className,
		isActive = false,
		size = 'icon-sm',
		page,
		children,
		...restProps
	}: WithoutChild<PaginationPrimitive.PageProps> & {
		isActive?: boolean;
		size?: 'default' | 'sm' | 'icon' | 'icon-sm';
	} = $props();
</script>

<PaginationPrimitive.Page
	bind:ref
	{page}
	data-slot="pagination-link"
	data-active={isActive}
	aria-current={isActive ? 'page' : undefined}
	class={cn(
		buttonVariants({ variant: isActive ? 'outline' : 'ghost', size }),
		'tabular font-mono',
		className
	)}
	{...restProps}
>
	{#if children}
		{@render children()}
	{:else}
		{page.value}
	{/if}
</PaginationPrimitive.Page>
