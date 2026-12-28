import sitemaps from '@/content/sitemaps.json';
import { servedPageId } from '@/content/pages/served';
import { servedPostId, servedPosts } from '@/content/posts/served';
import { servedListId } from '@/content/lists/served';
import { servedCaseId } from '@/content/cases/served';
import { derived } from '@/content/store';

/**
 * Yoast SEO's sitemaps and robots.txt, exported by scripts/legacy/export-sitemaps.mjs, for running without
 * WordPress. Entries Next.js cannot serve (forms, map plugin pages, author archive, …) are left out so
 * search engines are not sent to 404 pages; a sitemap left empty is dropped from the index.
 */
const { files, robots } = sitemaps as { files: Record<string, string>; robots: string };

const HOMES = new Set(['/', '/ru/home/', '/en/home-english/']);

export const servedPath = (pathname: string) =>
  HOMES.has(pathname) ||
  [servedPageId, servedPostId, servedListId, servedCaseId].some((served) => served(pathname) !== undefined);

/** Path of a {{SITE}}-based address, or null for another site. */
const sitePath = (loc: string) => (loc.startsWith('{{SITE}}/') ? loc.slice('{{SITE}}'.length) : null);

/** Posts written in the CMS since the export. */
const cmsPosts = (xml: string) =>
  servedPosts()
    .filter((e) => !e.fixture && !xml.includes(`<loc>{{SITE}}${e.url}</loc>`))
    .map((e) => `\t<url>\n\t\t<loc>{{SITE}}${e.url}</loc>\n\t\t<lastmod>${e.date.replace(' ', 'T')}+06:00</lastmod>\n\t</url>\n`)
    .join('');

function filtered(name: string): string | undefined {
  const xml = files[name];
  if (xml === undefined) return undefined;
  if (name === 'sitemap_index') {
    return xml.replace(/\t<sitemap>\s*<loc>\{\{SITE\}\}\/([\w-]+)\.xml<\/loc>[\s\S]*?<\/sitemap>\n/g, (block, sub) =>
      urlCount(filtered(sub)) > 0 ? block : '',
    );
  }
  const kept = xml.replace(/\t<url>\s*<loc>([^<]*)<\/loc>[\s\S]*?<\/url>\n/g, (block, loc) => {
    const p = sitePath(loc);
    return p !== null && servedPath(p) ? block : '';
  });
  return name === 'post-sitemap' ? kept.replace('</urlset>', `${cmsPosts(xml)}</urlset>`) : kept;
}

const urlCount = (xml: string | undefined) => (xml?.match(/<url>/g) ?? []).length;

const fill = (s: string, site: string) => s.replaceAll('{{SITE}}', site).replaceAll('{{HOST}}', new URL(site).host);

export const sitemapNames = derived(() => Object.keys(files).filter((name) => name === 'sitemap_index' || urlCount(filtered(name)) > 0));

export function sitemapXml(name: string, site: string): string | undefined {
  if (!sitemapNames().includes(name)) return undefined;
  return fill(filtered(name)!, site);
}

export const robotsTxt = (site: string) => fill(robots, site);
