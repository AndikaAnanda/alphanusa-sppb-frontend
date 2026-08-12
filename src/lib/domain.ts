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

export const blankItem = (): ItemBarang => ({
	id: uid(),
	nama: '',
	spesifikasi: '',
	qty: 1,
	satuan: 'unit',
	hargaSatuan: '',
	dibayar: false
});
