import axios from 'axios';

/** Falls back to the local backend so a fresh clone runs without an `.env`. */
const baseURL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000/api';

// No default Content-Type on purpose. Axios already sets `application/json`
// for object bodies, and pinning it here would make axios serialise FormData
// uploads to JSON instead of multipart — silently dropping the file.
export const api = axios.create({ baseURL });

/**
 * The token lives here rather than being read from the auth store so this
 * module never imports `$lib/state` — the dependency runs one way, from the
 * store to the API. The store calls this whenever it signs someone in or out.
 */
let authToken: string | null = null;

export function setAuthToken(token: string | null) {
	authToken = token;
}

// Every endpoint except /auth/login and /auth/register needs the bearer token.
api.interceptors.request.use((config) => {
	if (authToken) config.headers.Authorization = `Bearer ${authToken}`;
	return config;
});

/** Surfaces the API's own message so users see what the server actually said. */
export function getErrorMessage(
	err: unknown,
	fallback = 'Terjadi kesalahan. Silakan coba lagi.'
): string {
	if (axios.isAxiosError(err)) {
		const data = err.response?.data as { message?: string; error?: string } | undefined;
		if (data?.message) return data.message;
		if (data?.error) return data.error;
		if (!err.response) return 'Tidak dapat terhubung ke server.';
	}
	return fallback;
}
