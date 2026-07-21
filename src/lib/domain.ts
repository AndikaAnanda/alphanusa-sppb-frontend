import { ACTIVE_STATUSES, FLOW } from '$lib/config/workflow';
import type { ItemBarang, PurchaseRequest, StatusKey } from '$lib/types';

export const uid = (): string =>
	typeof crypto !== 'undefined' && 'randomUUID' in crypto
		? crypto.randomUUID().slice(0, 8)
		: Math.random().toString(36).slice(2, 9);

export const subtotalOf = (i: ItemBarang): number =>
	(Number(i.qty) || 0) * (Number(i.hargaSatuan) || 0);

export const totalOf = (r: Pick<PurchaseRequest, 'items'>): number =>
	r.items.reduce((sum, i) => sum + subtotalOf(i), 0);

export const isActive = (r: PurchaseRequest): boolean => ACTIVE_STATUSES.includes(r.status);

export const transitionsFor = (status: StatusKey) => FLOW[status] ?? [];

/**
 * Next sequential code, continuing whatever year prefix the newest request uses
 * so the numbering does not reset when the app is opened in a later year.
 */
export function nextKode(requests: PurchaseRequest[]): string {
	const year = new Date().getFullYear();
	const nums = requests
		.map((r) => Number.parseInt(r.kode?.split('-')[2] ?? '', 10))
		.filter((n) => !Number.isNaN(n));
	const next = (nums.length ? Math.max(...nums) : 0) + 1;
	return `PR-${year}-${String(next).padStart(3, '0')}`;
}

export const blankItem = (): ItemBarang => ({
	id: uid(),
	nama: '',
	spesifikasi: '',
	qty: 1,
	satuan: 'unit',
	hargaSatuan: ''
});
