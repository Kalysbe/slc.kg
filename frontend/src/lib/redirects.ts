import { servedPages } from '@/content/pages/served';
import { servedPosts } from '@/content/posts/served';
import { servedLists } from '@/content/lists/served';
import { servedCases } from '@/content/cases/served';
import type { ListEntry } from '@/content/lists/load';
import type { Lang } from '@/content/types';
import { derived, pathKey, readContent } from '@/content/store';

const key = (pathname: string) => pathKey(pathname).replace(/\s+\/$/u, '/');
const localPath = (p: string) => /^\/(?!\/)/.test(p) && !/[\\?#\u0000-\u0020\u007f]/.test(p);
const language = (p: string): Lang => (/^\/(ru|en)\//.exec(key(p))?.[1] ?? 'ky') as Lang;
const homes: Record<Lang, string> = { ky: '/', ru: '/ru/home/', en: '/en/home-english/' };

const destinations = derived(() => {
  // Home routes are served directly, rather than through the manifest rewrites.
  const entries = [...Object.values(homes).map((url) => ({ url })), ...servedPages(), ...servedPosts(), ...servedLists(), ...servedCases()]
    .filter((e) => localPath(e.url) && localPath(key(e.url)));
  const served = new Set(entries.map((e) => key(e.url)));
  const slugs = new Map<string, { url: string; lang: Lang }[]>();
  for (const { url } of entries) {
    const slug = key(url).split('/').at(-2)!;
    const matches = slugs.get(slug) ?? [];
    matches.push({ url, lang: language(url) });
    slugs.set(slug, matches);
  }
  const blogs = new Map(readContent<ListEntry[]>('lists/manifest.json')
    .filter((e) => e.kind === 'blog' && e.page === 1 && served.has(key(e.url)))
    .map((e) => [e.lang, e.url]));
  return { served, slugs, blogs };
});

/** A served canonical address for an old URL, called only after the served-route checks. */
export function legacyRedirect(pathname: string): string | null {
  const normalized = key(pathname);
  if (!localPath(normalized)) return null;
  const { served, slugs, blogs } = destinations();
  const target = (url: string | undefined) => url && localPath(url) && served.has(key(url)) && url !== pathname ? url : null;
  const lang = language(normalized);
  if (/^\/(ru|en|ky)\/$/.test(normalized)) return target(homes[lang]);
  if (normalized === '/главная-кыргызча/' || normalized === '/ky/главная-кыргызча/') return target(homes.ky);
  if (/^\/(?:(?:ru|en|ky)\/)?\d{4}(?:\/page\/[1-9]\d*)?\/$/.test(normalized)) return target(blogs.get(lang));
  const match = /^\/(?:(?:ru|en|ky)\/)?([^/]+)\/$/.exec(normalized);
  if (!match) return null;
  const candidates = slugs.get(match[1]) ?? [];
  for (const preferred of new Set([lang, 'ky', 'ru', 'en'])) {
    const candidate = candidates.find((e) => e.lang === preferred);
    if (candidate) return target(candidate.url);
  }
  return null;
}
