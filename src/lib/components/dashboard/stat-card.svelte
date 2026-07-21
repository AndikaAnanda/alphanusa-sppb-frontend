<script lang="ts">
	import type { Icon as IconType } from '@lucide/svelte';

	import * as Card from '$lib/components/ui/card';
	import { cn } from '$lib/utils';

	let {
		label,
		value,
		hint,
		icon: Icon,
		tone
	}: {
		label: string;
		value: string | number;
		hint: string;
		icon: typeof IconType;
		/** Tailwind classes for the icon badge, e.g. `bg-x-surface text-x`. */
		tone: string;
	} = $props();
</script>

<Card.Root class="gap-0 p-4">
	<div class="flex items-center gap-2">
		<span class="text-muted-foreground flex items-center gap-1.5 text-xs font-medium">
			<Icon class="size-3.5" />
			{label}
		</span>
		<span class={cn('ml-auto grid size-6.5 place-items-center rounded-md', tone)}>
			<Icon class="size-4" />
		</span>
	</div>
	<div
		class={cn(
			'font-display mt-2 leading-none font-semibold',
			typeof value === 'string' ? 'text-[22px]' : 'text-3xl'
		)}
	>
		{value}
	</div>
	<div class="text-muted-foreground mt-1.5 text-[11.5px]">{hint}</div>
</Card.Root>
