import { api } from './client';
import type { DashboardStats } from '$lib/types';

/** Bearer token is attached by the interceptor in `client.ts`. */
export async function getDashboard(): Promise<DashboardStats> {
	const { data } = await api.get<DashboardStats>('/dashboard');
	return data;
}
