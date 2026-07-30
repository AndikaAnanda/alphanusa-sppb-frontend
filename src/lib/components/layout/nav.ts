import ClipboardList from '@lucide/svelte/icons/clipboard-list';
import PlusCircle from '@lucide/svelte/icons/circle-plus';
import LayoutDashboard from '@lucide/svelte/icons/layout-dashboard';
import Users from '@lucide/svelte/icons/users';
import type { LucideIcon } from '$lib/types';

export interface NavTab {
	href: string;
	label: string;
	icon: LucideIcon;
}

/** Shared by the desktop tab bar and the mobile drawer so they never drift. */
export function navTabs(isAdmin: boolean): NavTab[] {
	return [
		{ href: '/', label: 'Dashboard', icon: LayoutDashboard },
		{ href: '/buat', label: 'Buat Pengajuan', icon: PlusCircle },
		{ href: '/daftar', label: 'Daftar Pengajuan', icon: ClipboardList },
		...(isAdmin ? [{ href: '/pengguna', label: 'Pengguna', icon: Users }] : [])
	];
}

/** Dashboard is only current on an exact match; the rest match their subtree. */
export const isCurrentPath = (pathname: string, href: string): boolean =>
	href === '/' ? pathname === '/' : pathname.startsWith(href);
