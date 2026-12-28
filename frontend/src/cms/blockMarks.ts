// How a block of the visual editor travels in the text of an article: an empty <div> holding its data.
// richText.ts writes it, src/components/site/PostBlocks.tsx draws it; RSS and search leave it out.

export type ChartRow = { label: string; note?: string; value: number; text?: string; value2?: number };
export type ChartData = {
  kind: 'chart';
  type: 'bars' | 'columns' | 'line';
  title: string;
  subtitle?: string;
  source?: string;
  unit?: string;
  /** Names of the two rows of figures, when there are two. */
  names?: [string, string];
  rows: ChartRow[];
};

export type BlockData =
  | { kind: 'gallery'; photos: number[] }
  | { kind: 'related'; article: number }
  | { kind: 'documents'; files: { title: string; url: string; size: number }[] }
  | { kind: 'button'; label: string; url: string; outline: boolean }
  | { kind: 'video'; id: string; title: string }
  | { kind: 'figures'; items: { value: string; caption: string }[] }
  | ChartData;

/** Percent-encoded: neither wptexturize nor wpautop changes anything inside. */
export const blockMark = (data: BlockData): string => `<div class="slc-block" data-block="${encodeURIComponent(JSON.stringify(data))}"></div>`;

const MARK = /<div class="slc-block" data-block="([^"]*)"><\/div>/;

/** The text cut at the marks: html, block, html, block, …, html. */
export const splitBlocks = (html: string): (string | BlockData)[] =>
  html.split(MARK).map((part, i) => (i % 2 ? (JSON.parse(decodeURIComponent(part)) as BlockData) : part));

export const withoutBlocks = (html: string): string => html.replace(new RegExp(MARK, 'g'), '');

/** The id of a YouTube video by any of its addresses. */
export function youtubeId(address: unknown): string | null {
  const m = /^(?:https?:\/\/)?(?:www\.|m\.)?(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:[^#]*&)?v=|shorts\/|live\/|embed\/))([\w-]{11})(?![\w-])/.exec(String(address ?? '').trim());
  return m ? m[1] : null;
}

/** An address a button may lead to: of this site, http(s), e-mail or phone. */
export const isAddress = (v: unknown): v is string => typeof v === 'string' && /^(?:\/(?!\/)|https?:\/\/|mailto:|tel:)\S+$|^\/$/i.test(v.trim());

/** Files as the admin panel addresses them are closed to visitors; the site serves the same files here. */
export const publicFileUrl = (url: string): string =>
  url.replace(/^(?:https?:\/\/[^/]+)?\/cms-api\/(documents|media)\/file\/([^/?#]+)\/?(?:[?#].*)?$/, (_, c: string, file: string) => `/wp-content/uploads/cms/${c === 'documents' ? 'documents/' : ''}${file}`);
