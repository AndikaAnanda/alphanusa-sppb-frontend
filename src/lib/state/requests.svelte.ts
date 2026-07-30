import { getErrorMessage } from '$lib/api/client';
import {
	approveRequest,
	deleteRequest,
	getRequest,
	listRequests,
	processRequest,
	receiveRequest,
	rejectRequest,
	submitRequest,
	type ListParams
} from '$lib/api/requests';
import type { PurchaseRequest, RequestFilters, RequestListMeta, StatusKey } from '$lib/types';

const emptyFilters = (): RequestFilters => ({
	q: '',
	status: 'all',
	anggaran: 'all'
});

/** Each status change has its own endpoint; pick it by the status being moved to. */
const ACTION_BY_TARGET: Partial<
	Record<StatusKey, (id: string, catatan?: string) => Promise<{ status: StatusKey }>>
> = {
	diajukan: submitRequest,
	disetujui: approveRequest,
	ditolak: rejectRequest,
	diproses: processRequest,
	diterima: receiveRequest
};

/**
 * Purchase requests, all of them served by the API.
 *
 * Nothing is cached in localStorage: the list is paginated and filtered
 * server-side, so a stale local copy could never answer the query the user is
 * actually looking at.
 */
class RequestStore {
	/** The current page of `/daftar`. */
	list = $state<PurchaseRequest[]>([]);
	meta = $state<RequestListMeta | null>(null);
	filters = $state<RequestFilters>(emptyFilters());
	page = $state(1);
	readonly limit = 10;
	loading = $state(false);
	error = $state<string | null>(null);

	/** The dashboard queue and the nav badge, from one `status=diajukan` query. */
	queue = $state<PurchaseRequest[]>([]);
	pendingCount = $state(0);

	openId = $state<string | null>(null);
	detail = $state<PurchaseRequest | null>(null);
	detailLoading = $state(false);
	detailError = $state<string | null>(null);

	/** What the detail sheet renders. */
	get open(): PurchaseRequest | null {
		return this.detail;
	}

	/** Bumped on every fetchList so a slow older response can't overwrite a newer one. */
	#listReq = 0;

	#listParams(): ListParams {
		const { q, status, anggaran } = this.filters;
		return {
			page: this.page,
			limit: this.limit,
			search: q || undefined,
			status: status === 'all' ? undefined : status,
			jenis_anggaran: anggaran === 'all' ? undefined : anggaran
		};
	}

	async fetchList() {
		const reqId = ++this.#listReq;
		this.loading = true;
		this.error = null;
		try {
			let { data, meta } = await listRequests(this.#listParams());
			if (reqId !== this.#listReq) return; // a newer fetch started; drop this one
			// A delete can drop the total below the page we're on; clamp to the last
			// real page and refetch instead of stranding the user on an empty page.
			if (meta.pages >= 1 && this.page > meta.pages) {
				this.page = meta.pages;
				({ data, meta } = await listRequests(this.#listParams()));
				if (reqId !== this.#listReq) return;
			}
			this.list = data;
			this.meta = meta;
		} catch (err) {
			if (reqId !== this.#listReq) return; // stale error; the newer fetch owns the state
			this.error = getErrorMessage(err, 'Gagal memuat daftar pengajuan.');
		} finally {
			// Only the latest fetch clears the flag, so it stays true until fresh data lands.
			if (reqId === this.#listReq) this.loading = false;
		}
	}

	/** Any filter change starts over at page one — page 3 of the old query is meaningless. */
	applyFilters(partial: Partial<RequestFilters>) {
		this.filters = { ...this.filters, ...partial };
		this.page = 1;
		void this.fetchList();
	}

	get hasActiveFilters(): boolean {
		const { q, status, anggaran } = this.filters;
		return Boolean(q) || status !== 'all' || anggaran !== 'all';
	}

	resetFilters() {
		this.filters = emptyFilters();
		this.page = 1;
		void this.fetchList();
	}

	setPage(p: number) {
		this.page = p;
		void this.fetchList();
	}

	async fetchQueue() {
		try {
			const { data, meta } = await listRequests({ page: 1, limit: 4, status: 'diajukan' });
			this.queue = data;
			this.pendingCount = meta.total;
		} catch {
			// The queue is a secondary read on every page; a failure here should not
			// put an error banner in front of whatever the user came to do.
			this.queue = [];
			this.pendingCount = 0;
		}
	}

	async openDetail(id: string) {
		this.openId = id;
		this.detail = null;
		this.detailError = null;
		this.detailLoading = true;
		try {
			this.detail = await getRequest(id);
		} catch (err) {
			this.detailError = getErrorMessage(err, 'Gagal memuat rincian pengajuan.');
		} finally {
			this.detailLoading = false;
		}
	}

	closeDetail() {
		this.openId = null;
		this.detail = null;
		this.detailError = null;
	}

	/**
	 * `oleh` comes from the bearer token server-side; the parameter stays so the
	 * detail sheet's call site reads the same as before.
	 */
	async transition(id: string, to: StatusKey, _oleh: string, catatan = '') {
		const action = ACTION_BY_TARGET[to];
		if (!action) throw new Error(`Tidak ada aksi workflow untuk status "${to}".`);
		await action(id, catatan);
		// The sheet can be opened from either page, so refresh both rather than
		// track which one is behind it. openDetail also pulls the fresh history,
		// which the action responses (just `{status}`) do not carry.
		await Promise.all([this.fetchList(), this.fetchQueue(), this.openDetail(id)]);
	}

	async remove(id: string) {
		await deleteRequest(id);
		this.closeDetail();
		await Promise.all([this.fetchList(), this.fetchQueue()]);
	}
}

export const requests = new RequestStore();
