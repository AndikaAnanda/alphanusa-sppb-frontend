import { getDashboard } from '$lib/api/dashboard';
import { getErrorMessage } from '$lib/api/client';
import type { DashboardStats } from '$lib/types';

/**
 * The dashboard figures, every one of them computed by the API.
 *
 * Nothing is persisted: these are derived numbers that go stale as soon as
 * anyone touches a request, so each visit asks the server again.
 */
class Dashboard {
	stats = $state<DashboardStats | null>(null);
	error = $state<string | null>(null);
	loading = $state(false);

	async load() {
		this.loading = true;
		this.error = null;
		try {
			// Assigning only on success keeps the previous figures on screen while
			// a refetch is in flight, so the numbers never blink back to empty.
			this.stats = await getDashboard();
		} catch (err) {
			this.error = getErrorMessage(err, 'Gagal memuat data dashboard.');
		} finally {
			this.loading = false;
		}
	}
}

export const dashboard = new Dashboard();
