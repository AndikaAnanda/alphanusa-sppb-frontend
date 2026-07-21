import { loadJSON, ROLE_KEY, saveJSON } from '$lib/storage';
import type { Role } from '$lib/types';

/** Who is using the app. Approval actions are only offered to logistik. */
class Session {
	role = $state<Role>('logistik');
	loaded = $state(false);

	init() {
		if (this.loaded) return;
		const stored = loadJSON<Role>(ROLE_KEY);
		if (stored === 'pemohon' || stored === 'logistik') this.role = stored;
		this.loaded = true;
	}

	persist() {
		if (!this.loaded) return;
		saveJSON(ROLE_KEY, this.role);
	}

	setRole(role: Role) {
		this.role = role;
	}

	get isLogistik(): boolean {
		return this.role === 'logistik';
	}

	/** Name recorded on audit-trail entries this user creates. */
	actorFor(pemohon: string): string {
		return this.isLogistik ? 'Logistik' : pemohon;
	}
}

export const session = new Session();
