// Server-only: the site search (/?s=…), as WordPress does it: posts, pages and projects of the language.
import { withoutBlocks } from '@/cms/blockMarks';
import type { Lang } from '@/content/types';
import type { BbPageFull } from '@/content/pages/load';
import type { PageEntry } from '@/content/pages/served';
import type { BbNode } from '@/components/bb/engine/shortcodes.mjs';
import { postsOf, wordpressNews, type Post } from '@/content/posts/load';
import { cases } from '@/content/cases/load';
import { derived, readContent } from '@/content/store';
import { servedPath } from './sitemap';

type PageInfo = { wpId: number; lang: Lang; date: string; title: string; excerpt?: string; thumbnail: boolean };

export type SearchPage = PageInfo & { url: string; /** Text of a page not made with Bold Builder. */ text: string };
export type SearchResult = { type: 'post' | 'portfolio'; post: Post } | { type: 'page'; page: SearchPage };

type Doc = { result: SearchResult; date: string; id: number; title: string; excerpt: string; content: string };

/** Everything written in a builder page: texts and element settings (WordPress searches the shortcodes too). */
const nodesText = (nodes: BbNode[]): string =>
  nodes.map((n) => (typeof n === 'string' ? n : `${Object.values(n.atts ?? {}).join('\n')}\n${nodesText(n.children ?? [])}`)).join('\n');

const lower = (s: string) => s.toLowerCase();

const postDoc = (type: 'post' | 'portfolio') => (post: Post): Doc => ({
  result: { type, post },
  date: post.date,
  id: post.wpId,
  title: lower(post.title),
  excerpt: lower(post.excerpt ?? ''),
  content: lower(withoutBlocks(post.content)),
});

function pageDocs(lang: Lang): Doc[] {
  const entries = new Map(readContent<PageEntry[]>('pages/manifest.json').map((e) => [e.wpId, e]));
  return readContent<PageInfo[]>('pages/info.json').flatMap((info) => {
    const e = entries.get(info.wpId);
    if (!e || info.lang !== lang) return [];
    // The home page's address is that of the site (Kyrgyz: "/").
    const url = e.name === 'home' && lang === 'ky' ? '/' : e.url;
    if (!servedPath(url)) return [];
    const page = readContent<BbPageFull>(`pages/${e.lang}/${e.name}.json`);
    return [
      {
        result: { type: 'page' as const, page: { ...info, url, text: page.text ?? '' } },
        date: info.date,
        id: info.wpId,
        title: lower(info.title),
        excerpt: lower(info.excerpt ?? ''),
        content: lower(page.text ?? nodesText(page.content)),
      },
    ];
  });
}

const docsOf = (lang: Lang, news: (lang: Lang) => Post[]) => [...news(lang).map(postDoc('post')), ...cases.ofLang(lang).map(postDoc('portfolio')), ...pageDocs(lang)];
const index = derived(() => new Map<Lang, Doc[]>());

/** WP_Query::parse_search(): "quoted phrases" and words, at most nine (more: the whole phrase). */
function terms(query: string): string[] {
  const found = [...query.matchAll(/"([^"]+)"|[^\s",+]+/g)].map((m) => (m[1] ?? m[0]).trim()).filter(Boolean);
  return found.length === 0 || found.length > 9 ? [query] : found;
}

/** WP_Query::parse_search_order(): smaller is better. */
function rank(d: Doc, phrase: string, words: string[]): number {
  if (words.length === 1) return d.title.includes(words[0]) ? 0 : 1;
  if (d.title.includes(phrase)) return 1;
  if (words.every((w) => d.title.includes(w))) return 2;
  if (words.some((w) => d.title.includes(w))) return 3;
  if (d.excerpt.includes(phrase)) return 4;
  return d.content.includes(phrase) ? 5 : 6;
}

export function search(lang: Lang, query: string, news?: typeof wordpressNews.ofLang): SearchResult[] {
  const phrase = lower(query).trim();
  let docs = news ? docsOf(lang, news) : index().get(lang);
  if (!docs) index().set(lang, (docs = docsOf(lang, postsOf)));
  const words = phrase ? terms(phrase) : [];
  return docs
    .filter((d) => words.every((w) => d.title.includes(w) || d.excerpt.includes(w) || d.content.includes(w)))
    .map((d) => ({ d, rank: phrase ? rank(d, phrase, words) : 0 }))
    .sort((a, b) => a.rank - b.rank || b.d.date.localeCompare(a.d.date) || b.d.id - a.d.id)
    .map(({ d }) => d.result);
}
