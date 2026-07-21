import { AUTH_KEY, loadJSON, saveJSON } from '$lib/storage';
import type { AuthUser, Role } from '$lib/types';

const isRole = (v: unknown): v is Role => v === 'pemohon' || v === 'logistik';

/**
 * Who is signed in.
 *
 * Hydrating from localStorage happens in `init()` rather than the constructor
 * so the module stays safe to import during SSR, where there is no storage.
 */
class Auth {
	user = $state<AuthUser | null>(null);
	loaded = $state(false);

	init() {
		if (this.loaded) return;
		const stored = loadJSON<AuthUser>(AUTH_KEY);
		if (stored && isRole(stored.role) && stored.nama && stored.email) this.user = stored;
		this.loaded = true;
	}

	/** Call from an $effect once loaded — mirrors sign in/out back to storage. */
	persist() {
		if (!this.loaded) return;
		saveJSON(AUTH_KEY, this.user);
	}

	/**
	 * There is no backend yet, so any well-formed credentials are accepted and
	 * the role is whatever the sign-in form selected. When the real auth API
	 * lands, replace the body of this method with the request that returns the
	 * account — `user` and everything derived from it keep the same shape, so
	 * nothing outside this class has to change.
	 */
	login(input: AuthUser) {
		this.user = { ...input };
	}

	logout() {
		this.user = null;
	}

	get isAuthenticated(): boolean {
		return this.user !== null;
	}

	/** Approval actions are only offered to pic. */
	get isLogistik(): boolean {
		return this.user?.role === 'pic';
	}

	/** Name recorded on audit-trail entries this user creates. */
	actorFor(pemohon: string): string {
		return this.user?.nama ?? pemohon;
	}
}

export const auth = new Auth();
