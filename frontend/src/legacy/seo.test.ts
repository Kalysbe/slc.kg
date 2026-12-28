import { describe, expect, it } from 'vitest';
import { homePage, type BbPage } from '@/content/pages';
import { servedPages } from '@/content/pages/served';
import { servedPage } from '@/content/pages/load';
import { servedPosts } from '@/content/posts/served';
import { loadPost } from '@/content/posts/load';
import { siteHeader } from '@/content/header';
import { servedPath, sitemapNames, sitemapXml } from '@/lib/sitemap';
import { isUnderDevelopment } from '@/components/site/UnderDevelopment';
import { liveHead } from './liveLinks';
import { legacyMetadata } from './metadata';
import { pageDescription } from './metaFallback';
import { directHeader, seoJsonLd, seoTitle, withMainHeading } from './seo';

const pages = servedPages().map((e) => servedPage(e.wpId)!.page);
const metaOf = (p: (typeof pages)[number]) => legacyMetadata(liveHead(p.head).meta, pageDescription(p), isUnderDevelopment(p));
const post = (id: number) => loadPost(id)!;

describe('titles', () => {
  it('end with the name in the language of the page', () => {
    expect(seoTitle('Auction - ОАО ГЛК', '/en/auction/')).toBe('Auction - State Leasing Company');
    expect(seoTitle('Аукцион - ОАО ГЛК', 'https://slc.kg/аукцион-2/')).toBe('Аукцион - МЛК ААК');
    expect(seoTitle('Аукцион - ОАО ГЛК', '/ru/аукцион/')).toBe('Аукцион - ОАО ГЛК');
  });
  it('of the home pages say what the site is; one written by hand stays', () => {
    expect(seoTitle('Главная - ОАО ГЛК', 'https://slc.kg/ru/home/')).toMatch(/^Государственная лизинговая компания/);
    expect(seoTitle('Своё название', '/ru/home/')).toBe('Своё название');
  });
});

it('every page for search engines has a description', () => {
  for (const p of pages) {
    const m = metaOf(p);
    if (!String(m.robots).includes('noindex')) expect(m.description, p.url).toBeTruthy();
  }
});

it('language versions name each other, and the Kyrgyz one is the default', () => {
  for (const ids of [[5945, 5943, 5948], [4361, 4358, 4363]]) {
  const languages = ids.map((id) => legacyMetadata(post(id).head.meta).alternates!.languages!);
  for (const l of languages) {
    expect(Object.keys(l).sort()).toEqual(['en', 'ky', 'ru', 'x-default']);
    expect(l).toEqual(languages[0]);
  }
  }
  for (const e of servedPosts()) {
    expect(Object.keys(legacyMetadata(post(e.wpId).head.meta).alternates!.languages!).length, e.url).not.toBe(1);
  }
});

it('empty pages, repeats and the footer block are for no search engine, nor in the sitemap', () => {
  const hidden = pages.filter((p) => metaOf(p).robots === 'noindex, follow').map((p) => decodeURI(p.url));
  expect(hidden).toContain('/буюм/');
  expect(hidden.length).toBeLessThanOrEqual(7);
  const listed = sitemapNames().flatMap((n) => [...sitemapXml(n, 'https://slc.kg')!.matchAll(/<url>\s*<loc>https:\/\/slc\.kg([^<]*)/g)].map((m) => decodeURI(m[1])));
  for (const url of [...hidden, '/ru/category/news/', '/ru/tag/177/']) expect(listed, url).not.toContain(url);
  expect(listed).toContain('/ru/blog/');
});

it('structured data: one organisation, nothing on the test address, no WordPress users', () => {
  for (const json of [...pages.slice(0, 20), post(5943)].flatMap((p) => p.head.jsonLd)) {
    const out = seoJsonLd(json, 'ru');
    expect(out).not.toMatch(/quantex|gravatar|"Person"/);
    const graph = JSON.parse(out)['@graph'] as Record<string, unknown>[];
    expect(graph.find((n) => n['@type'] === 'Organization')).toMatchObject({ '@id': 'https://slc.kg/#organization', name: 'ОАО «Государственная лизинговая компания»' });
  }
  expect(seoJsonLd('not json', 'ru')).toBe('not json');
});

it('the first headline becomes the only <h1>; the content read from disk is not changed', () => {
  const count = (p: BbPage) => (JSON.stringify(p.content).match(/"html_tag":"h1"/g) ?? []).length;
  for (const lang of ['ky', 'ru', 'en'] as const) {
    expect(count(withMainHeading(homePage(lang)))).toBe(1);
    expect(count(homePage(lang))).toBe(0);
  }
});

it('the Kyrgyz menu leads straight to pages, not to redirects', () => {
  const hrefs = JSON.stringify(directHeader(siteHeader('ky')).menu).match(/"href":"\/[^"]*/g)!.map((h) => h.slice(8));
  expect(hrefs.length).toBeGreaterThan(10);
  for (const href of hrefs) expect(servedPath(href), href).toBe(true);
});
