// List pages (src/content/lists/manifest.json) that posts from the CMS need and WordPress never had: the
// archive of a new month, the next page of a list that outgrew its last one.
// Explicit .ts extensions: also loaded by scripts/cms/news.ts under Node's own TypeScript support.
import { createHash } from 'node:crypto';
import type { ListEntry } from '../content/lists/load.ts';
import type { Post } from '../content/posts/load.ts';
import type { Lang } from '../content/types.ts';
import { LANGS, PREFIX, SITE, SITE_NAME, alternatesOf, langLinksOf, type Translations } from './postHead.ts';

/** POSTS_PER_PAGE of src/components/site/PostList.tsx (a .tsx module, which CMS scripts cannot load). */
export const PER_PAGE = 10;
const MONTHS_RU = ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'];
/** As WordPress names them (it has no Kyrgyz translation: Russian is used). */
const MONTHS: Record<Lang, string[]> = {
  ky: MONTHS_RU,
  ru: MONTHS_RU,
  en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
};
const PAGE: Record<Lang, string> = { ky: 'Page', ru: 'Страница', en: 'Page' };

type ListedPost = Pick<Post, 'lang' | 'date' | 'categories' | 'tags'>;

const monthUrl = (lang: Lang, ym: string) => `${PREFIX[lang]}/${ym.slice(0, 4)}/${ym.slice(5, 7)}/`;
const pageUrl = (base: string, page: number) => (page === 1 ? base : `${base}page/${page}/`);
const pagesFor = (posts: number) => Math.ceil(posts / PER_PAGE);

/** A page like `template` (a WordPress list page of the same language and kind) at another address. */
function listPage(template: ListEntry, key: string, page: number, base: string, name: string): ListEntry {
  const url = pageUrl(base, page);
  const title = `${page === 1 ? name : `${name} - ${PAGE[template.lang]} ${page}`} - ${SITE_NAME}`;
  const { meta, bodyClass } = template.head;
  return {
    id: createHash('sha1').update(url).digest('hex').slice(0, 12), // as scripts/legacy/export-lists.mjs
    lang: template.lang,
    kind: template.kind,
    key,
    page,
    url,
    fixture: false,
    cms: true,
    head: {
      ...template.head,
      meta: {
        ...meta,
        title,
        canonical: meta.canonical ? decodeURI(url) : '',
        alternates: {},
        openGraph: { ...meta.openGraph, title, url: SITE + url },
      },
      jsonLd: [], // the template's describes another page
      bodyClass: page === 1 ? bodyClass : bodyClass.replace(' wp-theme-', ` paged paged-${page} wp-theme-`),
    },
  };
}

/** The manifest plus the list pages these posts need. Pages added by an earlier run are computed anew. */
export function withNewLists(manifest: ListEntry[], posts: ListedPost[]): ListEntry[] {
  const kept = manifest.filter((e) => !e.cms);
  const urls = new Set(kept.map((e) => e.url));
  const added: ListEntry[] = [];
  const blogs: Translations = Object.fromEntries(kept.filter((e) => e.kind === 'blog' && e.page === 1).map((e) => [e.lang, e.url]));

  for (const lang of LANGS) {
    const mine = posts.filter((p) => p.lang === lang);
    const firstPages = kept.filter((e) => e.lang === lang && e.page === 1);

    for (const e of firstPages.filter((x) => x.kind !== 'month')) {
      const listed = e.kind === 'blog' ? mine : mine.filter((p) => (e.kind === 'category' ? p.categories : p.tags).some((t) => t.slug === e.key));
      const name = e.head.meta.title.replace(` - ${SITE_NAME}`, '');
      for (let page = 2; page <= pagesFor(listed.length); page++) {
        if (!urls.has(pageUrl(e.url, page))) added.push(listPage(e, e.key, page, e.url, name));
      }
    }

    const template = firstPages.find((e) => e.kind === 'month');
    if (!template) continue;
    for (const ym of new Set(mine.map((p) => p.date.slice(0, 7)))) {
      const year = ym.slice(0, 4);
      const base = monthUrl(lang, ym);
      const name = `${MONTHS[lang][Number(ym.slice(5, 7)) - 1]} ${year}`;
      // A language without posts that month links to its news page, not to a missing archive.
      const versions: Translations = Object.fromEntries(
        LANGS.filter((l) => posts.some((p) => p.lang === l && p.date.startsWith(ym))).map((l) => [l, monthUrl(l, ym)]),
      );
      for (let page = 1; page <= pagesFor(mine.filter((p) => p.date.startsWith(ym)).length); page++) {
        if (urls.has(pageUrl(base, page))) continue;
        const e = listPage(template, ym, page, base, name);
        // The breadcrumb shows the year.
        e.head.contentPrefix = e.head.contentPrefix?.replace(`<span>${template.key.slice(0, 4)}</span>`, `<span>${year}</span>`) ?? null;
        e.head.langLinks = langLinksOf(lang, versions, blogs);
        if (page === 1) e.head.meta.alternates = alternatesOf(versions);
        added.push(e);
      }
    }
  }
  return [...kept, ...added];
}
