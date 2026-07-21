<script lang="ts">
	import type { Snippet } from 'svelte';

	let { title, description, actions }: { title: string; description?: string; actions?: Snippet } =
		$props();
</script>

<div class="mb-5 flex flex-wrap items-start gap-4">
	<div class="flex-1">
		<h1 class="text-[23px] font-semibold">{title}</h1>
		{#if description}
			<p class="text-muted-foreground mt-1 text-[13.5px]">{description}</p>
		{/if}
	</div>
	{#if actions}
		<div class="flex gap-2">{@render actions()}</div>
	{/if}
</div>
