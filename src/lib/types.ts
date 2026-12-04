import type { Icon as IconType } from '@lucide/svelte';

export type LucideIcon = typeof IconType;

export type StatusKey =
	'draft' | 'diajukan' | 'disetujui' | 'diproses' | 'diterima' | 'ditolak' | 'dicancel';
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
	/** These two only come back from `GET /auth/me`; the login response omits them. */
	department?: string;
	whatsapp?: string;
}

/** Body of `POST /auth/register`. */
export interface RegisterPayload {
	name: string;
	email: string;
	password: string;
	department: string;
	whatsapp: string;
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

/** A user record as `GET /users` returns it. */
export interface AppUser {
	id: number;
	name: string;
	email: string;
	department: string;
	whatsapp: string;
	role: Role;
}

export interface ItemBarang {
	id: string;
	nama: string;
	spesifikasi: string;
	/** Kept as string while the row is being edited, coerced to number on submit. */
	qty: number | string;
	satuan: string;
	hargaSatuan: number | string;
	/** Marked per item by the admin once the purchase is actually paid for. */
	dibayar: boolean;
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
	/** Set on a payment-progress save: the admin ticking items paid while `diproses`. */
	progres?: { barang: string; catatan: string };
	/** Files sent with this entry. Only progress saves carry any. */
	lampiran: LampiranMeta[];
}

export interface PurchaseRequest {
	id: string;
	kode: string;
	judul: string;
	pemohon: string;
	/** Owner of the request — decides who may edit or discard its draft. */
	pemohonId: number;
	departemen: string;
	jenisAnggaran: AnggaranKey;
	peruntukan: PeruntukanKey;
	/** Required when peruntukan is 'penjualan'. */
	namaProyek?: string;
	prioritas: PrioritasKey;
	tanggalDibutuhkan: string;
	justifikasi: string;
	/** User ids of the admins the request was routed to, from `pic_ids`. */
	picIds: number[];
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
	/** Both yyyy-mm-dd and inclusive, filtering on the date the request was made. */
	startDate: string;
	endDate: string;
}

/** Pagination block returned alongside every request list. */
export interface RequestListMeta {
	page: number;
	limit: number;
	total: number;
	pages: number;
}
