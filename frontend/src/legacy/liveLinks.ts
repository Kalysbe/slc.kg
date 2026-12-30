// WordPress had an empty page set as the Russian and English "home": breadcrumbs, search engine data and the
// language switcher of the exported pages link to it. On the way to the browser those links get the real home pages.
// The exported content itself stays as it was (tests compare it with WordPress).
import type { BbPageFull } from '@/content/pages/load';
import { pathKey } from '@/content/store';

type Head = BbPageFull['head'];

const HOMES: [string, string][] = [
  ['/ru/%d1%83%d1%81%d1%82%d0%be%d0%b9%d1%87%d0%b8%d0%b2%d0%b0%d1%8f-%d1%80%d0%b0%d0%b7%d0%b2%d0%b8%d1%82%d0%b8%d1%8f-%d1%80%d1%83%d1%81%d1%81%d0%ba%d0%b8%d0%b9/', '/ru/home/'],
  ['/en/%d1%83%d1%81%d1%82%d0%be%d0%b9%d1%87%d0%b8%d0%b2%d0%b0%d1%8f-%d1%80%d0%b0%d0%b7%d0%b2%d0%b8%d1%82%d0%b8%d1%8f-english/', '/en/home-english/'],
];
const EMPTY = new Set(HOMES.map(([from]) => pathKey(from)));
/** The Russian "footer" page is a building block of WordPress, not a page of the site. */
const NOT_A_PAGE = '/ru/footer/';

/** RSS texts have the address without its last slash. */
export const liveHomeLinks = (s: string): string => HOMES.reduce((text, [from, to]) => text.replaceAll(from, to).replaceAll(from.slice(0, -1), to), s);

export function liveHead(head: Head): Head {
  // The empty pages (and their Kyrgyz version) keep their own addresses.
  if (EMPTY.has(pathKey(head.meta.canonical)) || Object.values(head.meta.alternates).some((href) => EMPTY.has(pathKey(href)))) return head;
  return {
    ...head,
    contentPrefix: head.contentPrefix && liveHomeLinks(head.contentPrefix),
    jsonLd: head.jsonLd.map(liveHomeLinks),
    langLinks: head.langLinks.map((l) => ({ ...l, href: l.href === NOT_A_PAGE ? '/ru/home/' : liveHomeLinks(l.href) })),
    meta: { ...head.meta, alternates: Object.fromEntries(Object.entries(head.meta.alternates).filter(([, href]) => href !== NOT_A_PAGE)) },
  };
}
