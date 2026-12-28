// Server-only: the search page's head (exported template, src/content/search.json) filled with the query.
import type { BbPageFull } from '@/content/pages/load';
import type { Lang } from '@/content/types';
import { readContent } from '@/content/store';
import { search } from '@/lib/search';

type Head = BbPageFull['head'];
type Templates = Record<Lang, { head: Head; nothing: string }>;

const TOKEN = '{{QUERY}}';
const escapeHtml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#039;');

/** The query in a string: percent-encoded inside addresses, else as `text` writes it. */
const put = (s: string, query: string, text: (q: string) => string) =>
  s.replace(/(\?s=|\/search\/)\{\{QUERY\}\}/g, (_, p: string) => p + encodeURIComponent(query)).replaceAll(TOKEN, () => text(query));

function fill<T>(value: T, query: string): T {
  if (typeof value === 'string') return put(value, query, (q) => q) as T;
  if (Array.isArray(value)) return value.map((v) => fill(v, query)) as T;
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, fill(v, query)])) as T;
  return value;
}

export function searchPage(lang: Lang, query: string, page: number) {
  const { head, nothing } = readContent<Templates>('search.json')[lang];
  const results = search(lang, query);
  const found = results.length > (page - 1) * 10;
  return {
    results,
    nothing,
    head: {
      ...fill(head, query),
      bodyClass: found ? head.bodyClass.replace('search-no-results', 'search-results') : head.bodyClass,
      contentPrefix: head.contentPrefix && put(head.contentPrefix, query, escapeHtml),
      jsonLd: head.jsonLd.map((json) => put(json, query, (q) => JSON.stringify(q).slice(1, -1).replace(/</g, '\\u003c'))),
    } satisfies Head,
  };
}
