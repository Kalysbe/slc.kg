// Where the flags of the language switcher lead. The content knows most translations. Some news and one page were
// never linked to theirs in WordPress, and news without a translation led to the home page of the other language.
import { listEntries } from '@/content/lists/load';
import { servedLists } from '@/content/lists/served';
import { servedPages } from '@/content/pages/served';
import { servedPosts } from '@/content/posts/served';
import { derived, pathKey } from '@/content/store';
import type { Lang } from '@/content/types';
import type { LangLink } from '@/components/site/BodyTail';

type Versions = Partial<Record<Lang, string>>;

/** Language versions of one text, by id. A link made in the admin panel comes first. */
const NEWS: number[][] = [
  [4361, 4358, 4363], // a significant event for the agro-industrial complex, 21.09.2025
  [5945, 5943, 5948], // dear partners and clients, 08.12.2025
  [6191, 6186, 6198], // equipment for Kojomkul, 02.02.2026
  [6232, 6227, 6239], // leasing terms for Sokuluk district, 05.02.2026
  [6251, 6260, 6256], // warning about fraud, 09.02.2026
  [6370, 6376, 6380], // memorandum with the Institute for Development Policy, 04.03.2026
];
/** Sustainable development. */
const PAGES = ['/туруктуу-өнүгүү/', '/ru/устойчивое-развитие/', '/en/sustainable-development/'];

const HOMES = new Set(['/', '/ru/', '/en/', '/ru/home/', '/en/home-english/']);

/** Only what is published now: a text taken off the site is not linked. */
const versionsByPath = derived(() => {
  const posts = servedPosts();
  const pages = servedPages();
  const groups = [
    ...NEWS.map((ids) => posts.filter((p) => ids.includes(p.wpId))),
    pages.filter((p) => PAGES.includes(pathKey(p.url))),
  ];
  return new Map(
    groups.flatMap((g) => {
      const versions: Versions = Object.fromEntries(g.map((e) => [e.lang, e.url]));
      return g.map((e) => [pathKey(e.url), versions] as const);
    }),
  );
});

/** Language versions of the text at `url` that the content itself does not know. */
export const knownVersions = (url: string): Versions | undefined => versionsByPath().get(pathKey(url));

/** News pages of each language, and the addresses that belong to the news: posts and their lists. */
const news = derived(() => {
  return {
    blogs: Object.fromEntries(listEntries().filter((e) => e.kind === 'blog' && e.page === 1).map((e) => [e.lang, e.url])) as Versions,
    paths: new Set([...servedPosts(), ...servedLists()].map((e) => pathKey(e.url))),
  };
});

/** `links` of the page at `url`; those leading to a home page get the translation, or the news in that language. */
export function switcherLinks(links: LangLink[], url: string): LangLink[] {
  const key = pathKey(url);
  const versions = versionsByPath().get(key);
  const { blogs, paths } = news();
  return links.map((l) => {
    if (l.current || !HOMES.has(pathKey(l.href))) return l;
    const lang = l.hreflang as Lang;
    return { ...l, href: versions?.[lang] ?? (paths.has(key) ? blogs[lang] : undefined) ?? l.href };
  });
}