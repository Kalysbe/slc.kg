/**
 * Pages that are deliberately not where WordPress had them: the Kyrgyz and English "green leasing" were filed under
 * Russian. The snapshots of WordPress in the tests still show the old addresses.
 */
export const MOVED = [
  { wpId: 6030, lang: 'ky', was: '/ru/%d0%b6%d0%b0%d1%88%d1%8b%d0%bb-%d0%bb%d0%b8%d0%b7%d0%b8%d0%bd%d0%b3/', url: '/%d0%b6%d0%b0%d1%88%d1%8b%d0%bb-%d0%bb%d0%b8%d0%b7%d0%b8%d0%bd%d0%b3/' },
  { wpId: 6036, lang: 'en', was: '/ru/green-leasing/', url: '/en/green-leasing/' },
] as const;

/** A WordPress snapshot with the links as they are now. */
export const withMovedLinks = (html: string) => MOVED.reduce((s, p) => s.replaceAll(`href="${p.was}"`, `href="${p.url}"`), html);
