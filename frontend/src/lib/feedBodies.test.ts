import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readBundled, readContent } from '@/content/store';
import type { Post, PostEntry } from '@/content/posts/load';
import type { ListEntry } from '@/content/lists/load';
import { GET, dynamicParams } from '@/app/bb-feed/[id]/route';
import { feedId, feedIds, feedLinks, feedPaths } from './feeds';
import { feedXml } from './feedBodies';

const SITE = 'https://slc.kg';
const exported = readBundled<Record<string, string>>('feedBodies.json');
const manifest = readBundled<PostEntry[]>('posts/manifest.json');
const lists = readBundled<ListEntry[]>('lists/manifest.json');
const template = readBundled<Post>('posts/ru/6745.json');
const disk = { stat: fs.statSync, read: fs.readFileSync, exists: fs.existsSync };
const root = path.resolve('feed-test-content');
const pointer = path.join(root, 'current.json');
let files = new Map<string, string>();
let revision = 0;

// Emulate publication in memory so tests exercise the real store without changing content files.
beforeEach(() => {
  files = new Map();
  revision++;
  vi.stubEnv('CMS_CONTENT_DIR', root);
  vi.spyOn(fs, 'statSync').mockImplementation((file, options) => String(file) === pointer ? { mtimeMs: revision, size: revision } as fs.Stats : disk.stat(file, options));
  vi.spyOn(fs, 'existsSync').mockImplementation((file) => files.has(String(file)) || disk.exists(file));
  vi.spyOn(fs, 'readFileSync').mockImplementation((file, options) => {
    if (String(file) === pointer) return JSON.stringify({ release: 'test' });
    return files.get(String(file)) ?? disk.read(file, options);
  });
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  readContent('posts/manifest.json');
});

const post = (wpId: number, changes: Partial<Post> = {}): Post => ({
  ...template, wpId, title: `CMS ${wpId}`, url: `/ru/2026/12/22/cms-${wpId}/`, date: '2026-12-22 10:00:00',
  content: 'CMS content.', excerpt: 'CMS excerpt.', categories: [], tags: [], ...changes,
});

function publish(posts: Post[], added: ListEntry[] = []) {
  const release = path.join(root, 'releases', 'test');
  files = new Map([
    [path.join(release, 'posts/manifest.json'), JSON.stringify([...posts.map((p) => ({ wpId: p.wpId, lang: p.lang, url: p.url, date: p.date, fixture: false })), ...manifest])],
    [path.join(release, 'lists/manifest.json'), JSON.stringify([...lists, ...added])],
    ...posts.map((p): [string, string] => [path.join(release, `posts/${p.lang}/${p.wpId}.json`), JSON.stringify(p)]),
  ]);
  revision++;
}

const xmlOf = (p: string) => feedXml(feedId(p)!, SITE)!;
const count = (xml: string) => (xml.match(/<item>/g) ?? []).length;
const titles = (xml: string) => [...xml.matchAll(/<item>\s*<title>([^<]*)<\/title>/g)].map((m) => m[1]);

describe('RSS bodies with published news', () => {
  it('without CMS posts every feed is byte-identical to the export', () => {
    for (const [p, xml] of Object.entries(exported)) expect(xmlOf(p), p).toBe(xml.replaceAll('{{SITE}}', SITE));
    expect(feedIds()).toHaveLength(Object.keys(exported).length);
  });

  it.each(['ky', 'ru', 'en'] as const)('%s: includes only that language, with site time converted to UTC', (lang) => {
    publish((['ky', 'ru', 'en'] as const).map((l, i) => post(9000 + i, { lang: l, title: `CMS ${l}`, date: '2027-01-01 02:03:04' })));
    const xml = xmlOf(`${lang === 'ky' ? '' : `/${lang}`}/feed/`);
    expect(titles(xml)[0]).toBe(`CMS ${lang}`);
    expect(titles(xml).filter((t) => t.startsWith('CMS '))).toEqual([`CMS ${lang}`]);
    expect(count(xml)).toBe(10);
    expect(xml).toContain('<pubDate>Thu, 31 Dec 2026 20:03:04 +0000</pubDate>');
    expect(xml).toContain('<lastBuildDate>Thu, 31 Dec 2026 20:03:04 +0000</lastBuildDate>');
  });

  it('merges by date and id, retaining exported items verbatim', () => {
    publish([post(9001, { title: 'Between exported dates', date: '2026-07-15 12:00:00' })]);
    const xml = xmlOf('/ru/feed/');
    expect(titles(xml)[0]).toBe('Развиваем зеленый лизинг вместе');
    expect(titles(xml)[1]).toBe('Between exported dates');
    expect(count(xml)).toBe(10);
    const first = /<item>[\s\S]*?<\/item>/.exec(exported['/ru/feed/'])![0];
    expect(xml).toContain(first.replaceAll('{{SITE}}', SITE));
    publish(Array.from({ length: 12 }, (_, i) => post(9100 + i)));
    expect(titles(xmlOf('/ru/feed/'))).toEqual(Array.from({ length: 10 }, (_, i) => `CMS ${9111 - i}`));
  });

  it('matches category and tag slugs with normalised encoding, keeping exported limits', () => {
    const tag = lists.find((e) => e.lang === 'ru' && e.kind === 'tag' && e.key !== '177')!;
    publish([post(9001, {
      categories: [{ id: 1, slug: 'NEWS', name: 'News', count: 1 }],
      tags: [{ id: 2, slug: decodeURIComponent(tag.key).toUpperCase(), name: 'Tag', count: 1 }],
    })]);
    for (const p of ['/ru/category/news/feed/', `${tag.url}feed/`]) {
      expect(titles(xmlOf(p))[0]).toBe('CMS 9001');
      expect(count(xmlOf(p))).toBe(count(exported[p]));
    }
    for (const p of ['/en/feed/', '/category/жанылыктар/feed/', '/ru/category/%d0%b1%d0%b5%d0%b7-%d1%80%d1%83%d0%b1%d1%80%d0%b8%d0%ba%d0%b8-ru/feed/']) {
      const canonical = feedPaths().find((s) => decodeURIComponent(s) === decodeURIComponent(p))!;
      expect(xmlOf(p)).toBe(exported[canonical].replaceAll('{{SITE}}', SITE));
    }
  });

  it('escapes XML text and attributes, and splits CDATA terminators', () => {
    publish([post(9001, {
      title: `A & <B> "C" 'D' ]]>`, url: '/ru/cms-9001/?a=1&b="two"',
      excerpt: '<b>literal & "quoted"</b>', content: '<p>Literal ]]> &amp; value</p>',
      categories: [{ id: 1, slug: 'news', name: 'Name ]]> & <tag>', count: 1 }],
    })]);
    const xml = xmlOf('/ru/feed/');
    expect(xml).toContain('<title>A &amp; &lt;B&gt; &quot;C&quot; &apos;D&apos; ]]&gt;</title>');
    expect(xml).toContain('<link>https://slc.kg/ru/cms-9001/?a=1&amp;b=&quot;two&quot;</link>');
    expect(xml).toContain('<category><![CDATA[Name ]]]]><![CDATA[> & <tag>]]></category>');
    expect(xml).toContain('<description><![CDATA[<p>&lt;b&gt;literal &amp; &quot;quoted&quot;&lt;/b&gt;</p>');
    const content = /<content:encoded>([\s\S]*?)<\/content:encoded>/.exec(xml)![1];
    expect([...content.matchAll(/<!\[CDATA\[([\s\S]*?)\]\]>/g)].map((m) => m[1]).join('')).toContain('Literal ]]> &amp; value');
  });

  it('removes characters forbidden in XML while retaining Unicode text', () => {
    publish([post(9001, { title: 'CMS\u0000\ud800 📰', content: '<p>Body\u0001\udfff 📰</p>' })]);
    const xml = xmlOf('/ru/feed/');
    expect(titles(xml)[0]).toBe('CMS 📰');
    expect(xml).toContain('<p>Body 📰</p>');
  });

  it('serves newly published term feeds and refreshes bodies and links without reimporting modules', async () => {
    const term = { ...lists.find((e) => e.lang === 'ru' && e.kind === 'category')!, id: 'cms-term', key: 'new-term', url: '/ru/category/new-term/', fixture: false, cms: true } as ListEntry;
    term.head = { ...term.head, meta: { ...term.head.meta, title: 'New & "special" - ОАО ГЛК' } };
    const p = post(9001, { categories: [{ id: 1, slug: term.key, name: 'New term', count: 1 }] });
    const originalIds = new Map(feedPaths().map((p) => [p, feedId(p)]));
    expect(feedId(`${term.url}feed/`)).toBeUndefined();
    expect(feedLinks(p.url)).toEqual([]);
    publish([p], [term]);
    const id = feedId(`${term.url}feed/`)!;
    expect(id).toBeDefined();
    expect(dynamicParams).toBe(true);
    expect(feedLinks(p.url)).toEqual(feedLinks('/ru/about-us/'));
    for (const [path, oldId] of originalIds) expect(feedId(path)).toBe(oldId);
    const response = await GET(new Request('https://slc.kg/'), { params: Promise.resolve({ id: String(id) }) });
    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toContain('application/rss+xml');
    const xml = await response.text();
    expect(xml).toContain('<title>New &amp; &quot;special&quot; - ОАО ГЛК</title>');
    expect(xml).toContain('href="https://slc.kg/ru/category/new-term/feed/"');
    expect(count(xml)).toBe(1);
    expect(titles(xml)).toEqual(['CMS 9001']);
    publish(Array.from({ length: 12 }, (_, i) => ({ ...p, wpId: 9100 + i, title: `Term ${i}` })), [term]);
    expect(count(xmlOf(`${term.url}feed/`))).toBe(10);
    publish([{ ...p, title: 'Updated after publication' }], [term]);
    expect(titles(xmlOf(`${term.url}feed/`))).toEqual(['Updated after publication']);
    publish([], [term]);
    expect(count(xmlOf(`${term.url}feed/`))).toBe(0);
    expect(xmlOf(`${term.url}feed/`)).not.toContain('<lastBuildDate></lastBuildDate>');
    publish([]);
    expect(feedId(`${term.url}feed/`)).toBeUndefined();
    expect(feedLinks(p.url)).toEqual([]);
    expect(xmlOf('/ru/feed/')).toBe(exported['/ru/feed/'].replaceAll('{{SITE}}', SITE));
  });

  it('leaves post comment, project and author feeds byte-identical with CMS news', () => {
    publish([post(9001)]);
    for (const [p, xml] of Object.entries(exported).filter(([p]) => /\d{4}|\/cases\/|\/author\//.test(p))) {
      expect(xmlOf(p), p).toBe(xml.replaceAll('{{SITE}}', SITE));
    }
  });

  it('rejects invalid ids and returns a 404 from the handler', async () => {
    for (const id of [-1, 0.5, NaN, Infinity, 1e9]) expect(feedXml(id, SITE)).toBeUndefined();
    for (const id of ['-1', '0.5', 'NaN', '1e9', '', 'invalid']) {
      expect((await GET(new Request('https://slc.kg/'), { params: Promise.resolve({ id }) })).status).toBe(404);
    }
  });
});
