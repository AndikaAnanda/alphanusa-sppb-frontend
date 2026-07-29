<script lang="ts">
	import Check from '@lucide/svelte/icons/check';

	import * as Avatar from '$lib/components/ui/avatar';
	import type { AppUser } from '$lib/types';
	import { cn } from '$lib/utils';

	let { options, value = $bindable() }: { options: AppUser[]; value: number[] } = $props();

	const initials = (nama: string) =>
		nama
			.split(' ')
			.slice(0, 2)
			.map((w) => w[0])
			.join('')
			.toUpperCase();

	function toggle(id: number) {
		value = value.includes(id) ? value.filter((x) => x !== id) : [...value, id];
	}
</script>

<div class="flex flex-col gap-2" role="group" aria-label="PIC tujuan persetujuan">
	{#each options as pic (pic.id)}
		{@const selected = value.includes(pic.id)}
		<button
			type="button"
			role="checkbox"
			aria-checked={selected}
			onclick={() => toggle(pic.id)}
			class={cn(
				'bg-card flex cursor-pointer items-center gap-3 rounded-[10px] border p-3 text-left transition-colors',
				selected
					? 'border-primary bg-primary/5 ring-primary ring-1 ring-inset'
					: 'hover:border-ring'
			)}
		>
			<span
				class={cn(
					'grid size-4.5 shrink-0 place-items-center rounded-[5px] border transition-colors',
					selected ? 'border-primary bg-primary text-primary-foreground' : 'border-input'
				)}
			>
				{#if selected}
					<Check class="size-3" />
				{/if}
			</span>

			<Avatar.Root>
				<Avatar.Fallback class={cn(selected && 'bg-primary/15 text-primary')}>
					{initials(pic.name)}
				</Avatar.Fallback>
			</Avatar.Root>

			<div class="min-w-0 flex-1">
				<div class="text-[13px] font-semibold">{pic.name}</div>
				<div class="text-muted-foreground text-[11.5px]">{pic.department}</div>
			</div>
		</button>
	{/each}
</div>
