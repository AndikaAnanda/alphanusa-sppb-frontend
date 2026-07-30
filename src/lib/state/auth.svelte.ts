import * as authApi from '$lib/api/auth';
import { setAuthToken } from '$lib/api/client';
import { AUTH_KEY, TOKEN_KEY, loadJSON, saveJSON } from '$lib/storage';
import type { AuthUser, RegisterPayload, Role } from '$lib/types';

const isRole = (v: unknown): v is Role => v === 'admin' || v === 'pemohon';

/** Storage can hold anything, including a shape from an older release. */
function isUser(v: unknown): v is AuthUser {
	if (!v || typeof v !== 'object') return false;
	const u = v as Partial<AuthUser>;
	return typeof u.name === 'string' && typeof u.email === 'string' && isRole(u.role);
}

/**
 * Who is signed in, and the JWT every other request is sent with.
 *
 * Hydrating from localStorage happens in `init()` rather than the constructor
 * so the module stays safe to import during SSR, where there is no storage.
 */
class Auth {
	user = $state<AuthUser | null>(null);
	token = $state<string | null>(null);
	loaded = $state(false);

	init() {
		if (this.loaded) return;
		const storedToken = loadJSON<string>(TOKEN_KEY);
		const storedUser = loadJSON<AuthUser>(AUTH_KEY);
		// Both or neither — a token without a profile leaves the UI with nothing
		// to render, and a profile without a token cannot call the API.
		if (typeof storedToken === 'string' && storedToken && isUser(storedUser)) {
			this.token = storedToken;
			this.user = storedUser;
			setAuthToken(storedToken);
		}
		this.loaded = true;
	}

	/** Call from an $effect once loaded — mirrors sign in/out back to storage. */
	persist() {
		if (!this.loaded) return;
		saveJSON(AUTH_KEY, this.user);
		saveJSON(TOKEN_KEY, this.token);
	}

	/** Throws on bad credentials so the form can show what the API said. */
	async login(email: string, password: string): Promise<AuthUser> {
		const { token, user } = await authApi.login(email, password);
		this.token = token;
		setAuthToken(token);
		this.user = user;
		return user;
	}

	/** The API issues no token here, so the caller sends them on to sign in. */
	async register(payload: RegisterPayload): Promise<string> {
		return authApi.register(payload);
	}

	/**
	 * Re-reads the profile behind a stored token. Doubles as the check that the
	 * token is still valid on a page load — a rejection means the session is
	 * gone and the caller should sign out.
	 */
	async refresh(): Promise<void> {
		if (!this.token) return;
		this.user = await authApi.me();
	}

	logout() {
		this.user = null;
		this.token = null;
		setAuthToken(null);
	}

	get isAuthenticated(): boolean {
		return this.user !== null && this.token !== null;
	}

	/** Approval actions are only offered to admins. */
	get isAdmin(): boolean {
		return this.user?.role === 'admin';
	}

	/** Name recorded on audit-trail entries this user creates. */
	actorFor(pemohon: string): string {
		return this.user?.name ?? pemohon;
	}
}

export const auth = new Auth();
