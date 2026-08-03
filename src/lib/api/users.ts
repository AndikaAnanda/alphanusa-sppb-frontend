import { api } from './client';
import type { AppUser, Role } from '$lib/types';

export async function listUsers(): Promise<AppUser[]> {
	const { data } = await api.get<{ data: AppUser[] }>('/users');
	return data.data ?? [];
}

export interface UserPayload {
	name: string;
	email: string;
	department: string;
	whatsapp: string;
	role: Role;
	password: string;
}

/** These endpoints reply with just `{message}`, so that is what we return. */
export async function createUser(payload: UserPayload): Promise<string> {
	const { data } = await api.post<{ message: string }>('/users', payload);
	return data.message;
}

/** An empty password leaves the current one untouched (the API's own rule). */
export async function updateUser(id: number, payload: UserPayload): Promise<string> {
	const { data } = await api.put<{ message: string }>(`/users/${id}`, payload);
	return data.message;
}

export async function deleteUser(id: number): Promise<string> {
	const { data } = await api.delete<{ message: string }>(`/users/${id}`);
	return data.message;
}
