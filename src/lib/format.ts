const idr = new Intl.NumberFormat('id-ID');

export const rupiah = (n: number): string => 'Rp ' + idr.format(Math.round(n || 0));

/** Abbreviated rupiah for stat tiles, where the full number would not fit. */
export function rupiahShort(n: number): string {
	if (n >= 1e9)
		return 'Rp ' + (n / 1e9).toLocaleString('id-ID', { maximumFractionDigits: 1 }) + ' M';
	if (n >= 1e6)
		return 'Rp ' + (n / 1e6).toLocaleString('id-ID', { maximumFractionDigits: 1 }) + ' jt';
	if (n >= 1e3)
		return 'Rp ' + (n / 1e3).toLocaleString('id-ID', { maximumFractionDigits: 0 }) + ' rb';
	return 'Rp ' + Math.round(n || 0);
}

export const fmtDate = (s?: string): string =>
	s
		? new Date(s).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' })
		: '—';

export const fmtDateTime = (s: string): string =>
	new Date(s).toLocaleString('id-ID', {
		day: '2-digit',
		month: 'short',
		hour: '2-digit',
		minute: '2-digit'
	});

export function fmtSize(b: number): string {
	if (b < 1024) return b + ' B';
	if (b < 1048576) return (b / 1024).toFixed(0) + ' KB';
	return (b / 1048576).toFixed(1) + ' MB';
}

/** ISO date (yyyy-mm-dd) suitable for <input type="date">. */
export const toDateInput = (d: Date): string => d.toISOString().slice(0, 10);
