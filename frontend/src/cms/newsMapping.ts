// Conversion between a news post as the site renders it (src/content/posts/<lang>/<id>.json, type Post)
// and a document of the CMS "news" collection. postToDoc → docToPost returns the post unchanged
// (checked for every post by newsMapping.test.ts), so moving news into the CMS changes nothing on the site.
// Explicit .ts extensions: also loaded by scripts/cms/news.ts under Node's own TypeScript support.
import type { Post, PostEntry, PostTerm } from '../content/posts/load.ts';
import type { Lang } from '../content/types.ts';
import { PREFIX, currentHead, type ArticleKind, type HeadContext, type Translations } from './postHead.ts';
import { richTextToHtml, type RichText } from './richText.ts';

export type { ArticleKind };
import { asciiSlug } from './slug.ts';
import { MEDIA_ID_BASE } from './mediaMapping.ts';

/** Site time of the WordPress dates ("YYYY-MM-DD HH:MM:SS"): Asia/Bishkek, UTC+6, no daylight saving. */
const SITE_OFFSET_MINUTES = 6 * 60;

/** Ids given to posts created in the CMS (no WordPress id): far above WordPress' own ids. */
export const CMS_ID_BASE = 1_000_000;

export type NewsDoc = {
  id?: number;
  title: string;
  lang: Lang;
  /** ISO timestamp (UTC). */
  date: string;
  translationGroup?: string | null;
  url: string;
  /** Which text field is used: `body` (visual editor) or `content` (HTML, imported posts). */
  format?: 'visual' | 'html' | null;
  body?: RichText | null;
  content?: string | null;
  /** Written by hand (projects); otherwise made from the text. */
  excerpt?: string | null;
  /** Cover from the media library (its CMS id); takes precedence over `thumbnail`. */
  cover?: number | null;
  /** Photos from the media library, shown after `gallery`. */
  photos?: number[] | null;
  thumbnail?: number | null;
  gallery?: number[] | null;
  categories?: PostTerm[] | null;
  tags?: PostTerm[] | null;
  /** Post['head'] as JSON text (a jsonb column would reorder its keys). */
  head?: string | null;
  wpId?: number | null;
  _status?: 'draft' | 'published' | null;
};

/** "2026-07-28 17:17:35" (site time) → "2026-07-28T11:17:35.000Z". */
export function siteDateToIso(siteDate: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2}):(\d{2})$/.exec(siteDate);
  if (!m) throw new Error(`Unexpected post date: ${siteDate}`);
  const [, y, mo, d, h, mi, s] = m.map(Number);
  return new Date(Date.UTC(y, mo - 1, d, h, mi, s) - SITE_OFFSET_MINUTES * 60_000).toISOString();
}

/** ISO timestamp → "YYYY-MM-DD HH:MM:SS" in site time. */
export function isoToSiteDate(iso: string): string {
  const t = new Date(new Date(iso).getTime() + SITE_OFFSET_MINUTES * 60_000);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${t.getUTCFullYear()}-${p(t.getUTCMonth() + 1)}-${p(t.getUTCDate())} ${p(t.getUTCHours())}:${p(t.getUTCMinutes())}:${p(t.getUTCSeconds())}`;
}

export function postToDoc(post: Post, translationGroup?: string): NewsDoc {
  return {
    title: post.title,
    lang: post.lang,
    date: siteDateToIso(post.date),
    translationGroup: translationGroup ?? null,
    url: post.url,
    format: 'html',
    content: post.content,
    excerpt: post.excerpt ?? null,
    thumbnail: post.thumbnail,
    gallery: post.gallery,
    categories: post.categories,
    tags: post.tags,
    head: JSON.stringify(post.head),
    wpId: post.wpId,
    _status: 'published',
  };
}

/** The id a CMS document has on the site: its WordPress id, or CMS_ID_BASE + its CMS id. */
export function siteId(doc: NewsDoc): number {
  if (doc.wpId) return doc.wpId;
  if (!doc.id) throw new Error(`News "${doc.title}" has neither a WordPress id nor a CMS id`);
  return CMS_ID_BASE + doc.id;
}

/** The site's main news category per language, for posts created without one. */
const NEWS_CATEGORY: Record<Lang, PostTerm> = {
  ky: { id: 1, slug: '%d0%b1%d0%b5%d0%b7-%d1%80%d1%83%d0%b1%d1%80%d0%b8%d0%ba%d0%b8', name: 'Жанылыктар', count: 33 },
  ru: { id: 52, slug: '%d0%b1%d0%b5%d0%b7-%d1%80%d1%83%d0%b1%d1%80%d0%b8%d0%ba%d0%b8-ru', name: 'Новости', count: 31 },
  en: { id: 48, slug: '%d0%b1%d0%b5%d0%b7-%d1%80%d1%83%d0%b1%d1%80%d0%b8%d0%ba%d0%b8-en', name: 'News', count: 32 },
};

/** Published addresses of each story's language versions, by translation group. */
export function translationsByGroup(docs: NewsDoc[]): Map<string, Translations> {
  const out = new Map<string, Translations>();
  for (const d of docs) {
    if (!d.translationGroup) continue;
    const group = out.get(d.translationGroup) ?? {};
    if (group[d.lang]) throw new Error(`Translation group "${d.translationGroup}" has two news in "${d.lang}": ${group[d.lang]} and ${d.url}`);
    out.set(d.translationGroup, { ...group, [d.lang]: d.url });
  }
  return out;
}

/** Address for an article saved without one, as the site builds them: /<lang>/YYYY/MM/DD/<title>/, projects /<lang>/cases/<title>/. */
export function withUrl<T extends { url?: unknown; title?: unknown; lang?: unknown; date?: unknown }>(data: T, kind: ArticleKind = 'news'): T {
  if (data.url || typeof data.title !== 'string' || typeof data.date !== 'string' || !(String(data.lang) in PREFIX)) return data;
  const slug = asciiSlug(data.title).slice(0, 80).replace(/-+$/, '');
  if (!slug) return data;
  const section = kind === 'project' ? 'cases' : isoToSiteDate(data.date).slice(0, 10).replaceAll('-', '/');
  return { ...data, url: `${PREFIX[data.lang as Lang]}/${section}/${slug}/` };
}

/** Same field order as scripts/legacy/export-posts.mjs writes, so exported files diff cleanly. */
export function docToPost(doc: NewsDoc, ctx: HeadContext = {}): Post {
  const post = {
    wpId: siteId(doc),
    lang: doc.lang,
    url: doc.url,
    date: isoToSiteDate(doc.date),
    title: doc.title,
    content: doc.format === 'visual' && doc.body ? richTextToHtml(doc.body, ctx.attachment) : (doc.content ?? ''),
    ...(doc.excerpt && { excerpt: doc.excerpt }),
    thumbnail: doc.cover ? MEDIA_ID_BASE + doc.cover : (doc.thumbnail ?? null),
    gallery: [...(doc.gallery ?? []), ...(doc.photos ?? []).map((id) => MEDIA_ID_BASE + id)],
    categories: (doc.categories?.length || ctx.kind === 'project' ? (doc.categories ?? []) : [NEWS_CATEGORY[doc.lang]]).map(term),
    tags: (doc.tags ?? []).map(term),
  };
  return { ...post, head: currentHead(post, doc.head ? JSON.parse(doc.head) : null, ctx) };
}

/** A term with its fields in WordPress' order (jsonb storage loses key order). */
const term = (t: PostTerm): PostTerm => ({ id: t.id, slug: t.slug, name: t.name, count: t.count });

/** Manifest entries, newest first (date, then id), as WordPress orders posts. */
export function manifestOf(posts: Post[], fixtures: ReadonlySet<number>): PostEntry[] {
  return posts
    .map((p) => ({ wpId: p.wpId, lang: p.lang, url: p.url, date: p.date, fixture: fixtures.has(p.wpId) }))
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : b.wpId - a.wpId));
}

/** Polylang's post_translations groups ("a:3:{s:2:"ru";i:1609;...}") → post id → group key. */
export function translationGroups(rows: { group: string; description: string }[]): Map<number, string> {
  const out = new Map<number, string>();
  for (const { group, description } of rows) {
    for (const m of description.matchAll(/s:\d+:"[a-z]+";i:(\d+);/g)) out.set(Number(m[1]), group);
  }
  return out;
}
