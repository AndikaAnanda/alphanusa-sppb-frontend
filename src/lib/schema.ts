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
		departemen: z.string().trim().min(1, 'Departemen wajib diisi.'),
		// The nominated admins (`pic`) are optional and unvalidated, so they are
		// kept out of this schema and read straight from the form state.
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

/**
 * Shape check for the sign-in form. Credentials are verified by the API — this
 * only saves a round trip on input the backend would reject anyway.
 */
export const loginSchema = z.object({
	email: z.email('Format email tidak valid.'),
	password: z.string().min(6, 'Password minimal 6 karakter.')
});

export type LoginInput = z.input<typeof loginSchema>;

/**
 * Kept as typed — nothing normalises to 62xxx, because nothing links to wa.me
 * yet. Loose on purpose: it rejects letters and stray punctuation without
 * guessing at country conventions.
 */
const whatsappSchema = z
	.string()
	.trim()
	.min(1, 'Nomor WhatsApp wajib diisi.')
	.regex(/^[0-9+\-\s]+$/, 'Nomor WhatsApp hanya boleh angka, spasi, + dan -.')
	.refine((v) => v.replace(/\D/g, '').length >= 9, 'Nomor WhatsApp minimal 9 digit.');

/**
 * Public sign-up fields. `role` is not here — the form always registers a
 * `pemohon`; admins are created from the user-management page instead.
 */
export const registerSchema = z.object({
	name: z.string().trim().min(2, 'Nama minimal 2 karakter.'),
	email: z.email('Format email tidak valid.'),
	password: z.string().min(6, 'Password minimal 6 karakter.'),
	department: z.string().trim().min(1, 'Departemen wajib diisi.'),
	whatsapp: whatsappSchema
});

export type RegisterInput = z.input<typeof registerSchema>;

/**
 * The admin's create/edit user form. Password is required when creating but
 * optional when editing (blank keeps the existing one), so the rule lives in
 * `superRefine` where it can see the `isEdit` flag.
 */
export const userFormSchema = z
	.object({
		name: z.string().trim().min(2, 'Nama minimal 2 karakter.'),
		email: z.email('Format email tidak valid.'),
		department: z.string().trim().min(1, 'Departemen wajib diisi.'),
		whatsapp: whatsappSchema,
		role: z.enum(['admin', 'pemohon']),
		password: z.string(),
		isEdit: z.boolean()
	})
	.superRefine((data, ctx) => {
		if (data.password && data.password.length < 6) {
			ctx.addIssue({
				code: 'custom',
				path: ['password'],
				message: 'Password minimal 6 karakter.'
			});
		} else if (!data.isEdit && !data.password) {
			ctx.addIssue({ code: 'custom', path: ['password'], message: 'Password wajib diisi.' });
		}
	});

export type UserFormInput = z.input<typeof userFormSchema>;

/** Flattens zod issues into `{ field: message }` for inline display. */
export function fieldErrors(error: z.ZodError): Record<string, string> {
	const out: Record<string, string> = {};
	for (const issue of error.issues) {
		const key = issue.path.join('.') || 'form';
		out[key] ??= issue.message;
	}
	return out;
}
