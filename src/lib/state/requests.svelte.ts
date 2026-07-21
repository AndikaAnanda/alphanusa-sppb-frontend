import { ACTIVE_STATUSES } from '$lib/config/workflow';
import { seedRequests } from '$lib/data/seed';
import { totalOf } from '$lib/domain';
import { loadJSON, removeFile, saveJSON, STORE_KEY } from '$lib/storage';
import type { PurchaseRequest, RequestFilters, StatusKey } from '$lib/types';

const emptyFilters = (): RequestFilters => ({
	q: '',
	status: 'all',
	anggaran: 'all',
	peruntukan: 'all'
});

/**
 * The single source of truth for purchase requests.
 *
 * Hydrating from localStorage happens in `init()` rather than the constructor
 * so the module stays safe to import during SSR, where there is no storage.
 */
class RequestStore {
	items = $state<PurchaseRequest[]>([]);
	filters = $state<RequestFilters>(emptyFilters());
	/** Which request the detail sheet is showing, if any. */
	openId = $state<string | null>(null);
	loaded = $state(false);

	/** Pending debounced write, if one is scheduled. */
	#saveTimer: ReturnType<typeof setTimeout> | null = null;
	#pending: PurchaseRequest[] | null = null;

	init() {
		if (this.loaded) return;
		const stored = loadJSON<PurchaseRequest[]>(STORE_KEY);
		this.items = stored?.length ? stored : seedRequests();
		this.loaded = true;
	}

	/**
	 * Call from an $effect once loaded.
	 *
	 * Snapshotting reads through the whole `$state` proxy, which is what
	 * subscribes this effect to nested edits — a price we have to pay. The
	 * serialising and the *synchronous* localStorage write are what actually
	 * block the main thread, so those are debounced: a burst of edits (typing a
	 * price into the items table) collapses into one write instead of one per
	 * keystroke.
	 */
	persist() {
		if (!this.loaded) return;
		this.#pending = $state.snapshot(this.items) as PurchaseRequest[];
		if (this.#saveTimer !== null) return;
		this.#saveTimer = setTimeout(() => {
			this.#saveTimer = null;
			this.flush();
		}, 250);
	}

	/** Write any debounced changes out now — used before the tab goes away. */
	flush() {
		if (this.#saveTimer !== null) {
			clearTimeout(this.#saveTimer);
			this.#saveTimer = null;
		}
		if (this.#pending === null) return;
		saveJSON(STORE_KEY, this.#pending);
		this.#pending = null;
	}

	get open(): PurchaseRequest | null {
		return this.items.find((r) => r.id === this.openId) ?? null;
	}

	get pending(): PurchaseRequest[] {
		return this.items.filter((r) => r.status === 'diajukan');
	}

	get active(): PurchaseRequest[] {
		return this.items.filter((r) => ACTIVE_STATUSES.includes(r.status));
	}

	countByStatus(status: StatusKey): number {
		return this.items.filter((r) => r.status === status).length;
	}

	/** Requests matching the current filter bar, newest first. */
	get filtered(): PurchaseRequest[] {
		const { q, status, anggaran, peruntukan } = this.filters;
		const needle = q.trim().toLowerCase();

		return this.items.filter((r) => {
			if (status !== 'all' && r.status !== status) return false;
			if (anggaran !== 'all' && r.jenisAnggaran !== anggaran) return false;
			if (peruntukan !== 'all' && r.peruntukan !== peruntukan) return false;
			if (!needle) return true;

			const haystack = [r.judul, r.kode, r.pemohon, r.departemen, ...r.items.map((i) => i.nama)]
				.join(' ')
				.toLowerCase();
			return haystack.includes(needle);
		});
	}

	get hasActiveFilters(): boolean {
		const { q, status, anggaran, peruntukan } = this.filters;
		return Boolean(q) || status !== 'all' || anggaran !== 'all' || peruntukan !== 'all';
	}

	resetFilters() {
		this.filters = emptyFilters();
	}

	add(req: PurchaseRequest) {
		this.items = [req, ...this.items];
	}

	/** Move a request to `to`, appending the audit-trail entry the timeline reads. */
	transition(id: string, to: StatusKey, oleh: string, catatan = '') {
		this.items = this.items.map((r) =>
			r.id === id
				? {
						...r,
						status: to,
						riwayat: [...r.riwayat, { status: to, oleh, catatan, waktu: new Date().toISOString() }]
					}
				: r
		);
	}

	remove(id: string) {
		const target = this.items.find((r) => r.id === id);
		target?.lampiran.forEach((l) => removeFile(l.id));
		this.items = this.items.filter((r) => r.id !== id);
		if (this.openId === id) this.openId = null;
	}

	/** Throw away local data and start again from the dummy set. */
	reset() {
		this.items.forEach((r) => r.lampiran.forEach((l) => removeFile(l.id)));
		this.items = seedRequests();
		this.openId = null;
		this.resetFilters();
	}

	totalValue(list: PurchaseRequest[] = this.items): number {
		return list.reduce((sum, r) => sum + totalOf(r), 0);
	}
}

export const requests = new RequestStore();
