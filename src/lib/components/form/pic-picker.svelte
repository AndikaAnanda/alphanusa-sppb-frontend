<script lang="ts">
	import * as Avatar from '$lib/components/ui/avatar';
	import { fmtWhatsapp } from '$lib/format';
	import type { Pic } from '$lib/types';
	import { cn } from '$lib/utils';

	let { options, value = $bindable() }: { options: Pic[]; value: string } = $props();

	const initials = (nama: string) =>
		nama
			.split(' ')
			.slice(0, 2)
			.map((w) => w[0])
			.join('')
			.toUpperCase();
</script>

<div class="flex flex-col gap-2" role="radiogroup" aria-label="PIC tujuan persetujuan">
	{#each options as pic (pic.id)}
		{@const selected = value === pic.id}
		<button
			type="button"
			role="radio"
			aria-checked={selected}
			onclick={() => (value = pic.id)}
			class={cn(
				'bg-card flex cursor-pointer items-center gap-3 rounded-[10px] border p-3 text-left transition-colors',
				selected
					? 'border-primary bg-primary/5 ring-primary ring-1 ring-inset'
					: 'hover:border-ring'
			)}
		>
			<Avatar.Root>
				<Avatar.Fallback class={cn(selected && 'bg-primary/15 text-primary')}>
					{initials(pic.nama)}
				</Avatar.Fallback>
			</Avatar.Root>

			<div class="min-w-0 flex-1">
				<div class="text-[13px] font-semibold">{pic.nama}</div>
				<div class="text-muted-foreground text-[11.5px]">{pic.jabatan}</div>
			</div>

			<div class="text-muted-foreground tabular font-mono text-[11.5px] whitespace-nowrap">
				{fmtWhatsapp(pic.whatsapp)}
			</div>
		</button>
	{/each}
</div>
