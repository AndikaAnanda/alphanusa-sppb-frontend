<script lang="ts">
	import UploadCloud from '@lucide/svelte/icons/cloud-upload';
	import { toast } from 'svelte-sonner';

	import AttachmentRow from '$lib/components/requests/attachment-row.svelte';
	import { uid } from '$lib/domain';
	import { fmtSize } from '$lib/format';
	import { MAX_FILE, readAsDataURL } from '$lib/storage';
	import type { PendingLampiran } from '$lib/types';
	import { cn } from '$lib/utils';

	let { lampiran = $bindable() }: { lampiran: PendingLampiran[] } = $props();

	let dragging = $state(false);
	let input: HTMLInputElement | null = $state(null);

	async function accept(fileList: FileList | null) {
		const files = Array.from(fileList ?? []);
		if (files.length === 0) return;

		const tooBig = files.filter((f) => f.size > MAX_FILE);
		const ok = files.filter((f) => f.size <= MAX_FILE);

		if (tooBig.length > 0) {
			toast.error(`${tooBig.length} berkas dilewati`, {
				description: `Maksimal ${fmtSize(MAX_FILE)} per berkas: ${tooBig
					.map((f) => f.name)
					.join(', ')}`
			});
		}

		const read = await Promise.all(
			ok.map(async (f) => ({
				id: uid(),
				nama: f.name,
				ukuran: f.size,
				tipe: f.type || 'file',
				dataUrl: await readAsDataURL(f)
			}))
		);

		lampiran = [...lampiran, ...read];
		if (read.length > 0) toast.success(`${read.length} berkas ditambahkan.`);
	}

	function onDrop(event: DragEvent) {
		event.preventDefault();
		dragging = false;
		void accept(event.dataTransfer?.files ?? null);
	}
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div
	role="button"
	tabindex="0"
	ondragover={(e) => {
		e.preventDefault();
		dragging = true;
	}}
	ondragleave={() => (dragging = false)}
	ondrop={onDrop}
	onclick={() => input?.click()}
	onkeydown={(e) => {
		if (e.key === 'Enter' || e.key === ' ') {
			e.preventDefault();
			input?.click();
		}
	}}
	class={cn(
		'cursor-pointer rounded-xl border-[1.5px] border-dashed p-5 text-center transition-colors',
		dragging ? 'border-primary bg-primary/5' : 'bg-muted/30 hover:border-primary hover:bg-primary/5'
	)}
>
	<input
		bind:this={input}
		type="file"
		multiple
		hidden
		onchange={(e) => {
			const el = e.currentTarget;
			void accept(el.files);
			el.value = '';
		}}
	/>
	<div
		class="bg-primary/10 text-primary mx-auto mb-2.5 grid size-9.5 place-items-center rounded-lg"
	>
		<UploadCloud class="size-5" />
	</div>
	<div class="text-[13.5px] font-semibold">
		<span class="text-primary">Pilih berkas</span> atau tarik ke sini
	</div>
	<div class="text-muted-foreground mt-1 text-[11.5px]">
		Penawaran, spesifikasi, foto, dsb · maks {fmtSize(MAX_FILE)} / berkas
	</div>
</div>

{#if lampiran.length > 0}
	<div class="mt-3 flex flex-col gap-2">
		{#each lampiran as l (l.id)}
			<AttachmentRow
				lampiran={l}
				dataUrl={l.dataUrl}
				onRemove={(id) => (lampiran = lampiran.filter((x) => x.id !== id))}
			/>
		{/each}
	</div>
{/if}
