import { api } from './client';
import type { AuthUser, RegisterPayload } from '$lib/types';

export interface LoginResponse {
	message: string;
	token: string;
	user: AuthUser;
}

/**
 * The API also sends ORM bookkeeping — timestamps, a `Requests` relation — that
 * nothing here reads. Narrowing it keeps the copy we persist to the fields we
 * actually use.
 */
const toUser = ({ id, name, email, role, department, whatsapp }: AuthUser): AuthUser => ({
	id,
	name,
	email,
	role,
	department,
	whatsapp
});

export async function login(email: string, password: string): Promise<LoginResponse> {
	const { data } = await api.post<LoginResponse>('/auth/login', { email, password });
	return { ...data, user: toUser(data.user) };
}

/** Returns the API's confirmation message — registration does not sign anyone in. */
export async function register(payload: RegisterPayload): Promise<string> {
	const { data } = await api.post<{ message: string }>('/auth/register', payload);
	return data.message;
}

/** The profile behind the current token — also the check that the token is live. */
export async function me(): Promise<AuthUser> {
	const { data } = await api.get<AuthUser>('/auth/me');
	return toUser(data);
}
