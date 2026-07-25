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
	import { getErrorMessage } from '$lib/api/client';
	import { createRequest, updateRequestStatus, uploadAttachment } from '$lib/api/requests';
	import { ANGGARAN, PERUNTUKAN, PRIORITAS } from '$lib/config/workflow';
	import { picById, pics } from '$lib/data/pic';
	import { blankItem } from '$lib/domain';
	import { waLink } from '$lib/format';
	import { fieldErrors, pengajuanSchema } from '$lib/schema';
	import { auth } from '$lib/state/auth.svelte';
	import { dataUrlToBlob } from '$lib/storage';
	import type {
		AnggaranKey,
		ItemBarang,
		OptionCard,
		PendingLampiran,
		PeruntukanKey,
		PrioritasKey
	} from '$lib/types';
	import { cn } from '$lib/utils';

	let judul = $state('');
	let departemen = $state('');
	// Notification only — the API has no field for it, so it may be left blank.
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

	async function submit(asDraft: boolean) {
		if (submitting) return;

		const parsed = pengajuanSchema.safeParse({
			judul,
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

		try {
			const created = await createRequest({
				judul: data.judul,
				departemen: data.departemen,
				jenis_anggaran: data.jenisAnggaran,
				peruntukan: data.peruntukan,
				nama_proyek: data.peruntukan === 'penjualan' ? data.namaProyek : undefined,
				prioritas: data.prioritas,
				tanggal_dibutuhkan: data.tanggalDibutuhkan,
				justifikasi: data.justifikasi,
				items: data.items
					.filter((i) => i.nama.trim() && Number(i.qty) > 0)
					.map((i) => ({
						nama: i.nama.trim(),
						spesifikasi: i.spesifikasi,
						qty: Number(i.qty),
						satuan: i.satuan,
						harga_satuan: Number(i.hargaSatuan) || 0
					}))
			});

			// Uploads need the id, so they can only run now. One at a time: there
			// are rarely many, and a partial failure stays easy to report.
			const gagal: string[] = [];
			for (const l of lampiran) {
				try {
					await uploadAttachment(created.id, await dataUrlToBlob(l.dataUrl), l.nama);
				} catch {
					gagal.push(l.nama);
				}
			}
			if (gagal.length > 0) {
				toast.warning('Sebagian lampiran gagal diunggah', { description: gagal.join(', ') });
			}

			// The payload carries no status, so the row lands as a draft; sending it
			// for approval is a second call.
			let submitted = !asDraft;
			if (!asDraft) {
				try {
					await updateRequestStatus(String(created.id), 'diajukan');
				} catch {
					submitted = false;
					toast.warning(`${created.kode} tersimpan sebagai draft`, {
						description: 'Gagal mengubah status ke diajukan — ajukan ulang dari daftar.'
					});
				}
			}

			toast.success(`${created.kode} tersimpan`, {
				description: submitted ? 'Pengajuan telah diajukan.' : 'Disimpan sebagai draft.',
				action: pic
					? {
							label: `WhatsApp ${pic.nama.split(' ')[0]}`,
							onClick: () => window.open(waLink(pic.whatsapp), '_blank')
						}
					: undefined
			});
			await goto('/daftar');
		} catch (err) {
			toast.error('Gagal menyimpan pengajuan', { description: getErrorMessage(err) });
		} finally {
			submitting = false;
		}
	}
</script>

<PageHead
	title="Buat Pengajuan Pembelian"
	description="Isi rincian barang dan anggaran, lalu simpan sebagai draft atau langsung ajukan."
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
				<!-- The requester is taken from the signed-in account server-side. -->
				<Label>Pemohon</Label>
				<div
					class="bg-muted/40 text-muted-foreground flex h-9 items-center rounded-md border px-3 text-[13.5px]"
				>
					{auth.user?.name ?? '—'}
				</div>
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

	{@render section(2, 'Notifikasi WhatsApp')}
	<div class="mb-5.5 space-y-2">
		<Label>Beri tahu PIC <span class="text-muted-foreground font-normal">(opsional)</span></Label>
		<PicPicker options={pics} bind:value={picId} />
		<p class="text-muted-foreground text-[11.5px]">
			Hanya pintasan WhatsApp setelah pengajuan tersimpan — pilihan ini belum dikirim ke sistem,
			jadi persetujuan tetap ditangani admin mana pun.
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
			Ajukan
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
