import { uid } from '$lib/domain';
import { toDateInput } from '$lib/format';
import type { Pic, PurchaseRequest } from '$lib/types';

import { pics } from './pic';

const DAY = 86_400_000;

/** Copies a PIC onto a request the same way the create form does. */
const routedTo = (p: Pic) => ({ picId: p.id, picNama: p.nama, picWhatsapp: p.whatsapp });

/**
 * Dummy data. Dates are generated relative to "now" so the dashboard always
 * shows a plausible mix of overdue, imminent, and upcoming requests.
 */
export function seedRequests(): PurchaseRequest[] {
	const now = Date.now();
	const at = (days: number) => new Date(now + days * DAY).toISOString();
	const due = (days: number) => toDateInput(new Date(now + days * DAY));

	return [
		{
			id: uid(),
			kode: 'PR-2026-014',
			judul: 'Laptop desain untuk tim kreatif',
			pemohon: 'Rani Puspita',
			departemen: 'Kreatif & Desain',
			jenisAnggaran: 'capex',
			peruntukan: 'internal',
			prioritas: 'segera',
			tanggalDibutuhkan: due(9),
			justifikasi:
				'Perangkat lama tidak kuat menjalankan software desain terbaru, sering hang saat rendering.',
			...routedTo(pics[0]),
			dibuatPada: at(-3),
			status: 'diproses',
			items: [
				{
					id: uid(),
					nama: 'Laptop workstation 16"',
					spesifikasi: '32GB RAM, GPU dedicated, SSD 1TB',
					qty: 2,
					satuan: 'unit',
					hargaSatuan: 28_500_000
				}
			],
			lampiran: [],
			riwayat: [
				{ status: 'diajukan', oleh: 'Rani Puspita', catatan: '', waktu: at(-3) },
				{
					status: 'disetujui',
					oleh: 'Logistik',
					catatan: 'Disetujui, lanjut pengadaan.',
					waktu: at(-2)
				},
				{
					status: 'diproses',
					oleh: 'Logistik',
					catatan: 'PO diterbitkan ke vendor.',
					waktu: at(-1)
				}
			]
		},
		{
			id: uid(),
			kode: 'PR-2026-015',
			judul: 'ATK & kebutuhan cetak bulanan',
			pemohon: 'Dwi Handoko',
			departemen: 'Umum & Administrasi',
			jenisAnggaran: 'opex',
			peruntukan: 'internal',
			prioritas: 'normal',
			tanggalDibutuhkan: due(5),
			justifikasi: 'Stok ATK bulanan menipis.',
			...routedTo(pics[1]),
			dibuatPada: at(-6),
			status: 'diterima',
			items: [
				{
					id: uid(),
					nama: 'Kertas A4 80gsm',
					spesifikasi: '1 rim = 500 lembar',
					qty: 20,
					satuan: 'rim',
					hargaSatuan: 58_000
				},
				{
					id: uid(),
					nama: 'Tinta printer',
					spesifikasi: 'set 4 warna',
					qty: 6,
					satuan: 'set',
					hargaSatuan: 185_000
				}
			],
			lampiran: [],
			riwayat: [
				{ status: 'diajukan', oleh: 'Dwi Handoko', catatan: '', waktu: at(-6) },
				{ status: 'disetujui', oleh: 'Logistik', catatan: '', waktu: at(-5) },
				{ status: 'diproses', oleh: 'Logistik', catatan: '', waktu: at(-4) },
				{
					status: 'diterima',
					oleh: 'Logistik',
					catatan: 'Barang lengkap diterima gudang.',
					waktu: at(-2)
				}
			]
		},
		{
			id: uid(),
			kode: 'PR-2026-016',
			judul: 'Sample produk untuk pameran dagang',
			pemohon: 'Siti Marlina',
			departemen: 'Penjualan',
			jenisAnggaran: 'opex',
			peruntukan: 'penjualan',
			namaProyek: 'Pameran Trade Expo 2026',
			prioritas: 'mendesak',
			tanggalDibutuhkan: due(4),
			justifikasi:
				'Dibutuhkan untuk booth pameran minggu depan, sebagai contoh display ke calon klien.',
			...routedTo(pics[2]),
			dibuatPada: at(-1),
			status: 'diajukan',
			items: [
				{
					id: uid(),
					nama: 'Sample kemasan produk',
					spesifikasi: 'varian lengkap',
					qty: 50,
					satuan: 'pcs',
					hargaSatuan: 42_000
				},
				{
					id: uid(),
					nama: 'Brosur & katalog cetak',
					spesifikasi: 'full color A5',
					qty: 300,
					satuan: 'lembar',
					hargaSatuan: 3_500
				}
			],
			lampiran: [],
			riwayat: [{ status: 'diajukan', oleh: 'Siti Marlina', catatan: '', waktu: at(-1) }]
		},
		{
			id: uid(),
			kode: 'PR-2026-017',
			judul: 'Rak display untuk toko cabang baru',
			pemohon: 'Bagus Prakoso',
			departemen: 'Penjualan',
			jenisAnggaran: 'capex',
			peruntukan: 'penjualan',
			namaProyek: 'Pembukaan Toko Cabang Antapani',
			prioritas: 'segera',
			tanggalDibutuhkan: due(14),
			justifikasi: 'Melengkapi toko cabang yang akan dibuka bulan depan.',
			...routedTo(pics[0]),
			dibuatPada: at(-2),
			status: 'disetujui',
			items: [
				{
					id: uid(),
					nama: 'Rak display gondola',
					spesifikasi: 'tinggi 180cm, 5 tingkat',
					qty: 8,
					satuan: 'unit',
					hargaSatuan: 2_350_000
				}
			],
			lampiran: [],
			riwayat: [
				{ status: 'diajukan', oleh: 'Bagus Prakoso', catatan: '', waktu: at(-2) },
				{
					status: 'disetujui',
					oleh: 'Logistik',
					catatan: 'Setuju, cek vendor termurah dulu.',
					waktu: at(-1)
				}
			]
		},
		{
			id: uid(),
			kode: 'PR-2026-018',
			judul: 'Langganan software manajemen proyek',
			pemohon: 'Rani Puspita',
			departemen: 'Kreatif & Desain',
			jenisAnggaran: 'opex',
			peruntukan: 'internal',
			prioritas: 'normal',
			tanggalDibutuhkan: due(20),
			justifikasi: 'Untuk koordinasi tim.',
			...routedTo(pics[1]),
			dibuatPada: at(-4),
			status: 'ditolak',
			items: [
				{
					id: uid(),
					nama: 'Lisensi software tahunan',
					spesifikasi: '10 seat',
					qty: 1,
					satuan: 'paket',
					hargaSatuan: 14_400_000
				}
			],
			lampiran: [],
			riwayat: [
				{ status: 'diajukan', oleh: 'Rani Puspita', catatan: '', waktu: at(-4) },
				{
					status: 'ditolak',
					oleh: 'Logistik',
					catatan: 'Sudah ada tool serupa berlisensi. Gunakan yang existing dulu.',
					waktu: at(-3)
				}
			]
		}
	];
}
