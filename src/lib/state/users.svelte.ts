import { getErrorMessage } from '$lib/api/client';
import { createUser, deleteUser, listUsers, updateUser, type UserPayload } from '$lib/api/users';
import type { AppUser } from '$lib/types';

/**
 * The user roster, loaded once per session.
 *
 * Feeds the admin picker on the create form and resolves the `picIds` on a
 * request into names for the detail sheet. Not persisted — it is small and
 * changes rarely, so a fresh fetch each session is simpler than caching.
 */
class Users {
	list = $state<AppUser[]>([]);
	loading = $state(false);
	error = $state<string | null>(null);
	#loaded = false;

	async load() {
		if (this.#loaded || this.loading) return;
		this.loading = true;
		this.error = null;
		try {
			this.list = await listUsers();
			this.#loaded = true;
		} catch (err) {
			this.error = getErrorMessage(err, 'Gagal memuat daftar user.');
		} finally {
			this.loading = false;
		}
	}

	/** Re-fetch after a mutation — the mutate endpoints only return `{message}`. */
	async reload() {
		this.#loaded = false;
		await this.load();
	}

	async create(payload: UserPayload): Promise<string> {
		const message = await createUser(payload);
		await this.reload();
		return message;
	}

	async update(id: number, payload: UserPayload): Promise<string> {
		const message = await updateUser(id, payload);
		await this.reload();
		return message;
	}

	async remove(id: number): Promise<string> {
		const message = await deleteUser(id);
		await this.reload();
		return message;
	}

	get admins(): AppUser[] {
		return this.list.filter((u) => u.role === 'admin');
	}

	/** A request only carries the ids; the sheet shows names. */
	nameOf(id: number): string {
		return this.list.find((u) => u.id === id)?.name ?? `User #${id}`;
	}
}

export const users = new Users();
