import { z } from 'zod';

const itemSchema = z.object({
	id: z.string(),
	nama: z.string(),
	spesifikasi: z.string(),
	qty: z.union([z.number(), z.string()]),
	satuan: z.string(),
	hargaSatuan: z.union([z.number(), z.string()])
});

/**
 * Validates the create form. Rules that span fields (a project name is only
 * required for sales requests) live in `superRefine` so the message can be
 * attached to the field that actually needs attention.
 */
export const pengajuanSchema = z
	.object({
		judul: z.string().trim().min(1, 'Judul pengajuan wajib diisi.'),
		pemohon: z.string().trim().min(1, 'Nama pemohon wajib diisi.'),
		departemen: z.string().trim().min(1, 'Departemen wajib diisi.'),
		jenisAnggaran: z.enum(['capex', 'opex']),
		peruntukan: z.enum(['internal', 'penjualan']),
		namaProyek: z.string().trim().default(''),
		prioritas: z.enum(['normal', 'segera', 'mendesak']),
		tanggalDibutuhkan: z.string().default(''),
		justifikasi: z.string().default(''),
		items: z.array(itemSchema)
	})
	.superRefine((data, ctx) => {
		if (data.peruntukan === 'penjualan' && !data.namaProyek) {
			ctx.addIssue({
				code: 'custom',
				path: ['namaProyek'],
				message: 'Nama proyek wajib diisi untuk kebutuhan penjualan.'
			});
		}

		const valid = data.items.filter((i) => i.nama.trim() && Number(i.qty) > 0);
		if (valid.length === 0) {
			ctx.addIssue({
				code: 'custom',
				path: ['items'],
				message: 'Tambahkan minimal satu barang dengan nama dan jumlah.'
			});
		}
	});

export type PengajuanInput = z.input<typeof pengajuanSchema>;

/** Flattens zod issues into `{ field: message }` for inline display. */
export function fieldErrors(error: z.ZodError): Record<string, string> {
	const out: Record<string, string> = {};
	for (const issue of error.issues) {
		const key = issue.path.join('.') || 'form';
		out[key] ??= issue.message;
	}
	return out;
}
