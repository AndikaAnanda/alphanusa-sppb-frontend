import { api } from './client';
import type {
	AnggaranKey,
	PeruntukanKey,
	PrioritasKey,
	PurchaseRequest,
	RequestListMeta,
	StatusKey
} from '$lib/types';

export interface ListParams {
	page: number;
	limit: number;
	search?: string;
	status?: StatusKey;
	jenis_anggaran?: AnggaranKey;
	/**
	 * Filter on `created_at`, both `yyyy-mm-dd`. `end_date` is parsed as midnight,
	 * so it excludes the day it names — pass the day *after* the last one wanted.
	 */
	start_date?: string;
	end_date?: string;
}

/**
 * A row as the API sends it. Only id/kode/judul/status are guaranteed by the
 * documented contract, so everything else is optional — a leaner row than
 * expected then reads as an empty field rather than throwing.
 */
interface ApiRequestRow {
	id: number;
	kode: string;
	judul: string;
	status: StatusKey;
	pemohon_id?: number;
	departemen?: string;
	jenis_anggaran?: AnggaranKey;
	peruntukan?: PeruntukanKey;
	nama_proyek?: string;
	prioritas?: PrioritasKey;
	tanggal_dibutuhkan?: string;
	justifikasi?: string;
	created_at?: string;
	pic_ids?: number[];
	// Preloaded relations come back under their Go field names (PascalCase),
	// while the scalar columns above stay snake_case. The lowercase variants are
	// kept as a fallback in case the backend later adds json tags.
	Pemohon?: { name?: string };
	Items?: ApiItemRow[];
	Attachments?: ApiAttachmentRow[];
	Histories?: ApiHistoryRow[];
	pemohon?: string;
	items?: ApiItemRow[];
	attachments?: ApiAttachmentRow[];
	histories?: ApiHistoryRow[];
}

interface ApiItemRow {
	id: number;
	nama: string;
	spesifikasi?: string;
	qty: number | string;
	satuan: string;
	harga_satuan: number | string;
	dibayar?: boolean;
}

interface ApiAttachmentRow {
	id: number;
	original_name: string;
	file_size: number;
	mime_type: string;
}

interface ApiHistoryRow {
	id: number;
	status: StatusKey;
	oleh: string;
	catatan: string;
	created_at: string;
}

const pemohonNameOf = (r: ApiRequestRow): string => r.Pemohon?.name ?? r.pemohon ?? '';

/** Maps a wire row onto the domain shape the components already render. */
function toPurchaseRequest(row: ApiRequestRow): PurchaseRequest {
	const items = row.Items ?? row.items ?? [];
	const attachments = row.Attachments ?? row.attachments ?? [];
	const histories = row.Histories ?? row.histories ?? [];
	return {
		id: String(row.id),
		kode: row.kode,
		judul: row.judul,
		pemohon: pemohonNameOf(row),
		pemohonId: row.pemohon_id ?? 0,
		departemen: row.departemen ?? '',
		// `||`, not `??`: the API sends an empty string, not null, for a missing
		// enum, and an unknown key would make the chip components throw.
		jenisAnggaran: row.jenis_anggaran || 'opex',
		peruntukan: row.peruntukan || 'internal',
		namaProyek: row.nama_proyek,
		prioritas: row.prioritas || 'normal',
		tanggalDibutuhkan: row.tanggal_dibutuhkan ?? '',
		justifikasi: row.justifikasi ?? '',
		picIds: row.pic_ids ?? [],
		dibuatPada: row.created_at ?? '',
		status: row.status,
		items: items.map((i) => ({
			id: String(i.id),
			nama: i.nama,
			spesifikasi: i.spesifikasi ?? '',
			qty: i.qty,
			satuan: i.satuan,
			hargaSatuan: i.harga_satuan,
			dibayar: i.dibayar ?? false
		})),
		lampiran: attachments.map((a) => ({
			id: String(a.id),
			nama: a.original_name,
			ukuran: a.file_size,
			tipe: a.mime_type
		})),
		riwayat: histories.map((h) => ({
			status: h.status,
			oleh: h.oleh,
			catatan: h.catatan,
			waktu: h.created_at
		}))
	};
}

export async function listRequests(
	params: ListParams
): Promise<{ data: PurchaseRequest[]; meta: RequestListMeta }> {
	const { data } = await api.get<{ data: ApiRequestRow[]; meta: RequestListMeta }>('/requests', {
		params
	});
	return { data: (data.data ?? []).map(toPurchaseRequest), meta: data.meta };
}

export async function getRequest(id: string): Promise<PurchaseRequest> {
	const { data } = await api.get<{ data: { request: ApiRequestRow } }>(`/requests/${id}`);
	return toPurchaseRequest(data.data.request);
}

export async function deleteRequest(id: string): Promise<void> {
	await api.delete(`/requests/${id}`);
}

export interface HistoryEntry {
	status: StatusKey;
	oleh: string;
	catatan: string;
}

/**
 * Dispatch for the six workflow actions — each is `POST /requests/{id}/{action}`
 * with a `{catatan}` body, so one function covers them all. This replaces the
 * old `PUT /requests/{id}` status update, which overwrote every other column.
 *
 * `oleh` is taken from the bearer token server-side, so it is not sent. The
 * process/receive endpoints do not document a body, but the ignored `catatan`
 * costs nothing and keeps the call shape uniform.
 */
async function postAction(
	id: string,
	action: 'submit' | 'approve' | 'reject' | 'process' | 'receive' | 'cancel',
	catatan: string
): Promise<{ status: StatusKey }> {
	const { data } = await api.post<{ data: { status: StatusKey } }>(`/requests/${id}/${action}`, {
		catatan
	});
	return data.data;
}

export type BatchAction = 'approve' | 'reject' | 'process' | 'receive';

/**
 * The same four workflow actions applied to many requests in one call —
 * `POST /request-batch/{action}` with the ids in the body. Note the group is
 * singular (`request-batch`), unlike every other route here, and there is no
 * batch `submit`.
 *
 * `ids` must be sent as strings. Numbers fail the server's `[]string` unmarshal,
 * and its handler currently reacts by acting on an unrelated request instead of
 * rejecting the call — so the `map(String)` is load-bearing, not cosmetic.
 */
export async function batchAction(action: BatchAction, ids: string[], catatan = ''): Promise<void> {
	await api.post(`/request-batch/${action}`, { catatan, ids: ids.map(String) });
}

export const submitRequest = (id: string, catatan = '') => postAction(id, 'submit', catatan);
export const approveRequest = (id: string, catatan = '') => postAction(id, 'approve', catatan);
export const rejectRequest = (id: string, catatan = '') => postAction(id, 'reject', catatan);
export const processRequest = (id: string, catatan = '') => postAction(id, 'process', catatan);
export const receiveRequest = (id: string, catatan = '') => postAction(id, 'receive', catatan);
export const cancelRequest = (id: string, catatan = '') => postAction(id, 'cancel', catatan);

/**
 * Available for callers that want just the trail, but the detail sheet does not
 * use it: `GET /requests/{id}` already returns the history with timestamps,
 * which this endpoint's payload omits.
 */
export async function getHistory(id: string): Promise<HistoryEntry[]> {
	const { data } = await api.get<{ data: HistoryEntry[] }>(`/history/${id}`);
	return data.data ?? [];
}

export interface CreateItemPayload {
	nama: string;
	spesifikasi?: string;
	qty: number;
	satuan: string;
	harga_satuan: number;
}

export interface CreatePayload {
	judul: string;
	departemen: string;
	jenis_anggaran: AnggaranKey;
	peruntukan: PeruntukanKey;
	nama_proyek?: string;
	prioritas: PrioritasKey;
	tanggal_dibutuhkan: string;
	justifikasi: string;
	items: CreateItemPayload[];
	/** User ids of the admins to notify. Empty when none is nominated. */
	pic_ids: number[];
}

/**
 * Creates the request. The payload carries no status, so the row lands on the
 * database default of `draft`; submitting for approval is a follow-up
 * `submitRequest`.
 */
export async function createRequest(
	payload: CreatePayload
): Promise<{ id: number; kode: string; status: StatusKey }> {
	const { data } = await api.post<{ data: { id: number; kode: string; status: StatusKey } }>(
		'/requests',
		payload
	);
	return data.data;
}

/**
 * Replaces the editable fields of a draft. Items are swapped for the ones sent;
 * status and attachments are left alone (verified against the API).
 */
export async function updateRequest(id: string, payload: CreatePayload): Promise<void> {
	await api.put(`/requests/${id}`, payload);
}

/**
 * The item routes accept `CreateItemPayload`'s shape (the server calls it
 * `RequestItemInput`). Admin-only, and the server additionally gates them on
 * the request's status.
 *
 * PATCH always gets the complete item, not just the changed fields: the
 * server binds into value types (no pointers), so a partial body could read
 * as "set everything else to zero". Sending the full row is correct under
 * either interpretation.
 */
export async function patchRequestItem(
	requestId: string,
	itemId: string,
	payload: CreateItemPayload
): Promise<void> {
	await api.patch(`/requests/${requestId}/items/${itemId}`, payload);
}

export async function addRequestItem(requestId: string, payload: CreateItemPayload): Promise<void> {
	await api.post(`/requests/${requestId}/items`, payload);
}

export async function deleteRequestItem(requestId: string, itemId: string): Promise<void> {
	await api.delete(`/requests/${requestId}/items/${itemId}`);
}

/**
 * Marks items paid/unpaid in one call — `{items: [{id, pay}]}`, both
 * directions at once. `id` goes through String() deliberately: the server
 * declares it a string, and its sibling batch route silently acted on the
 * wrong request when handed numbers (see `batchAction`).
 */
export async function setItemsPaid(
	requestId: string,
	changes: { id: string; pay: boolean }[]
): Promise<void> {
	await api.post(`/requests/${requestId}/pay`, {
		items: changes.map((c) => ({ id: String(c.id), pay: c.pay }))
	});
}

export interface UploadedAttachment {
	id: number;
	request_id: number;
	original_name: string;
	file_name: string;
	mime_type: string;
	file_size: number;
}

/**
 * Needs a `request_id`, so it can only run once `createRequest` has returned.
 *
 * Content-Type is left unset so axios can derive the multipart boundary. It
 * only does that while no JSON content type is in force — see the note on the
 * client instance.
 */
export async function uploadAttachment(
	requestId: number,
	file: Blob,
	filename: string
): Promise<UploadedAttachment> {
	const form = new FormData();
	form.append('file', file, filename);
	form.append('request_id', String(requestId));
	const { data } = await api.post<{ data: UploadedAttachment }>('/upload', form);
	return data.data;
}

/**
 * Pulls the stored bytes back down. The `/download` variant is the one that
 * sets Content-Disposition; the caller still needs the original name, since a
 * blob URL carries none of its own.
 */
export async function fetchAttachmentBlob(id: string): Promise<Blob> {
	const { data } = await api.get<Blob>(`/upload/${id}/download`, { responseType: 'blob' });
	return data;
}

/** Removes one uploaded file. Keyed by attachment id, not request id. */
export async function deleteAttachment(id: string): Promise<void> {
	await api.delete(`/upload/${id}`);
}
