import { browser } from '$app/environment';

export const AUTH_KEY = 'sipbb:auth:v1';
export const TOKEN_KEY = 'sipbb:token:v1';

/** Attachment bytes live under their own key so the request list stays small. */
const fileKey = (id: string) => `sipbb:file:${id}`;

/** 4 MB per file — beyond this a data URL starts to strain the localStorage quota. */
export const MAX_FILE = 4 * 1048576;

function read(key: string): string | null {
	if (!browser) return null;
	try {
		return localStorage.getItem(key);
	} catch {
		return null;
	}
}

function write(key: string, value: string): boolean {
	if (!browser) return false;
	try {
		localStorage.setItem(key, value);
		return true;
	} catch {
		// Quota exceeded or storage disabled — the caller decides how loud to be.
		return false;
	}
}

export function loadJSON<T>(key: string): T | null {
	const raw = read(key);
	if (!raw) return null;
	try {
		return JSON.parse(raw) as T;
	} catch {
		return null;
	}
}

export const saveJSON = (key: string, value: unknown) => write(key, JSON.stringify(value));

export const loadFile = (id: string) => read(fileKey(id));

/** Turns a data URL from `readAsDataURL` back into bytes for a multipart upload. */
export const dataUrlToBlob = (dataUrl: string): Promise<Blob> =>
	fetch(dataUrl).then((r) => r.blob());

export const readAsDataURL = (file: File): Promise<string> =>
	new Promise((resolve, reject) => {
		const fr = new FileReader();
		fr.onload = () => resolve(fr.result as string);
		fr.onerror = () => reject(fr.error);
		fr.readAsDataURL(file);
	});

/** Works for any href the browser can save — a data URL or an object URL. */
export function triggerDownload(href: string, nama: string) {
	const a = document.createElement('a');
	a.href = href;
	a.download = nama || 'lampiran';
	document.body.appendChild(a);
	a.click();
	a.remove();
}
