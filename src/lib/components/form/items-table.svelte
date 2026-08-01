<script lang="ts">
	import PlusCircle from '@lucide/svelte/icons/circle-plus';
	import Download from '@lucide/svelte/icons/download';
	import FileSpreadsheet from '@lucide/svelte/icons/file-spreadsheet';
	import LoaderCircle from '@lucide/svelte/icons/loader-circle';
	import Trash2 from '@lucide/svelte/icons/trash-2';
	import TriangleAlert from '@lucide/svelte/icons/triangle-alert';
	import { toast } from 'svelte-sonner';

	import { Button } from '$lib/components/ui/button';
	import * as Dialog from '$lib/components/ui/dialog';
	import { Input } from '$lib/components/ui/input';
	import * as Table from '$lib/components/ui/table';
	import { blankItem, subtotalOf } from '$lib/domain';
	import { rupiah } from '$lib/format';
	import { downloadItemTemplate, parseItemSpreadsheet } from '$lib/spreadsheet';
	import type { ItemBarang } from '$lib/types';

	let { items = $bindable() }: { items: ItemBarang[] } = $props();

	const grandTotal = $derived(items.reduce((sum, i) => sum + subtotalOf(i), 0));

	const addRow = () => (items = [...items, blankItem()]);

	// The form is meaningless with zero rows, so the last one is never removable.
	const removeRow = (id: string) => {
		if (items.length > 1) items = items.filter((i) => i.id !== id);
	};

	let fileInput: HTMLInputElement | null = $state(null);
	let importing = $state(false);
	let importErrors = $state<string[]>([]);
	/** Parsed rows held back until the user agrees to overwrite what's there. */
	let pendingImport = $state<ItemBarang[] | null>(null);

	/** A single untouched starter row does not count as work worth protecting. */
	function hasMeaningfulData() {
		if (items.length > 1) return true;
		const first = items[0];
		if (!first) return false;
		return Boolean(
			String(first.nama).trim() || String(first.spesifikasi).trim() || Number(first.hargaSatuan) > 0
		);
	}

	function applyImport(rows: ItemBarang[]) {
		items = rows;
		pendingImport = null;
		toast.success(`${rows.length} barang diimpor dari spreadsheet.`);
	}

	async function onFileChange(event: Event) {
		const input = event.currentTarget as HTMLInputElement;
		const file = input.files?.[0];
		// Reset first so picking the same file again still fires a change event.
		input.value = '';
		if (!file) return;

		importing = true;
		const result = await parseItemSpreadsheet(file);
		importing = false;

		if (result.errors.length > 0) {
			importErrors = result.errors;
		} else if (hasMeaningfulData()) {
			pendingImport = result.items;
		} else {
			applyImport(result.items);
		}
	}

	async function onDownloadTemplate() {
		try {
			await downloadItemTemplate();
		} catch {
			toast.error('Gagal mengunduh template.');
		}
	}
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

<input bind:this={fileInput} type="file" accept=".xlsx,.xls,.csv" hidden onchange={onFileChange} />

<div class="mt-3 flex flex-wrap gap-2">
	<Button variant="outline" size="sm" onclick={addRow}>
		<PlusCircle class="size-4" />
		Tambah barang
	</Button>
	<Button variant="outline" size="sm" disabled={importing} onclick={() => fileInput?.click()}>
		{#if importing}
			<LoaderCircle class="size-4 animate-spin" />
			Membaca…
		{:else}
			<FileSpreadsheet class="size-4" />
			Import Spreadsheet
		{/if}
	</Button>
	<Button variant="ghost" size="sm" onclick={onDownloadTemplate}>
		<Download class="size-4" />
		Unduh Template
	</Button>
</div>

<div class="mt-3.5 flex items-center justify-between border-t-2 pt-3.5">
	<span class="text-sm font-semibold">Total estimasi</span>
	<span class="tabular font-mono text-[22px] font-semibold">{rupiah(grandTotal)}</span>
</div>

<!-- Overwrite guard: only shown when the table already holds real data. -->
<Dialog.Root open={pendingImport !== null} onOpenChange={(open) => !open && (pendingImport = null)}>
	<Dialog.Content>
		<Dialog.Header>
			<Dialog.Title>Timpa rincian barang?</Dialog.Title>
			<Dialog.Description>
				Tabel sudah berisi data. Impor akan mengganti seluruh isinya dengan
				<span class="text-foreground font-semibold">{pendingImport?.length ?? 0} baris</span>
				dari spreadsheet.
			</Dialog.Description>
		</Dialog.Header>
		<Dialog.Footer>
			<Button variant="outline" onclick={() => (pendingImport = null)}>Batal</Button>
			<Button onclick={() => pendingImport && applyImport(pendingImport)}>Timpa</Button>
		</Dialog.Footer>
	</Dialog.Content>
</Dialog.Root>

<Dialog.Root open={importErrors.length > 0} onOpenChange={(open) => !open && (importErrors = [])}>
	<Dialog.Content>
		<Dialog.Header>
			<Dialog.Title class="flex items-center gap-2">
				<TriangleAlert class="text-destructive size-4.5" />
				Impor gagal
			</Dialog.Title>
			<Dialog.Description>
				Tidak ada baris yang diimpor. Perbaiki hal berikut lalu coba lagi.
			</Dialog.Description>
		</Dialog.Header>
		<ul
			class="bg-muted/40 max-h-60 overflow-y-auto rounded-lg border p-3 text-[12.5px] leading-relaxed"
		>
			{#each importErrors as message, i (i)}
				<li class="text-destructive list-inside list-disc">{message}</li>
			{/each}
		</ul>
		<Dialog.Footer>
			<Button variant="outline" onclick={() => (importErrors = [])}>Tutup</Button>
		</Dialog.Footer>
	</Dialog.Content>
</Dialog.Root>
