<script lang="ts">
	import { goto } from '$app/navigation';
	import Briefcase from '@lucide/svelte/icons/briefcase';
	import Send from '@lucide/svelte/icons/send';
	import AlertTriangle from '@lucide/svelte/icons/triangle-alert';
	import { toast } from 'svelte-sonner';

	import AttachmentPicker from '$lib/components/form/attachment-picker.svelte';
	import ItemsTable from '$lib/components/form/items-table.svelte';
	import OptionCards from '$lib/components/form/option-cards.svelte';
	import PicPicker from '$lib/components/form/pic-picker.svelte';
	import PageHead from '$lib/components/layout/page-head.svelte';
	import { Button } from '$lib/components/ui/button';
	import * as Card from '$lib/components/ui/card';
	import { Input } from '$lib/components/ui/input';
	import { Label } from '$lib/components/ui/label';
	import * as Select from '$lib/components/ui/select';
	import { Textarea } from '$lib/components/ui/textarea';
	import { ANGGARAN, PERUNTUKAN, PRIORITAS } from '$lib/config/workflow';
	import { picById, pics } from '$lib/data/pic';
	import { blankItem, nextKode, uid } from '$lib/domain';
	import { fieldErrors, pengajuanSchema } from '$lib/schema';
	import { requests } from '$lib/state/requests.svelte';
	import { saveFile } from '$lib/storage';
	import type {
		AnggaranKey,
		ItemBarang,
		OptionCard,
		PendingLampiran,
		PeruntukanKey,
		PrioritasKey,
		PurchaseRequest,
		StatusKey
	} from '$lib/types';
	import { cn } from '$lib/utils';

	let judul = $state('');
	let pemohon = $state('');
	let departemen = $state('');
	// Left empty on purpose — routing an approval is too important to default.
	let picId = $state('');
	let jenisAnggaran = $state<AnggaranKey>('opex');
	let peruntukan = $state<PeruntukanKey>('internal');
	let namaProyek = $state('');
	let prioritas = $state<PrioritasKey>('normal');
	let tanggalDibutuhkan = $state('');
	let justifikasi = $state('');
	let items = $state<ItemBarang[]>([blankItem()]);
	let lampiran = $state<PendingLampiran[]>([]);

	let errors = $state<Record<string, string>>({});
	let submitting = $state(false);

	const anggaranOptions: OptionCard<AnggaranKey>[] = Object.entries(ANGGARAN).map(
		([value, meta]) => ({
			value: value as AnggaranKey,
			title: meta.label,
			desc: meta.desc,
			dot: meta.dot
		})
	);
	const peruntukanOptions: OptionCard<PeruntukanKey>[] = Object.entries(PERUNTUKAN).map(
		([value, meta]) => ({
			value: value as PeruntukanKey,
			title: meta.label,
			desc: meta.desc,
			icon: meta.icon
		})
	);
	const prioritasOptions = Object.entries(PRIORITAS).map(([value, meta]) => ({
		value,
		label: meta.label
	}));

	function submit(asDraft: boolean) {
		const parsed = pengajuanSchema.safeParse({
			judul,
			pemohon,
			departemen,
			picId,
			jenisAnggaran,
			peruntukan,
			namaProyek,
			prioritas,
			tanggalDibutuhkan,
			justifikasi,
			items
		});

		if (!parsed.success) {
			errors = fieldErrors(parsed.error);
			toast.error('Periksa kembali isian Anda', { description: Object.values(errors)[0] });
			return;
		}

		errors = {};
		submitting = true;
		const data = parsed.data;
		const pic = picById(data.picId);

		// Bytes go to their own storage keys; the request only carries metadata.
		for (const l of lampiran) saveFile(l.id, l.dataUrl);

		const status: StatusKey = asDraft ? 'draft' : 'diajukan';
		const now = new Date().toISOString();

		const req: PurchaseRequest = {
			id: uid(),
			kode: nextKode(requests.items),
			judul: data.judul,
			pemohon: data.pemohon,
			departemen: data.departemen,
			jenisAnggaran: data.jenisAnggaran,
			peruntukan: data.peruntukan,
			namaProyek: data.peruntukan === 'penjualan' ? data.namaProyek : '',
			prioritas: data.prioritas,
			tanggalDibutuhkan: data.tanggalDibutuhkan,
			justifikasi: data.justifikasi,
			picId: data.picId,
			picNama: pic?.nama ?? '',
			picWhatsapp: pic?.whatsapp ?? '',
			status,
			dibuatPada: now,
			items: data.items
				.filter((i) => i.nama.trim() && Number(i.qty) > 0)
				.map((i) => ({
					...i,
					nama: i.nama.trim(),
					qty: Number(i.qty),
					hargaSatuan: Number(i.hargaSatuan) || 0
				})),
			lampiran: lampiran.map(({ id, nama, ukuran, tipe }) => ({ id, nama, ukuran, tipe })),
			riwayat: [
				{
					status,
					oleh: data.pemohon,
					catatan: asDraft ? 'Disimpan sebagai draft.' : '',
					waktu: now
				}
			]
		};

		requests.add(req);
		toast.success(`${req.kode} tersimpan`, {
			description: asDraft
				? 'Disimpan sebagai draft.'
				: `Pengajuan dikirim ke ${pic?.nama ?? 'PIC'}.`
		});
		void goto('/daftar');
	}
</script>

<PageHead
	title="Buat Pengajuan Pembelian"
	description="Isi rincian barang dan pilih PIC yang akan meninjau pengajuan Anda."
/>

<Card.Root class="max-w-4xl gap-0 p-5.5">
	{#if Object.keys(errors).length > 0}
		<div
			class="bg-destructive/10 text-destructive mb-4 flex items-center gap-2 rounded-lg px-3.5 py-2.5 text-[12.5px]"
			role="alert"
		>
			<AlertTriangle class="size-4 shrink-0" />
			{Object.values(errors)[0]}
		</div>
	{/if}

	{@render section(1, 'Informasi Pengajuan')}
	<div class="mb-5.5 space-y-3.5">
		<div class="space-y-1.5">
			<Label for="judul">Judul pengajuan <span class="text-destructive">*</span></Label>
			<Input
				id="judul"
				bind:value={judul}
				placeholder="mis. Pengadaan laptop untuk tim desain"
				aria-invalid={Boolean(errors.judul)}
			/>
		</div>

		<div class="grid gap-3.5 sm:grid-cols-2">
			<div class="space-y-1.5">
				<Label for="pemohon">Nama pemohon <span class="text-destructive">*</span></Label>
				<Input
					id="pemohon"
					bind:value={pemohon}
					placeholder="Nama lengkap"
					aria-invalid={Boolean(errors.pemohon)}
				/>
			</div>
			<div class="space-y-1.5">
				<Label for="departemen">Departemen <span class="text-destructive">*</span></Label>
				<Input
					id="departemen"
					bind:value={departemen}
					placeholder="mis. Penjualan"
					aria-invalid={Boolean(errors.departemen)}
				/>
			</div>
		</div>

		<div class="grid gap-3.5 sm:grid-cols-2">
			<div class="space-y-1.5">
				<Label for="prioritas">Prioritas</Label>
				<Select.Root
					type="single"
					bind:value={() => prioritas, (v) => (prioritas = v as PrioritasKey)}
				>
					<Select.Trigger id="prioritas" class="w-full">
						{PRIORITAS[prioritas].label}
					</Select.Trigger>
					<Select.Content>
						{#each prioritasOptions as opt (opt.value)}
							<Select.Item value={opt.value} label={opt.label} />
						{/each}
					</Select.Content>
				</Select.Root>
			</div>
			<div class="space-y-1.5">
				<Label for="tanggal">Tanggal dibutuhkan</Label>
				<Input id="tanggal" type="date" bind:value={tanggalDibutuhkan} />
			</div>
		</div>
	</div>

	{@render section(2, 'PIC Tujuan Persetujuan')}
	<div class="mb-5.5 space-y-2">
		<Label>Kirim pengajuan ini ke <span class="text-destructive">*</span></Label>
		<div class={cn(errors.picId && 'ring-destructive/40 rounded-xl ring-1')}>
			<PicPicker options={pics} bind:value={picId} />
		</div>
		<p class="text-muted-foreground text-[11.5px]">
			PIC yang dipilih akan menerima notifikasi WhatsApp untuk meninjau pengajuan ini.
		</p>
	</div>

	{@render section(3, 'Klasifikasi Anggaran')}
	<div class="mb-5.5 space-y-4">
		<div class="space-y-2">
			<Label>Jenis anggaran</Label>
			<OptionCards options={anggaranOptions} bind:value={jenisAnggaran} name="Jenis anggaran" />
		</div>

		<div class="space-y-2">
			<Label>Peruntukan</Label>
			<OptionCards options={peruntukanOptions} bind:value={peruntukan} name="Peruntukan" />

			{#if peruntukan === 'penjualan'}
				<div
					class="bg-opex-surface border-opex-border animate-in fade-in slide-in-from-top-1 mt-3.5 rounded-xl border p-3.5"
				>
					<Label for="proyek" class="text-opex mb-2 flex items-center gap-1.5">
						<Briefcase class="size-3.5" />
						Nama proyek <span class="text-destructive">*</span>
					</Label>
					<Input
						id="proyek"
						bind:value={namaProyek}
						placeholder="mis. Pameran Trade Expo 2026 / Toko Cabang Antapani"
						aria-invalid={Boolean(errors.namaProyek)}
						class="bg-card"
					/>
				</div>
			{/if}
		</div>
	</div>

	{@render section(4, 'Rincian Barang')}
	<div class={cn('mb-5.5', errors.items && 'ring-destructive/40 rounded-lg ring-1')}>
		<ItemsTable bind:items />
	</div>

	{@render section(5, 'Justifikasi')}
	<div class="mb-5.5 space-y-1.5">
		<Label for="justifikasi">Alasan / kebutuhan</Label>
		<Textarea
			id="justifikasi"
			bind:value={justifikasi}
			placeholder="Jelaskan mengapa barang ini dibutuhkan…"
			class="min-h-[70px]"
		/>
	</div>

	{@render section(6, 'Lampiran Pendukung')}
	<div class="mb-5.5">
		<AttachmentPicker bind:lampiran />
	</div>

	<div class="flex justify-end gap-2.5">
		<Button variant="outline" disabled={submitting} onclick={() => submit(true)}>
			Simpan Draft
		</Button>
		<Button disabled={submitting} onclick={() => submit(false)}>
			<Send class="size-4" />
			Ajukan ke PIC
		</Button>
	</div>
</Card.Root>

{#snippet section(no: number, title: string)}
	<h2
		class="font-display text-primary mb-3.5 flex items-center gap-2 text-[13px] font-semibold tracking-widest uppercase"
	>
		<span
			class="bg-muted text-muted-foreground grid size-5 place-items-center rounded-md font-mono text-[11px]"
		>
			{no}
		</span>
		{title}
	</h2>
{/snippet}
