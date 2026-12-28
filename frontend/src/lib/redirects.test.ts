import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { servedPages } from '@/content/pages/served';
import { servedPosts } from '@/content/posts/served';
import { servedLists } from '@/content/lists/served';
import { servedCases } from '@/content/cases/served';
import { pathKey, readBundled, readContent } from '@/content/store';
import type { PostEntry } from '@/content/posts/load';
import type { ListEntry } from '@/content/lists/load';
import { legacyRedirect } from './redirects';

const lists = readBundled<ListEntry[]>('lists/manifest.json');
const blog = (lang: string) => lists.find((e) => e.lang === lang && e.kind === 'blog' && e.page === 1)!.url;
const homes = ['/', '/ru/home/', '/en/home-english/'];
const allServed = () => [...homes, ...[servedPages(), servedPosts(), servedLists(), servedCases()].flat().map((e) => e.url)];

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  readContent('posts/manifest.json');
});

describe('legacy redirects', () => {
  it.each([
    ['/ru/', '/ru/home/'], ['/en/', '/en/home-english/'], ['/ky/', '/'],
    ['/ky/главная-кыргызча/', '/'], ['/главная-кыргызча/', '/'],
    ['/KY/%D0%93%D0%9B%D0%90%D0%92%D0%9D%D0%90%D0%AF-%D0%9A%D0%AB%D0%A0%D0%93%D0%AB%D0%97%D0%A7%D0%90', '/'],
    ['/gos-lizing/', '/ru/gos-lizing/'], ['/faq/', '/ru/faq/'], ['/blog', '/ru/blog/'],
    ['/services/', '/ru/services/'], ['/ru/green-leasing/', '/en/green-leasing/'],
    ['/ru/жашыл-лизинг/', '/%d0%b6%d0%b0%d1%88%d1%8b%d0%bb-%d0%bb%d0%b8%d0%b7%d0%b8%d0%bd%d0%b3/'],
    ['/ky/жашыл-лизинг/', '/%d0%b6%d0%b0%d1%88%d1%8b%d0%bb-%d0%bb%d0%b8%d0%b7%d0%b8%d0%bd%d0%b3/'],
    ['/ky/gos-lizing/', '/ru/gos-lizing/'], ['/KY/FAQ%20%20/', '/ru/faq/'],
    ['/faq  ', '/ru/faq/'], ['/ky/байланыш/', '/%d0%b1%d0%b0%d0%b9%d0%bb%d0%b0%d0%bd%d1%8b%d1%88/'],
    ['/developing-green-leasing-together/', '/en/2026/07/28/developing-green-leasing-together/'],
  ])('%s -> %s', (input, expected) => expect(legacyRedirect(input)).toBe(expected));

  it.each(['ky', 'ru', 'en'] as const)('%s: redirects year archives and their pagination to the manifest blog index', (lang) => {
    const prefix = lang === 'ky' ? '' : `/${lang}`;
    for (const suffix of ['/2025/', '/2025', '/2025/page/2/', '/2026/page/10/']) {
      expect(legacyRedirect(prefix + suffix)).toBe(blog(lang));
    }
    expect(legacyRedirect('/ky/2025/page/2/')).toBe(blog('ky'));
  });

  it('uses served project URLs as well as pages, posts and lists', () => {
    const project = servedCases().find((e) => e.url.startsWith('/en/'))!;
    const slug = project.url.split('/').filter(Boolean).at(-1)!;
    const target = legacyRedirect(`/en/${slug}/`);
    expect(target).toBe(project.url);
  });

  it('returns only served local addresses, never the input itself', () => {
    const served = new Set(allServed());
    for (const url of allServed()) {
      const slug = url.split('/').filter(Boolean).at(-1);
      if (!slug) continue;
      for (const input of [url, `/${slug}/`, `/ky/${slug}/`, `/ru/${slug}/`, `/en/${slug}/`]) {
        const target = legacyRedirect(input);
        if (target === null) continue;
        expect(served.has(target), input).toBe(true);
        expect(target).not.toBe(input);
        expect(target).toMatch(/^\/(?!\/)/);
        expect(target).not.toMatch(/[\\?#]/);
      }
    }
    for (const input of homes.concat(['/ru/faq/', '/en/blogs/', '/ru/gos-lizing/'])) expect(legacyRedirect(input)).toBeNull();
  });

  it('sends posts, projects and categories without their language prefix, or with a wrong one, to the served address', () => {
    const deep = allServed().filter((url) => /^\/(?:(?:ru|en)\/)?(?:\d{4}\/\d{2}\/\d{2}|cases|category|tag)\/[^/]+\/$/.test(pathKey(url)));
    expect(deep.length).toBeGreaterThan(100);
    const served = new Set(allServed().map(pathKey));
    for (const url of deep) {
      const tail = url.replace(/^\/(?:ru|en)(?=\/)/, '');
      for (const input of [tail, `/ky${tail}`, `/ru${tail}`, `/en${tail}`]) {
        if (served.has(pathKey(input))) continue; // answered before the redirects are asked
        const target = legacyRedirect(input);
        expect(target, input).not.toBeNull();
        expect(pathKey(target!).replace(/^\/(?:ru|en)(?=\/)/, ''), input).toBe(pathKey(tail));
      }
    }
    for (const input of ['/2025/01/30/missing/', '/ky/cases/missing/', '/cases/', '/ky/2025/01/30/']) expect(legacyRedirect(input)).toBeNull();
  });

  it.each([
    '/', '/missing-slug/', '/ru/missing-slug/', '/foo/bar/', '/ru/2025/01/', '/2025/page/0/', '/2025/page/no/',
    '/%ZZ/', '/ru/%E0%A4%A/', '/ru/%', '/ru/foo%2Ffaq/', '//example.com/faq/', '/%2fexample.com/faq/',
    'https://example.com/faq/', 'https://slc.kg/faq/', 'faq', '/ru\\faq/', '/faq?next=//evil/', '/faq#fragment',
  ])('safely ignores %s', (input) => expect(legacyRedirect(input)).toBeNull());

  it('refreshes served slugs and language preference after publication without reimporting', () => {
    const disk = { stat: fs.statSync, read: fs.readFileSync, exists: fs.existsSync };
    const root = path.resolve('redirect-test-content');
    const pointer = path.join(root, 'current.json');
    const manifestFile = path.join(root, 'releases', 'test', 'posts', 'manifest.json');
    const original = readBundled<PostEntry[]>('posts/manifest.json');
    let revision = 1;
    let added: PostEntry[] = [];
    vi.stubEnv('CMS_CONTENT_DIR', root);
    vi.spyOn(fs, 'statSync').mockImplementation((file, options) => String(file) === pointer ? { mtimeMs: revision, size: revision } as fs.Stats : disk.stat(file, options));
    vi.spyOn(fs, 'existsSync').mockImplementation((file) => String(file) === manifestFile || disk.exists(file));
    vi.spyOn(fs, 'readFileSync').mockImplementation((file, options) => {
      if (String(file) === pointer) return JSON.stringify({ release: 'test' });
      if (String(file) === manifestFile) return JSON.stringify([...added, ...original]);
      return disk.read(file, options);
    });
    expect(legacyRedirect('/cms-shared/')).toBeNull();
    added = (['ky', 'ru', 'en'] as const).map((lang, i) => ({
      wpId: 9000 + i, lang, url: `${lang === 'ky' ? '' : `/${lang}`}/2026/12/22/cms-shared/`, date: '2026-12-22 10:00:00', fixture: false,
    }));
    revision++;
    expect(legacyRedirect('/cms-shared/')).toBe(added[0].url);
    expect(legacyRedirect('/ky/cms-shared/')).toBe(added[0].url);
    expect(legacyRedirect('/ru/cms-shared/')).toBe(added[1].url);
    expect(legacyRedirect('/en/cms-shared/')).toBe(added[2].url);
    added = added.filter((e) => e.lang !== 'ky');
    revision++;
    expect(legacyRedirect('/cms-shared/')).toBe(added[0].url);
    added = [{ ...added[1], url: '/en/2026/12/22/cms-renamed/' }];
    revision++;
    expect(legacyRedirect('/cms-shared/')).toBeNull();
    expect(legacyRedirect('/cms-renamed/')).toBe(added[0].url);
    expect(pathKey(legacyRedirect('/CMS-RENAMED')!)).toBe(pathKey(added[0].url));
    added = [
      { ...added[0], url: '//evil.example/unsafe/' },
      { ...added[0], url: 'https://evil.example/absolute/' },
      { ...added[0], url: '/\\evil.example/backslash/' },
    ];
    revision++;
    for (const slug of ['unsafe', 'absolute', 'backslash']) expect(legacyRedirect(`/${slug}/`)).toBeNull();
  });
});
