<script lang="ts">
	import PlusCircle from '@lucide/svelte/icons/circle-plus';
	import Trash2 from '@lucide/svelte/icons/trash-2';

	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import * as Table from '$lib/components/ui/table';
	import { blankItem, subtotalOf } from '$lib/domain';
	import { rupiah } from '$lib/format';
	import type { ItemBarang } from '$lib/types';

	let { items = $bindable() }: { items: ItemBarang[] } = $props();

	const grandTotal = $derived(items.reduce((sum, i) => sum + subtotalOf(i), 0));

	const addRow = () => (items = [...items, blankItem()]);

	// The form is meaningless with zero rows, so the last one is never removable.
	const removeRow = (id: string) => {
		if (items.length > 1) items = items.filter((i) => i.id !== id);
	};
</script>

<div class="overflow-x-auto">
	<Table.Root>
		<Table.Header>
			<Table.Row class="hover:bg-transparent">
				<Table.Head class="min-w-[170px]">Nama barang</Table.Head>
				<Table.Head class="min-w-[150px]">Spesifikasi</Table.Head>
				<Table.Head class="w-[80px]">Jumlah</Table.Head>
				<Table.Head class="w-[95px]">Satuan</Table.Head>
				<Table.Head class="w-[145px] text-right">Harga satuan</Table.Head>
				<Table.Head class="w-[135px] text-right">Subtotal</Table.Head>
				<Table.Head class="w-[40px]"><span class="sr-only">Aksi</span></Table.Head>
			</Table.Row>
		</Table.Header>
		<Table.Body>
			{#each items as item, i (item.id)}
				<Table.Row class="hover:bg-transparent">
					<Table.Cell class="align-top">
						<Input
							bind:value={items[i].nama}
							placeholder="Nama barang"
							aria-label="Nama barang baris {i + 1}"
							class="h-9 text-[12.5px]"
						/>
					</Table.Cell>
					<Table.Cell class="align-top">
						<Input
							bind:value={items[i].spesifikasi}
							placeholder="Opsional"
							aria-label="Spesifikasi baris {i + 1}"
							class="h-9 text-[12.5px]"
						/>
					</Table.Cell>
					<Table.Cell class="align-top">
						<Input
							type="number"
							min="0"
							bind:value={items[i].qty}
							aria-label="Jumlah baris {i + 1}"
							class="tabular h-9 text-right font-mono text-[12.5px]"
						/>
					</Table.Cell>
					<Table.Cell class="align-top">
						<Input
							bind:value={items[i].satuan}
							aria-label="Satuan baris {i + 1}"
							class="h-9 text-[12.5px]"
						/>
					</Table.Cell>
					<Table.Cell class="align-top">
						<Input
							type="number"
							min="0"
							placeholder="0"
							bind:value={items[i].hargaSatuan}
							aria-label="Harga satuan baris {i + 1}"
							class="tabular h-9 text-right font-mono text-[12.5px]"
						/>
					</Table.Cell>
					<Table.Cell class="tabular pt-4 text-right font-mono text-[13px] font-semibold">
						{rupiah(subtotalOf(item))}
					</Table.Cell>
					<Table.Cell class="align-top">
						<Button
							variant="ghost"
							size="icon"
							class="text-muted-foreground hover:text-destructive mt-0.5 size-9"
							disabled={items.length === 1}
							onclick={() => removeRow(item.id)}
							title="Hapus baris"
						>
							<Trash2 class="size-4" />
							<span class="sr-only">Hapus baris {i + 1}</span>
						</Button>
					</Table.Cell>
				</Table.Row>
			{/each}
		</Table.Body>
	</Table.Root>
</div>

<Button variant="outline" size="sm" class="mt-3" onclick={addRow}>
	<PlusCircle class="size-4" />
	Tambah barang
</Button>

<div class="mt-3.5 flex items-center justify-between border-t-2 pt-3.5">
	<span class="text-sm font-semibold">Total estimasi</span>
	<span class="tabular font-mono text-[22px] font-semibold">{rupiah(grandTotal)}</span>
</div>
