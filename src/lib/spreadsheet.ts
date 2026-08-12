import { ANGGARAN, PERUNTUKAN, PRIORITAS, STATUS } from '$lib/config/workflow';
import { subtotalOf, uid } from '$lib/domain';
import type { ItemBarang, PurchaseRequest } from '$lib/types';

/** Beyond this, something is off — a plain item list never gets this big. */
export const MAX_SPREADSHEET_SIZE = 2 * 1048576; // 2 MB
const MAX_ROWS = 200;

type Field = 'nama' | 'spesifikasi' | 'qty' | 'satuan' | 'hargaSatuan';

/** Header text people actually type, mapped to the field it fills. */
const HEADER_ALIASES: Record<string, Field> = {
	'nama barang': 'nama',
	nama: 'nama',
	barang: 'nama',
	spesifikasi: 'spesifikasi',
	spek: 'spesifikasi',
	jumlah: 'qty',
	qty: 'qty',
	kuantitas: 'qty',
	satuan: 'satuan',
	'harga satuan': 'hargaSatuan',
	harga: 'hargaSatuan'
};

const REQUIRED: [Field, string][] = [
	['nama', 'Nama Barang'],
	['qty', 'Jumlah'],
	['satuan', 'Satuan'],
	['hargaSatuan', 'Harga Satuan']
];

export interface SpreadsheetImportResult {
	items: ItemBarang[];
	/** Non-empty means the import failed — `items` is then `[]`. */
	errors: string[];
}

const normalizeHeader = (h: string) => h.trim().toLowerCase().replace(/\s+/g, ' ');

/**
 * Reads a spreadsheet number the way a person wrote it.
 *
 * Numeric cells arrive as numbers and pass straight through; text needs work,
 * because "8.000.000" means eight million here but would parse as 8. The rule:
 * when both separators appear the last one is the decimal mark, and a lone
 * separator is only decimal when the digits after it can't be a thousands
 * group.
 */
function parseNumber(raw: unknown): number {
	if (typeof raw === 'number') return raw;

	let s = String(raw ?? '')
		.trim()
		.replace(/rp/gi, '')
		.replace(/\s/g, '');
	if (!s) return NaN;

	const lastDot = s.lastIndexOf('.');
	const lastComma = s.lastIndexOf(',');

	if (lastDot !== -1 && lastComma !== -1) {
		const decimal = lastDot > lastComma ? '.' : ',';
		const thousands = decimal === '.' ? ',' : '.';
		s = s.split(thousands).join('');
		if (decimal === ',') s = s.replace(',', '.');
	} else if (lastComma !== -1) {
		s = /,\d{1,2}$/.test(s) ? s.replace(',', '.') : s.split(',').join('');
	} else if (lastDot !== -1) {
		// Grouped in threes means thousands; anything else is a decimal point.
		if (/^-?\d{1,3}(\.\d{3})+$/.test(s)) s = s.split('.').join('');
	}

	return Number(s);
}

/**
 * All-or-nothing on purpose: one bad row rejects the whole file and every
 * problem is listed at once. Importing the good rows and dropping the rest
 * would hide a typo'd price from whoever approves the total.
 *
 * `xlsx` is imported lazily — it is a large library, and this is the only
 * place that needs it.
 */
export async function parseItemSpreadsheet(file: File): Promise<SpreadsheetImportResult> {
	if (file.size > MAX_SPREADSHEET_SIZE) {
		return { items: [], errors: ['Ukuran berkas melebihi 2 MB.'] };
	}

	let rows: Record<string, unknown>[];
	try {
		const XLSX = await import('xlsx');
		// `raw` keeps CSV text unparsed: left to itself the library reads
		// "1.500,50" as 1.5005, mangling the value before `parseNumber` can apply
		// the Indonesian convention. Real .xlsx cells carry explicit types, so
		// their numbers stay numbers either way.
		const wb = XLSX.read(new Uint8Array(await file.arrayBuffer()), {
			type: 'array',
			raw: true
		});
		const sheet = wb.SheetNames.length > 0 ? wb.Sheets[wb.SheetNames[0]] : null;
		if (!sheet) return { items: [], errors: ['Spreadsheet tidak berisi lembar apa pun.'] };
		rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });
	} catch {
		return {
			items: [],
			errors: ['Berkas tidak bisa dibaca. Pastikan formatnya .xlsx, .xls, atau .csv.']
		};
	}

	if (rows.length === 0) {
		return {
			items: [],
			errors: ['Spreadsheet tidak berisi data (hanya baris judul atau kosong).']
		};
	}
	if (rows.length > MAX_ROWS) {
		return {
			items: [],
			errors: [`Maksimal ${MAX_ROWS} baris per impor, berkas ini ${rows.length}.`]
		};
	}

	// Whatever the header text is, find which column feeds which field.
	const columnOf = new Map<Field, string>();
	for (const header of Object.keys(rows[0])) {
		const field = HEADER_ALIASES[normalizeHeader(header)];
		if (field && !columnOf.has(field)) columnOf.set(field, header);
	}

	const missing = REQUIRED.filter(([field]) => !columnOf.has(field)).map(([, label]) => label);
	if (missing.length > 0) {
		return {
			items: [],
			errors: [
				`Kolom wajib tidak ditemukan: ${missing.join(', ')}.`,
				'Gunakan tombol "Unduh Template" untuk format yang benar.'
			]
		};
	}

	const errors: string[] = [];
	const items: ItemBarang[] = [];

	rows.forEach((row, i) => {
		const rowNo = i + 2; // row 1 holds the headers
		const cell = (field: Field) => {
			const header = columnOf.get(field);
			return header === undefined ? undefined : row[header];
		};
		const errorsBefore = errors.length;

		const nama = String(cell('nama') ?? '').trim();
		const satuan = String(cell('satuan') ?? '').trim();
		const qty = parseNumber(cell('qty'));
		const hargaSatuan = parseNumber(cell('hargaSatuan'));

		if (!nama) errors.push(`Baris ${rowNo}: Nama Barang kosong.`);
		if (!satuan) errors.push(`Baris ${rowNo}: Satuan kosong.`);
		if (!Number.isFinite(qty) || qty <= 0) {
			errors.push(`Baris ${rowNo}: Jumlah harus angka lebih dari 0.`);
		}
		if (!Number.isFinite(hargaSatuan) || hargaSatuan < 0) {
			errors.push(`Baris ${rowNo}: Harga Satuan harus angka 0 atau lebih.`);
		}

		if (errors.length === errorsBefore) {
			items.push({
				id: uid(),
				nama,
				spesifikasi: String(cell('spesifikasi') ?? '').trim(),
				qty,
				satuan,
				hargaSatuan,
				dibayar: false
			});
		}
	});

	return errors.length > 0 ? { items: [], errors } : { items, errors: [] };
}

/** yyyy-mm-dd: unambiguous and sorts correctly as text in a spreadsheet. */
const isoDate = (s: string): string => (s ? s.slice(0, 10) : '');

/**
 * Doubles as the column order and as the header row for an empty export, so the
 * two cannot drift apart.
 */
const EXPORT_HEADERS = [
	'Kode',
	'Judul',
	'Pemohon',
	'Departemen',
	'Status',
	'Jenis Anggaran',
	'Peruntukan',
	'Nama Proyek',
	'Prioritas',
	'Tanggal Dibuat',
	'Tanggal Dibutuhkan',
	'Nama Barang',
	'Spesifikasi',
	'Jumlah',
	'Satuan',
	'Harga Satuan',
	'Subtotal',
	'Dibayar'
];

/** The numeric columns are blank, not zero, on a request that has no items. */
type ExportRow = Record<string, string | number>;

/**
 * One row per item, not per request — the report is read at the barang level,
 * and the request columns repeating per row is what makes it pivotable.
 *
 * A request with no items still contributes one row with the item columns
 * blank, so nothing silently vanishes from the export.
 *
 * Numbers stay numbers (not formatted rupiah strings) so the sheet can sum them.
 */
export async function exportRequestsToSpreadsheet(
	rows: PurchaseRequest[],
	from: string,
	to: string
) {
	const XLSX = await import('xlsx');

	const flat = rows.flatMap((r): ExportRow[] => {
		const head = {
			Kode: r.kode,
			Judul: r.judul,
			Pemohon: r.pemohon,
			Departemen: r.departemen,
			Status: STATUS[r.status]?.label ?? r.status,
			'Jenis Anggaran': ANGGARAN[r.jenisAnggaran]?.label ?? r.jenisAnggaran,
			Peruntukan: PERUNTUKAN[r.peruntukan]?.label ?? r.peruntukan,
			'Nama Proyek': r.namaProyek ?? '',
			Prioritas: PRIORITAS[r.prioritas]?.label ?? r.prioritas,
			'Tanggal Dibuat': isoDate(r.dibuatPada),
			'Tanggal Dibutuhkan': isoDate(r.tanggalDibutuhkan)
		};
		if (r.items.length === 0) {
			return [
				{
					...head,
					'Nama Barang': '',
					Spesifikasi: '',
					Jumlah: '',
					Satuan: '',
					'Harga Satuan': '',
					Subtotal: '',
					Dibayar: ''
				}
			];
		}
		return r.items.map((i) => ({
			...head,
			'Nama Barang': i.nama,
			Spesifikasi: i.spesifikasi,
			Jumlah: Number(i.qty) || 0,
			Satuan: i.satuan,
			'Harga Satuan': Number(i.hargaSatuan) || 0,
			Subtotal: subtotalOf(i),
			Dibayar: i.dibayar ? 'Ya' : 'Belum'
		}));
	});

	// An empty range still gets a sheet with headers: a file that opens and shows
	// nothing reads as "no data", where a failed download reads as a bug.
	const sheet =
		flat.length > 0
			? XLSX.utils.json_to_sheet(flat, { header: EXPORT_HEADERS })
			: XLSX.utils.aoa_to_sheet([EXPORT_HEADERS]);

	const book = XLSX.utils.book_new();
	XLSX.utils.book_append_sheet(book, sheet, 'Pengajuan');
	XLSX.writeFile(book, `laporan-pengajuan-${from}_${to}.xlsx`);
}

/** Header row plus one filled example, so the expected columns are obvious. */
export async function downloadItemTemplate() {
	const XLSX = await import('xlsx');
	const sheet = XLSX.utils.json_to_sheet([
		{
			'Nama Barang': 'Laptop',
			Spesifikasi: 'Core i5, RAM 16GB, SSD 512GB',
			Jumlah: 2,
			Satuan: 'Unit',
			'Harga Satuan': 8000000
		}
	]);
	const book = XLSX.utils.book_new();
	XLSX.utils.book_append_sheet(book, sheet, 'Rincian Barang');
	XLSX.writeFile(book, 'template-rincian-barang.xlsx');
}
