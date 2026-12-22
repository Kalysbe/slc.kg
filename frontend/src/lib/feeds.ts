import { postEntries } from '@/content/posts/load';
import type { ListEntry } from '@/content/lists/load';
import { derived, pathIndex, pathKey, readContent } from '@/content/store';

/**
 * WordPress' RSS feeds, exported by scripts/legacy/export-feeds.mjs: the feed links of each page's <head>
 * and the paths of the feeds served without WordPress (bodies: src/lib/feedBodies.ts, src/app/bb-feed).
 */
type FeedLink = { title: string; href: string };
type FeedData = { links: Record<string, FeedLink[]>; paths: string[] };

const linkEntries = derived(() => {
  const { links } = readContent<FeedData>('feeds.json');
  const entries = Object.entries(links).map(([url, links]) => ({ url, links }));
  const known = new Set(entries.map((e) => pathKey(e.url)));
  for (const post of postEntries().filter((e) => !e.fixture && !known.has(pathKey(e.url)))) {
    const prefix = post.lang === 'ky' ? '' : `/${post.lang}`;
    // Share the language's site links; post-specific comment feeds do not exist in the CMS.
    const shared = Object.values(links).find((ls) => ls.some((l) => l.href === `${prefix}/feed/`));
    entries.push({ url: post.url, links: shared?.filter((l) => l.href === `${prefix}/feed/` || l.href === `${prefix}/comments/feed/`) ?? [] });
  }
  return entries;
});

const linksByPath = pathIndex(linkEntries, (e) => e.links);
export const feedLinks = (pathname: string): FeedLink[] => linksByPath(pathname) ?? [];

export const feedPaths = derived(() => {
  const paths = [...readContent<FeedData>('feeds.json').paths].sort();
  const known = new Set(paths.map(pathKey));
  const added = readContent<ListEntry[]>('lists/manifest.json')
    .filter((e) => e.cms && e.page === 1 && (e.kind === 'category' || e.kind === 'tag'))
    .map((e) => `${e.url.replace(/\/?$/, '/')}feed/`)
    .filter((p) => {
      const key = pathKey(p);
      if (known.has(key)) return false;
      known.add(key);
      return true;
    });
  // Appending keeps every exported feed's numeric id unchanged after publication.
  return [...paths, ...added.sort()];
});
const idByPath = pathIndex(() => feedPaths().map((url, id) => ({ url, id })), (e) => e.id);
export const feedIds = () => feedPaths().map((_, i) => i);
export const feedId = (pathname: string): number | undefined => idByPath(pathname);
