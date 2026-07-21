<script lang="ts" generics="T extends string">
	import type { OptionCard } from '$lib/types';
	import { cn } from '$lib/utils';

	let {
		options,
		value = $bindable(),
		name
	}: { options: OptionCard<T>[]; value: T; name: string } = $props();
</script>

<div class="flex flex-wrap gap-2" role="radiogroup" aria-label={name}>
	{#each options as option (option.value)}
		{@const Icon = option.icon}
		{@const selected = value === option.value}
		<button
			type="button"
			role="radio"
			aria-checked={selected}
			onclick={() => (value = option.value)}
			class={cn(
				'bg-card min-w-[130px] flex-1 cursor-pointer rounded-[10px] border p-3 text-left transition-colors',
				selected
					? 'border-primary bg-primary/5 ring-primary ring-1 ring-inset'
					: 'hover:border-ring'
			)}
		>
			<div class="flex items-center gap-2 text-[13px] font-semibold">
				{#if option.dot}
					<span class={cn('size-2.5 rounded-full', option.dot)}></span>
				{:else if Icon}
					<Icon class="size-4" />
				{/if}
				{option.title}
			</div>
			<div class="text-muted-foreground mt-0.5 text-[11.5px]">{option.desc}</div>
		</button>
	{/each}
</div>
