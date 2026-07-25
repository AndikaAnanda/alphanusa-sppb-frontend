import type { Icon as IconType } from '@lucide/svelte';

export type LucideIcon = typeof IconType;

export type StatusKey = 'draft' | 'diajukan' | 'disetujui' | 'diproses' | 'diterima' | 'ditolak';
export type AnggaranKey = 'capex' | 'opex';
export type PeruntukanKey = 'internal' | 'penjualan';
export type PrioritasKey = 'normal' | 'segera' | 'mendesak';
export type Role = 'admin' | 'pemohon';

/** The signed-in account, as the auth API returns it. `role` decides who may approve. */
export interface AuthUser {
	id: number;
	name: string;
	email: string;
	role: Role;
	/** Only `GET /auth/me` returns this — the login response leaves it out. */
	department?: string;
}

/** Body of `POST /auth/register`. */
export interface RegisterPayload {
	name: string;
	email: string;
	password: string;
	department: string;
	role: Role;
}

/** How many requests fall under one classification, and what they are worth. */
export interface DashboardBucket {
	count: number;
	value: number;
}

/** Everything `GET /dashboard` returns — the API does all the aggregating. */
export interface DashboardStats {
	pending: number;
	approved: number;
	processing: number;
	received: number;
	rejected: number;
	draft: number;
	active_value: number;
	capex: DashboardBucket;
	opex: DashboardBucket;
	internal: DashboardBucket;
	penjualan: DashboardBucket;
}

/** Someone a request can be routed to for approval. */
export interface Pic {
	id: string;
	nama: string;
	jabatan: string;
	/** Digits only, country code included — ready for a wa.me link. */
	whatsapp: string;
}

export interface ItemBarang {
	id: string;
	nama: string;
	spesifikasi: string;
	/** Kept as string while the row is being edited, coerced to number on submit. */
	qty: number | string;
	satuan: string;
	hargaSatuan: number | string;
}

/** Only metadata lives on the request — the bytes are stored under their own key. */
export interface LampiranMeta {
	id: string;
	nama: string;
	ukuran: number;
	tipe: string;
}

/** An attachment plus its bytes, held in the form until the request is saved. */
export interface PendingLampiran extends LampiranMeta {
	dataUrl: string;
}

export interface RiwayatEntry {
	status: StatusKey;
	oleh: string;
	catatan: string;
	waktu: string;
}

export interface PurchaseRequest {
	id: string;
	kode: string;
	judul: string;
	pemohon: string;
	departemen: string;
	jenisAnggaran: AnggaranKey;
	peruntukan: PeruntukanKey;
	/** Required when peruntukan is 'penjualan'. */
	namaProyek?: string;
	prioritas: PrioritasKey;
	tanggalDibutuhkan: string;
	justifikasi: string;
	/**
	 * Who the request was sent to for approval. Name and number are copied in
	 * rather than looked up by id so an old request keeps showing the person it
	 * was actually sent to, even after the PIC roster changes.
	 */
	picId: string;
	picNama: string;
	picWhatsapp: string;
	dibuatPada: string;
	status: StatusKey;
	items: ItemBarang[];
	lampiran: LampiranMeta[];
	riwayat: RiwayatEntry[];
}

/** One selectable card in the form's segmented option groups. */
export interface OptionCard<V extends string> {
	value: V;
	title: string;
	desc: string;
	icon?: LucideIcon;
	/** Colour swatch shown instead of an icon, e.g. `bg-capex`. */
	dot?: string;
}

/** Only what `GET /requests` can actually filter on — see `ListParams`. */
export interface RequestFilters {
	q: string;
	status: StatusKey | 'all';
	anggaran: AnggaranKey | 'all';
}

/** Pagination block returned alongside every request list. */
export interface RequestListMeta {
	page: number;
	limit: number;
	total: number;
	pages: number;
}
