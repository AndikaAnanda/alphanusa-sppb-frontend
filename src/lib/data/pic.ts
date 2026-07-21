import type { Pic } from '$lib/types';

/**
 * The people a request can be routed to for approval.
 *
 * Static for now — swap this for a fetch once the backend exposes the roster.
 * The ids are hardcoded rather than generated: saved requests reference them
 * from localStorage, so they have to survive a page reload.
 */
export const pics: Pic[] = [
	{
		id: 'pic-1',
		nama: 'Herman Wijaya',
		jabatan: 'Kepala Logistik',
		whatsapp: '6281234567801'
	},
	{
		id: 'pic-2',
		nama: 'Yuni Astuti',
		jabatan: 'Staf Pengadaan',
		whatsapp: '6281234567802'
	},
	{
		id: 'pic-3',
		nama: 'Fajar Nugroho',
		jabatan: 'Staf Pengadaan — Non-Teknis',
		whatsapp: '6281234567803'
	}
];

export const picById = (id: string): Pic | undefined => pics.find((p) => p.id === id);
