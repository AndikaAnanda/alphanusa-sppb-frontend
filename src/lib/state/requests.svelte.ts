import { getErrorMessage } from '$lib/api/client';
import {
	approveRequest,
	batchAction,
	cancelRequest,
	deleteRequest,
	getRequest,
	listRequests,
	processRequest,
	receiveRequest,
	rejectRequest,
	submitRequest,
	type BatchAction,
	type ListParams
} from '$lib/api/requests';
import { exportRequestsToSpreadsheet } from '$lib/spreadsheet';
import type { PurchaseRequest, RequestFilters, RequestListMeta, StatusKey } from '$lib/types';

const emptyFilters = (): RequestFilters => ({
	q: '',
	status: 'all',
	anggaran: 'all',
	startDate: '',
	endDate: ''
});

/** Bigger than the on-screen page: nothing is rendered, and the whole range has
 *  to be in hand before the file can be written. */
const EXPORT_PAGE_SIZE = 100;
/** Backstop against sweeping the entire table if a range ever matches far more
 *  than a month's worth of requests. */
const EXPORT_MAX_PAGES = 50;

/**
 * The day after `isoDay`, as yyyy-mm-dd. Done in UTC on purpose: going through
 * local time and back out via `toISOString` would shift the date a day earlier
 * for any positive-offset zone, WIB included.
 */
function dayAfter(isoDay: string): string {
	const d = new Date(`${isoDay}T00:00:00Z`);
	d.setUTCDate(d.getUTCDate() + 1);
	return d.toISOString().slice(0, 10);
}

/** Each status change has its own endpoint; pick it by the status being moved to. */
const ACTION_BY_TARGET: Partial<
	Record<StatusKey, (id: string, catatan?: string) => Promise<{ status: StatusKey }>>
> = {
	diajukan: submitRequest,
	disetujui: approveRequest,
	ditolak: rejectRequest,
	diproses: processRequest,
	diterima: receiveRequest,
	dicancel: cancelRequest
};

/**
 * The batch endpoints cover four of the six actions — neither `submit` nor
 * `cancel` has a batch route, which is why `diajukan` and `dicancel` are
 * absent here while they exist above.
 */
const BATCH_BY_TARGET: Partial<Record<StatusKey, BatchAction>> = {
	disetujui: 'approve',
	ditolak: 'reject',
	diproses: 'process',
	diterima: 'receive'
};

/** Statuses an admin can move a whole selection to. */
export const BULK_TARGETS = Object.keys(BATCH_BY_TARGET) as StatusKey[];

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

	/** Ids ticked on the current page of `/daftar`, for the bulk action bar. */
	selected = $state<string[]>([]);
	bulkRunning = $state(false);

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
		const { q, status, anggaran, startDate, endDate } = this.filters;
		return {
			page: this.page,
			limit: this.limit,
			search: q || undefined,
			status: status === 'all' ? undefined : status,
			jenis_anggaran: anggaran === 'all' ? undefined : anggaran,
			start_date: startDate || undefined,
			// The filter reads as inclusive, but the API cuts at midnight of the day
			// named — so the day after is what covers the whole of `endDate`.
			end_date: endDate ? dayAfter(endDate) : undefined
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

	isSelected(id: string): boolean {
		return this.selected.includes(id);
	}

	toggleSelect(id: string) {
		this.selected = this.isSelected(id)
			? this.selected.filter((x) => x !== id)
			: [...this.selected, id];
	}

	/** Ticks every id given, or clears them all if they are already ticked. */
	toggleAll(ids: string[]) {
		const allOn = ids.length > 0 && ids.every((id) => this.isSelected(id));
		this.selected = allOn ? [] : ids;
	}

	clearSelection() {
		this.selected = [];
	}

	/**
	 * Any filter change starts over at page one — page 3 of the old query is
	 * meaningless. The selection goes too: it would otherwise keep pointing at
	 * rows that are no longer on screen to untick.
	 */
	applyFilters(partial: Partial<RequestFilters>) {
		this.filters = { ...this.filters, ...partial };
		this.page = 1;
		this.clearSelection();
		void this.fetchList();
	}

	get hasActiveFilters(): boolean {
		const { q, status, anggaran, startDate, endDate } = this.filters;
		return (
			Boolean(q) || status !== 'all' || anggaran !== 'all' || Boolean(startDate) || Boolean(endDate)
		);
	}

	resetFilters() {
		this.filters = emptyFilters();
		this.page = 1;
		this.clearSelection();
		void this.fetchList();
	}

	setPage(p: number) {
		this.page = p;
		this.clearSelection();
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

	/**
	 * Pulls every request created within [from, to] and writes it to a spreadsheet.
	 * Returns how many were exported so the caller can say so.
	 *
	 * The window is applied server-side. `end_date` is exclusive at midnight, so
	 * the day *after* `to` is what gets sent — otherwise anything filed later on
	 * the final day would be missing from the report.
	 *
	 * The on-screen filters are deliberately ignored: an export is asked for by
	 * date range, and quietly narrowing it to whatever the list happens to be
	 * showing would hand over an incomplete report that still looks complete.
	 */
	async exportRange(from: string, to: string): Promise<number> {
		const window = {
			limit: EXPORT_PAGE_SIZE,
			start_date: from,
			end_date: dayAfter(to)
		};

		const rows: PurchaseRequest[] = [];
		let page = 1;
		let pages = 1;
		do {
			const { data, meta } = await listRequests({ ...window, page });
			rows.push(...data);
			pages = meta?.pages ?? 1;
			page += 1;
		} while (page <= pages && page <= EXPORT_MAX_PAGES);

		// The list rows already carry their items, so there is nothing further to
		// fetch before writing the file.
		await exportRequestsToSpreadsheet(rows, from, to);
		return rows.length;
	}

	/**
	 * Moves every selected request to `to` in one call, and returns how many were
	 * sent so the caller can report it.
	 *
	 * Unlike the single `transition` below, this does not touch `openDetail` —
	 * there is no one sheet a bulk run belongs to, and calling it would pop one
	 * open over the list.
	 */
	async bulkTransition(to: StatusKey, catatan = ''): Promise<number> {
		const action = BATCH_BY_TARGET[to];
		if (!action) throw new Error(`Tidak ada aksi massal untuk status "${to}".`);
		const ids = [...this.selected];
		if (ids.length === 0) return 0;

		this.bulkRunning = true;
		try {
			await batchAction(action, ids, catatan);
			this.clearSelection();
			await Promise.all([this.fetchList(), this.fetchQueue()]);
			return ids.length;
		} finally {
			this.bulkRunning = false;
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
