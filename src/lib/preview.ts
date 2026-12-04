import FileIcon from '@lucide/svelte/icons/file';
import FileSpreadsheet from '@lucide/svelte/icons/file-spreadsheet';
import FileText from '@lucide/svelte/icons/file-text';
import ImageIcon from '@lucide/svelte/icons/image';

/** How an attachment is shown in place. */
export type PreviewKind = 'image' | 'pdf' | 'text' | 'sheet' | 'doc';

/**
 * The file types shown in place, by MIME. A whitelist on purpose: the auth
 * token sits in localStorage, so anything the browser would run as a page in
 * this origin (HTML, SVG, XML) must never be rendered. Those get a download.
 */
const KIND_BY_MIME: Record<string, PreviewKind> = {
	'image/png': 'image',
	'image/jpeg': 'image',
	'image/gif': 'image',
	'image/webp': 'image',
	'image/bmp': 'image',
	'image/avif': 'image',
	'application/pdf': 'pdf',
	'text/plain': 'text',
	'text/csv': 'sheet',
	'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'sheet',
	'application/vnd.ms-excel': 'sheet',
	'application/vnd.oasis.opendocument.spreadsheet': 'sheet',
	'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'doc'
};

/** The same whitelist by extension, for files whose MIME says nothing useful. */
const KIND_BY_EXT: Record<string, PreviewKind> = {
	png: 'image',
	jpg: 'image',
	jpeg: 'image',
	gif: 'image',
	webp: 'image',
	bmp: 'image',
	avif: 'image',
	pdf: 'pdf',
	txt: 'text',
	log: 'text',
	csv: 'sheet',
	xlsx: 'sheet',
	xls: 'sheet',
	ods: 'sheet',
	docx: 'doc'
};

const IMAGE_MIME_BY_EXT: Record<string, string> = {
	png: 'image/png',
	jpg: 'image/jpeg',
	jpeg: 'image/jpeg',
	gif: 'image/gif',
	webp: 'image/webp',
	bmp: 'image/bmp',
	avif: 'image/avif'
};

/**
 * MIMEs that don't say what the file is: the picker's own fallback when the
 * browser reports none, and the generic binary type. Only for these does the
 * extension decide.
 */
const VAGUE_MIME = new Set(['', 'file', 'application/octet-stream']);

const extOf = (nama: string): string => {
	const at = nama.lastIndexOf('.');
	return at > 0 ? nama.slice(at + 1).toLowerCase() : '';
};

const mimeOf = (tipe: string): string => tipe.split(';')[0].trim().toLowerCase();

/**
 * How a file can be previewed, or null when it can't. A specific MIME is
 * trusted over the extension, so "x.txt" sent as text/html is refused, not
 * read as text.
 */
export function previewKind(tipe: string, nama: string): PreviewKind | null {
	const mime = mimeOf(tipe);
	if (!VAGUE_MIME.has(mime)) return KIND_BY_MIME[mime] ?? null;
	return KIND_BY_EXT[extOf(nama)] ?? null;
}

/**
 * The type a loaded file is re-wrapped as before the browser sees it, so an
 * `<img>`, an `<iframe>` or a new tab always gets a type from the whitelist,
 * never one the server or the file chose. Spreadsheets and documents are
 * parsed in script and never handed to the browser as-is.
 */
export function previewMime(kind: PreviewKind, tipe: string, nama: string): string {
	switch (kind) {
		case 'image': {
			const mime = mimeOf(tipe);
			return KIND_BY_MIME[mime] === 'image'
				? mime
				: (IMAGE_MIME_BY_EXT[extOf(nama)] ?? 'image/png');
		}
		case 'pdf':
			return 'application/pdf';
		case 'text':
			return 'text/plain;charset=utf-8';
		default:
			return 'application/octet-stream';
	}
}

/** CSV is read as text cell by cell, so "1.500,50" isn't turned into a number. */
export const isCsv = (tipe: string, nama: string): boolean =>
	mimeOf(tipe) === 'text/csv' || extOf(nama) === 'csv';

/** A short type tag for the meta line: "PDF", "XLSX", "PNG". */
export function kindLabel(tipe: string, nama: string): string {
	const ext = extOf(nama);
	if (ext && ext.length <= 5) return ext.toUpperCase();
	const sub = mimeOf(tipe).split('/')[1];
	return sub && sub.length <= 5 ? sub.toUpperCase() : 'BERKAS';
}

export function kindIcon(kind: PreviewKind | null): typeof FileIcon {
	switch (kind) {
		case 'image':
			return ImageIcon;
		case 'sheet':
			return FileSpreadsheet;
		case 'pdf':
		case 'doc':
		case 'text':
			return FileText;
		default:
			return FileIcon;
	}
}

/** Text files are shown up to this many bytes; the rest stays in the download. */
export const TEXT_LIMIT = 200_000;
/** Rows read per sheet. A 4 MB workbook can hold far more than anyone reads in a preview. */
export const SHEET_ROWS = 500;

/**
 * The app's own colours, read off the live theme. Spreadsheets and documents
 * render inside a sandboxed iframe, which can't see the app's CSS variables,
 * so they're copied in to match light or dark mode.
 */
export interface FramePalette {
	dark: boolean;
	fg: string;
	mutedFg: string;
	border: string;
	card: string;
	muted: string;
}

export function framePalette(): FramePalette {
	const root = document.documentElement;
	const css = getComputedStyle(root);
	const dark = root.classList.contains('dark');
	const v = (name: string, light: string, darkFallback: string) =>
		css.getPropertyValue(name).trim() || (dark ? darkFallback : light);
	return {
		dark,
		fg: v('--foreground', '#1f2430', '#eef0f4'),
		mutedFg: v('--muted-foreground', '#6b7280', '#a1a7b3'),
		border: v('--border', '#e3e6ea', 'rgb(255 255 255 / 12%)'),
		card: v('--card', '#ffffff', '#262a33'),
		muted: v('--muted', '#f1f3f6', '#30343e')
	};
}

/**
 * Any link target but http(s), mailto or an in-page anchor. Both parsers
 * serialise attributes in double quotes. An allowlist, so obfuscations like
 * "java\tscript:" fall out too.
 */
const UNSAFE_HREF = /\shref\s*=\s*"(?!\s*(?:https?:|mailto:|#))[^"]*"/gi;

/**
 * A complete document for an `<iframe sandbox srcdoc>`. Everything inside
 * comes from a parser (SheetJS, docx-preview), and the sandbox (no scripts, no
 * same-origin) keeps whatever a crafted file slips through away from the app,
 * and its CSS away from the app's layout. Unsafe link targets are dropped as
 * well — a `javascript:` link from a file survives both parsers, and that
 * second lock holds even if the sandbox is ever loosened.
 */
function frameDoc(p: FramePalette, css: string, head: string, body: string): string {
	return (
		'<!doctype html><html><head><meta charset="utf-8"><style>' +
		`:root{color-scheme:${p.dark ? 'dark' : 'light'}}` +
		`html,body{margin:0;background:transparent;color:${p.fg};` +
		'font:12.5px/1.5 ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}' +
		css +
		`</style>${head}</head><body>${body.replace(UNSAFE_HREF, '')}</body></html>`
	);
}

export interface SheetPreview {
	name: string;
	doc: string;
}

/**
 * Renders each visible sheet as a plain table document. Only the first
 * SHEET_ROWS rows are read; `truncated` says whether any sheet had more.
 * `xlsx` is imported lazily, as in `spreadsheet.ts`.
 */
export async function renderSheets(
	file: Blob,
	csv: boolean,
	p: FramePalette
): Promise<{ sheets: SheetPreview[]; truncated: boolean }> {
	const XLSX = await import('xlsx');
	const wb = XLSX.read(new Uint8Array(await file.arrayBuffer()), {
		type: 'array',
		sheetRows: SHEET_ROWS,
		raw: csv
	});
	const css =
		'body{padding:12px}' +
		`table{border-collapse:collapse;background:${p.card};font-variant-numeric:tabular-nums}` +
		`td,th{border:1px solid ${p.border};padding:4px 10px;vertical-align:top;text-align:left;` +
		'white-space:pre-wrap;min-width:3ch;max-width:48ch}' +
		'td[data-t="n"]{text-align:right;white-space:nowrap}' +
		'a{color:inherit}' +
		`.empty{color:${p.mutedFg};margin:32px 0;text-align:center}`;

	// Hidden sheets stay hidden, unless that would leave nothing to show.
	const meta = wb.Workbook?.Sheets ?? [];
	const visible = wb.SheetNames.filter((_, i) => !meta[i]?.Hidden);
	const names = visible.length > 0 ? visible : wb.SheetNames;

	let truncated = false;
	const sheets = names.map((name) => {
		const ws = wb.Sheets[name];
		const ref: string | undefined = ws['!ref'];
		const full: string | undefined = ws['!fullref'];
		if (ref && full && XLSX.utils.decode_range(full).e.r > XLSX.utils.decode_range(ref).e.r) {
			truncated = true;
		}
		const body = ref
			? XLSX.utils.sheet_to_html(ws, { header: '', footer: '' })
			: '<p class="empty">Sheet ini kosong.</p>';
		return { name, doc: frameDoc(p, css, '', body) };
	});
	return { sheets, truncated };
}

/**
 * Renders a .docx as pages. docx-preview builds the DOM in a detached element
 * and the markup moves into the sandboxed frame; images are inlined as data
 * URLs so they still load there. Embedded HTML chunks, comments and tracked
 * changes are not rendered.
 */
export async function renderDocx(file: Blob, p: FramePalette): Promise<string> {
	const { renderAsync } = await import('docx-preview');
	const body = document.createElement('div');
	const styles = document.createElement('div');
	await renderAsync(file, body, styles, {
		inWrapper: true,
		breakPages: true,
		ignoreHeight: true,
		useBase64URL: true,
		renderAltChunks: false,
		renderComments: false,
		renderChanges: false,
		experimental: false
	});
	// A page is paper: black on white in either theme, sized to fit the dialog.
	const css =
		'.docx-wrapper{background:transparent!important;padding:16px!important}' +
		'.docx-wrapper>section.docx{max-width:100%;box-sizing:border-box;background:#fff;color:#000;' +
		'margin-bottom:16px!important;box-shadow:0 1px 3px rgb(0 0 0/.18)!important}' +
		'@media (max-width:640px){.docx-wrapper{padding:8px!important}' +
		'.docx-wrapper>section.docx{padding:20px!important}}';
	return frameDoc(p, css, styles.innerHTML, body.innerHTML);
}
