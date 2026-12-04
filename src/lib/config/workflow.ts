import type { Icon as IconType } from '@lucide/svelte';
import Ban from '@lucide/svelte/icons/ban';
import Building2 from '@lucide/svelte/icons/building-2';
import Check from '@lucide/svelte/icons/check';
import ClipboardList from '@lucide/svelte/icons/clipboard-list';
import Clock from '@lucide/svelte/icons/clock';
import PackageCheck from '@lucide/svelte/icons/package-check';
import ShoppingCart from '@lucide/svelte/icons/shopping-cart';
import AlertTriangle from '@lucide/svelte/icons/triangle-alert';
import Truck from '@lucide/svelte/icons/truck';
import X from '@lucide/svelte/icons/x';
import type { AnggaranKey, PeruntukanKey, PrioritasKey, StatusKey } from '$lib/types';

interface StatusMeta {
	label: string;
	icon: typeof IconType;
	/** Tailwind classes bound to the --status-* tokens in app.css. */
	chip: string;
	dot: string;
}

export const STATUS: Record<StatusKey, StatusMeta> = {
	draft: {
		label: 'Draft',
		icon: ClipboardList,
		chip: 'bg-status-draft-surface text-status-draft',
		dot: 'bg-status-draft'
	},
	diajukan: {
		label: 'Menunggu Persetujuan',
		icon: Clock,
		chip: 'bg-status-diajukan-surface text-status-diajukan',
		dot: 'bg-status-diajukan'
	},
	disetujui: {
		label: 'Disetujui',
		icon: Check,
		chip: 'bg-status-disetujui-surface text-status-disetujui',
		dot: 'bg-status-disetujui'
	},
	diproses: {
		label: 'Sedang Diproses',
		icon: Truck,
		chip: 'bg-status-diproses-surface text-status-diproses',
		dot: 'bg-status-diproses'
	},
	diterima: {
		label: 'Diterima',
		icon: PackageCheck,
		chip: 'bg-status-diterima-surface text-status-diterima',
		dot: 'bg-status-diterima'
	},
	ditolak: {
		label: 'Ditolak',
		icon: X,
		chip: 'bg-status-ditolak-surface text-status-ditolak',
		dot: 'bg-status-ditolak'
	},
	dicancel: {
		label: 'Dibatalkan',
		icon: Ban,
		chip: 'bg-status-dicancel-surface text-status-dicancel',
		dot: 'bg-status-dicancel'
	}
};

export const ANGGARAN: Record<
	AnggaranKey,
	{ label: string; desc: string; chip: string; dot: string; spine: string; bar: string }
> = {
	capex: {
		label: 'CapEx',
		desc: 'Belanja Modal',
		chip: 'bg-capex-surface text-capex',
		dot: 'bg-capex',
		spine: 'bg-capex',
		bar: 'bg-capex'
	},
	opex: {
		label: 'OpEx',
		desc: 'Belanja Operasional',
		chip: 'bg-opex-surface text-opex',
		dot: 'bg-opex',
		spine: 'bg-opex',
		bar: 'bg-opex'
	}
};

export const PERUNTUKAN: Record<
	PeruntukanKey,
	{ label: string; short: string; desc: string; icon: typeof IconType }
> = {
	internal: {
		label: 'Kebutuhan Internal Kantor',
		short: 'Internal Kantor',
		desc: 'Operasional & aset kantor',
		icon: Building2
	},
	penjualan: {
		label: 'Kebutuhan Penjualan',
		short: 'Penjualan',
		desc: 'Mendukung aktivitas penjualan',
		icon: ShoppingCart
	}
};

export const PRIORITAS: Record<
	PrioritasKey,
	{ label: string; chip: string; icon?: typeof IconType }
> = {
	normal: { label: 'Normal', chip: 'bg-muted text-muted-foreground' },
	segera: { label: 'Segera', chip: 'bg-status-diajukan-surface text-status-diajukan' },
	mendesak: {
		label: 'Mendesak',
		chip: 'bg-status-ditolak-surface text-status-ditolak',
		icon: AlertTriangle
	}
};

export interface Transition {
	to: StatusKey;
	label: string;
	variant: 'default' | 'destructive' | 'outline' | 'secondary';
	icon: typeof IconType;
	/** Extra classes for the states shadcn's variants don't cover. */
	class?: string;
	/** False keeps it out of the bulk action bar. Absent means offered there too. */
	bulk?: boolean;
	/** Ask for confirmation and a non-empty note before running it. */
	correction?: boolean;
}

const REJECT: Transition = {
	to: 'ditolak',
	label: 'Tolak',
	variant: 'outline',
	icon: X,
	class: 'border-destructive/30 text-destructive hover:bg-destructive/10'
};

/**
 * Rejecting after approval undoes a decision already made — the fix for a
 * mis-click on "Setujui" or "Tandai Diterima", so it is offered all the way to
 * `diterima`. It goes one request at a time with a stated reason, so it stays
 * out of the bulk bar and demands a note. `dicancel` stays final.
 *
 * The server accepts `reject` from any status (verified 2026-11-23) and does
 * not require a note, so both limits live here until the backend adds them.
 */
const REJECT_AFTER_APPROVAL: Transition = { ...REJECT, bulk: false, correction: true };

/** Transitions logistik may perform, keyed by the request's current status. */
export const FLOW: Partial<Record<StatusKey, Transition[]>> = {
	diajukan: [{ to: 'disetujui', label: 'Setujui', variant: 'default', icon: Check }, REJECT],
	disetujui: [
		{ to: 'diproses', label: 'Mulai Proses', variant: 'default', icon: Truck },
		REJECT_AFTER_APPROVAL
	],
	diproses: [
		{
			to: 'diterima',
			label: 'Tandai Diterima',
			variant: 'default',
			icon: PackageCheck,
			class: 'bg-status-diterima text-white hover:bg-status-diterima/90'
		},
		// Same destructive-outline treatment as "Tolak", the other action that
		// ends a request against the requester's wish.
		{
			to: 'dicancel',
			label: 'Batalkan',
			variant: 'outline',
			icon: Ban,
			class: 'border-destructive/30 text-destructive hover:bg-destructive/10'
		},
		REJECT_AFTER_APPROVAL
	],
	diterima: [REJECT_AFTER_APPROVAL]
};

/** Statuses that still consume budget — everything not yet closed out. */
export const ACTIVE_STATUSES: StatusKey[] = ['diajukan', 'disetujui', 'diproses'];
