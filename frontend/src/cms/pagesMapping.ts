// Pages keep their bundled layout. The CMS stores only editable leaves and their bundled originals.
// Explicit .ts extensions: also loaded by scripts/cms/pages.ts under Node's TypeScript support.
import { parseFragment, serializeOuter, type DefaultTreeAdapterMap } from 'parse5';
import type { BbPageFull } from '../content/pages/load.ts';
import type { PageEntry } from '../content/pages/served.ts';
import type { BbNode, BbShortcode } from '../components/bb/engine/shortcodes.mjs';
import { published } from '../components/bb/engine/element.ts';
import type { Attachment } from '../components/bb/engine/media.tsx';
import { headerPhoto, isHeaderPhoto, setHeaderPhoto, setHeaderTitle, UPLOADS } from './pageHead.ts';

export type PageTextKind = 'heading' | 'text' | 'button' | 'link' | 'image';
export type PageText = { path: string; kind: PageTextKind; value: string };
export type PageTextRow = PageText & { original: string; id?: string | null };
export type PageInfo = { wpId: number; lang: PageEntry['lang']; title: string; date?: string };
export type PageDoc = {
  id?: number;
  wpId: number;
  lang: PageEntry['lang'];
  url: string;
  name: string;
  title: string;
  /** Photo behind the title, when it is not the page's own: its address on the site. */
  headerImage?: string | null;
  seoTitle: string;
  seoDescription: string;
  text?: string | null;
  texts: PageTextRow[];
  _status?: 'draft' | 'published' | null;
};

// Only attributes consumed as content by the renderers, in display order. In particular, `number`
// is text on a counter, but a query limit on a portfolio. Plugin shortcode settings stay private.
const ATTRIBUTES: Record<string, [string, PageTextKind][]> = {
  bt_bb_headline: [['superheadline', 'heading'], ['headline', 'heading'], ['url', 'link'], ['subheadline', 'text']],
  bt_bb_button: [['text', 'button'], ['url', 'link']],
  bt_bb_service: [['title', 'heading'], ['url', 'link'], ['text', 'text']],
  bt_bb_icon: [['text', 'text'], ['url', 'link']],
  bt_bb_accordion_item: [['title', 'heading']],
  bt_bb_image: [['image', 'image'], ['url', 'link'], ['caption', 'text']],
  bt_bb_counter: [['number', 'text']],
  bt_bb_section: [['background_image', 'image'], ['top_section_coverage_image', 'image']],
  bt_bb_column: [['background_image', 'image'], ['inner_background_image', 'image']],
  bt_bb_column_inner: [['background_image', 'image'], ['inner_background_image', 'image']],
  bt_bb_floating_element: [['background_image', 'image']],
  bt_bb_floating_image: [['image', 'image']],
  bt_bb_content_slider_item: [['image', 'image']],
};
const CONTAINERS = new Set([
  'bt_bb_section', 'bt_bb_row', 'bt_bb_column', 'bt_bb_row_inner', 'bt_bb_column_inner',
  'bt_bb_accordion', 'bt_bb_accordion_item', 'bt_bb_image', 'bt_bb_content_slider', 'bt_bb_content_slider_item',
]);
const SHORTCODE = /\[\/?[a-z_][\w-]*(?:\s[^\]]*)?\s*\/?\]/gi;
const onlyShortcodes = (s: string) => !s.replace(SHORTCODE, '').trim();

/** Paths use child indices from content, then optionally `.atts.<attribute>`. Raw HTML is decoded. */
export function pageTexts(page: BbPageFull, now = new Date()): PageText[] {
  const out: PageText[] = [];
  const add = (path: string, kind: PageTextKind, value: string | undefined) => {
    if (value?.trim() && !onlyShortcodes(value)) out.push({ path, kind, value });
  };
  function walk(nodes: BbNode[], prefix: string) {
    nodes.forEach((node, i) => {
      const path = prefix ? `${prefix}.${i}` : String(i);
      if (typeof node === 'string') return add(path, 'text', node);
      if (!published(node, now)) return;
      for (const [key, kind] of ATTRIBUTES[node.tag] ?? []) add(`${path}.atts.${key}`, kind, node.atts[key]);
      if (node.tag === 'bt_bb_raw_content' && node.atts.raw_content) {
        add(`${path}.atts.raw_content`, 'text', Buffer.from(node.atts.raw_content, 'base64').toString('utf8'));
      }
      if (CONTAINERS.has(node.tag) || node.tag === 'bt_bb_text') walk(node.children ?? [], path);
      if (node.tag === 'bt_bb_section') add(`${path}.atts.bottom_section_coverage_image`, 'image', node.atts.bottom_section_coverage_image);
    });
  }
  walk(page.content, '');
  return out;
}

export function pageToDoc(entry: PageEntry, page: BbPageFull, info: PageInfo): PageDoc {
  if (entry.wpId !== page.wpId || info.wpId !== entry.wpId || info.lang !== entry.lang) {
    throw new Error(`Page ${entry.lang}/${entry.name}: manifest, content and info do not match`);
  }
  // The three home exports have no head at all. Do not invent one during an unedited round trip.
  return {
    wpId: entry.wpId,
    lang: entry.lang,
    url: entry.url,
    name: entry.name,
    title: info.title,
    seoTitle: page.head?.meta.title ?? '',
    seoDescription: page.head?.meta.description ?? '',
    ...(typeof page.text === 'string' ? { text: page.text } : {}),
    texts: pageTexts(page).map((row) => ({ ...row, original: row.value })),
    _status: 'published',
  };
}

type Validation = true | string;

/** Imported exceptions are grandfathered only when the whole value is unchanged. */
export function validatePageLink(value: unknown, original?: string): Validation {
  if (typeof value !== 'string') return 'Адрес должен быть строкой / A URL must be a string';
  if (value === original) return true;
  const s = value.trim();
  if (/[\u0000-\u001f\u007f-\u009f\\<>"`]/.test(s)) return 'Недопустимый адрес / Invalid URL';
  if (/^#/.test(s) || /^\/(?!\/)/.test(s) && !/\s/.test(s)) return true;
  if (/^(mailto|tel):\S/i.test(s)) return true;
  if (/^https?:\/\//i.test(s)) {
    try { if (new URL(s).hostname) return true; } catch { /* Report the same validation message below. */ }
  }
  return 'Разрешены http(s), mailto, tel, # или путь с одним / / Use http(s), mailto, tel, # or a site path';
}

type HtmlNode = DefaultTreeAdapterMap['node'];
const DROP = new Set(['script', 'iframe', 'object', 'form', 'style', 'embed', 'link', 'meta', 'base', 'template', 'noscript']);
const LAYOUT_TAGS = new Set(['div', 'section', 'article', 'aside', 'main', 'nav', 'header', 'footer', 'table', 'thead', 'tbody', 'tfoot', 'tr', 'td', 'th', 'colgroup', 'col']);
const LAYOUT_ATTR = /^(?:id|class|style|data-.+|width|height|colspan|rowspan)$/i;
const counts = (values: string[]) => {
  const out = new Map<string, number>();
  for (const v of values) out.set(v, (out.get(v) ?? 0) + 1);
  return out;
};
const gained = (values: string[], originals: string[]) => {
  const left = counts(originals);
  return values.some((v) => {
    const n = left.get(v) ?? 0;
    left.set(v, n - 1);
    return n <= 0;
  });
};

function htmlParts(value: string) {
  const unsafe: string[] = [];
  const links: string[] = [];
  const layout: string[] = [];
  const styled: string[] = [];
  function walk(n: HtmlNode) {
    if ('tagName' in n) {
      if (DROP.has(n.tagName)) unsafe.push(`element:${serializeOuter(n)}`);
      const attrs = n.attrs.filter((a) => LAYOUT_ATTR.test(a.name)).map((a) => [a.name, a.value]).sort();
      const locked = LAYOUT_TAGS.has(n.tagName);
      if (locked) layout.push(JSON.stringify([n.tagName, attrs]));
      else if (attrs.length) styled.push(JSON.stringify([n.tagName, attrs]));
      for (const a of n.attrs) {
        if (/^on/i.test(a.name) || /javascript:/i.test(a.value.replace(/[\s\u0000-\u001f\u007f-\u009f]/g, ''))) {
          unsafe.push(`attribute:${n.tagName}:${a.name}:${a.value}`);
        }
        if (['href', 'src', 'xlink:href', 'action', 'formaction', 'poster'].includes(a.name)) links.push(a.value);
      }
      if ('content' in n) walk(n.content);
      if ('childNodes' in n) for (const child of n.childNodes) walk(child);
      if (locked) layout.push(`/${n.tagName}`);
    } else if ('childNodes' in n) for (const child of n.childNodes) walk(child);
  }
  walk(parseFragment(value));
  return { unsafe, links, layout, styled };
}

// Headlines decode entities before rendering their HTML. Check that interpretation as well.
function decodeHtml(value: string): string {
  const el = parseFragment(`<b title="${value.replaceAll('"', '&quot;')}"></b>`).childNodes[0] as DefaultTreeAdapterMap['element'];
  return el.attrs[0].value;
}

/**
 * Keep existing layout containers; allow prose, paragraphs, formatting and safe URLs. A paragraph or word with
 * a class or style may be removed or repeated (a paragraph split in two), but only as the page already has it.
 */
export function validatePageHtml(value: unknown, original = ''): Validation {
  if (typeof value !== 'string') return 'Текст должен быть строкой / Text must be a string';
  if (value === original) return true;
  if (gained(value.match(SHORTCODE) ?? [], original.match(SHORTCODE) ?? [])) {
    return 'Нельзя добавлять шорткоды / New shortcodes are not allowed';
  }
  for (const [next, previous] of [[value, original], [decodeHtml(value), decodeHtml(original)]]) {
    const a = htmlParts(next);
    const b = htmlParts(previous);
    if (gained(a.unsafe, b.unsafe)) return 'Небезопасный HTML / Unsafe HTML';
    if (JSON.stringify(a.layout) !== JSON.stringify(b.layout)) return 'Нельзя менять разметку макета / Layout markup cannot change';
    if (a.styled.some((s) => !b.styled.includes(s))) return 'Нельзя добавлять классы и стили / New classes and styles are not allowed';
    if (gained(a.links.filter((url) => validatePageLink(url) !== true), b.links)) return 'Недопустимая ссылка в HTML / Invalid HTML URL';
    if (gained(next.match(SHORTCODE) ?? [], previous.match(SHORTCODE) ?? [])) return 'Нельзя добавлять шорткоды / New shortcodes are not allowed';
  }
  return true;
}

export function validatePageText(row: PageTextRow): Validation {
  if (row.kind === 'link') return validatePageLink(row.value, row.original);
  if (row.kind === 'image') {
    if (row.value === row.original || /^\d+$/.test(row.value)) return true;
    // Some image attributes are interpolated into CSS url('...'). Keep quotes out of replacements.
    if (/['"()]/.test(row.value)) return 'Недопустимое изображение / Invalid image';
    return /^(https?:\/\/|\/)/i.test(row.value) ? validatePageLink(row.value) : 'Нужен ID или адрес изображения / Use an image id or URL';
  }
  return validatePageHtml(row.value, row.original);
}

function fail(page: string, path: string, reason: string): never {
  throw new Error(`Page ${page}, path ${path}: ${reason}`);
}

/** Also used by the collection: hidden/read-only admin fields are not an API security boundary. */
export function assertPageRows(rows: unknown, expected: PageTextRow[], page: string): asserts rows is PageTextRow[] {
  if (!Array.isArray(rows)) fail(page, 'texts', 'expected an array');
  for (let i = 0; i < Math.max(rows.length, expected.length); i++) {
    const row = rows[i] as PageTextRow | undefined;
    const before = expected[i];
    const path = typeof row?.path === 'string' ? row.path : before?.path ?? `texts.${i}`;
    if (!row || !before || row.path !== before.path) fail(page, path, 'paths cannot be added, removed or reordered');
    if (row.kind !== before.kind) fail(page, path, 'kind cannot change');
    if (row.original !== before.original) fail(page, path, 'bundled value differs from original');
    if (typeof row.value !== 'string') fail(page, path, 'value must be a string');
  }
}

/** Reject identity changes even through direct Local/REST API calls and draft saves. */
export function assertPageIdentity(doc: PageDoc, original: PageDoc) {
  for (const key of ['wpId', 'lang', 'url', 'name'] as const) {
    if (doc[key] !== original[key]) fail(original.url, key, 'page identity cannot change');
  }
  assertPageRows(doc.texts, original.texts, original.url);
}

function replaceLeaf(page: BbPageFull, path: string, value: string) {
  const parts = path.split('.');
  let nodes = page.content;
  while (parts.length > 1) {
    const node = nodes[Number(parts.shift())] as BbShortcode;
    if (parts[0] === 'atts') {
      const key = parts[1];
      node.atts[key] = key === 'raw_content' ? Buffer.from(value, 'utf8').toString('base64') : value;
      return;
    }
    nodes = node.children!;
  }
  nodes[Number(parts[0])] = value;
}

export type PageContext = {
  /** The page's own title (pages/info.json): the headline changes only when the document has another one. */
  title?: string;
  /** Images of the site by file below /wp-content/uploads/. */
  image?: (file: string) => Attachment | undefined;
};

/** Stale imports fail closed, including unedited rows. No part of the input is ever mutated. */
export function applyPageDoc(page: BbPageFull, doc: PageDoc, ctx: PageContext = {}): BbPageFull {
  const name = page.url || doc.url;
  if (doc.wpId !== page.wpId || doc.url !== page.url) fail(name, 'wpId/url', 'document belongs to another page');
  const expected = pageTexts(page).map((row) => ({ ...row, original: row.value }));
  assertPageRows(doc.texts, expected, name);
  const out = structuredClone(page);
  for (const row of doc.texts) {
    const valid = validatePageText(row);
    if (valid !== true) fail(name, row.path, valid);
    if (row.value !== row.original) replaceLeaf(out, row.path, row.value);
  }
  if (typeof page.text === 'string') {
    const next = doc.text ?? '';
    const valid = validatePageHtml(next, page.text);
    if (valid !== true) fail(name, 'text', valid);
    out.text = next;
  } else if (doc.text != null && doc.text !== '') fail(name, 'text', 'only plain pages have a text field');
  if (ctx.title !== undefined && doc.title !== ctx.title) {
    if (typeof doc.title !== 'string' || !doc.title.trim()) fail(name, 'title', 'Укажите заголовок / A title is required');
    setHeaderTitle(out, doc.lang, doc.title.trim());
  }
  if (doc.headerImage) {
    if (headerPhoto(page) === null) fail(name, 'headerImage', 'this page has no headline section');
    if (!isHeaderPhoto(doc.headerImage)) fail(name, 'headerImage', 'Недопустимое изображение / Invalid image');
    setHeaderPhoto(out, doc.headerImage, ctx.image?.(doc.headerImage.slice(UPLOADS.length)));
  }
  for (const [field, key] of [['seoTitle', 'title'], ['seoDescription', 'description']] as const) {
    const next = doc[field];
    if (typeof next !== 'string') fail(name, field, 'SEO value must be a string');
    const previous = page.head?.meta[key] ?? '';
    if (next === previous) continue;
    out.head ??= {
      contentPrefix: null, jsonLd: [], htmlAttrs: {}, bodyClass: '', pageWrapAttrs: {}, langLinks: [],
      meta: { title: '', description: '', robots: '', canonical: page.url, alternates: {}, openGraph: {}, twitter: {} },
    };
    out.head.meta[key] = next;
    if (out.head.meta.openGraph[key] === previous) out.head.meta.openGraph[key] = next;
  }
  return out;
}
