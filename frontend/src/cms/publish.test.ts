import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cases } from '@/content/cases/load';
import type { ListEntry } from '@/content/lists/load';
import { postsOf, wordpressNews, type Post, type PostEntry } from '@/content/posts/load';
import { servedPostId } from '@/content/posts/served';
import { readBundled, readContent } from '@/content/store';
import { feedId } from '@/lib/feeds';
import { feedXml } from '@/lib/feedBodies';
import type { MediaDoc } from './mediaMapping';
import { postToDoc, type NewsDoc } from './newsMapping';
import type { Translations } from './postHead';
import { siteFiles, writeRelease, type SiteDocs } from './publish';
import { isEmptyRichText, mediaIdsOf, richTextToHtml } from './richText';

const none: SiteDocs = { news: [], projects: [], pages: [], suppliers: [], site: [], media: [], documents: [], map: [], mapDate: null, imported: { news: false, projects: false } };
const text = (t: string, format = 0) => ({ type: 'text', text: t, format, version: 1 });
const body = (...children: unknown[]) => ({ root: { type: 'root', children } });
const image: MediaDoc = {
  id: 3, alt: 'Экскаватор', filename: 'e.png', mimeType: 'image/png', width: 2000, height: 1000,
  sizes: { large: { filename: 'e-1280x640.png', width: 1280, height: 640 } },
};
const fresh: NewsDoc = {
  id: 7, title: 'Новая техника', lang: 'ru', date: '2026-12-22T05:00:00.000Z', url: '/ru/2026/12/22/novaya-tehnika/',
  body: body({ type: 'paragraph', children: [text('Первый абзац', 1)] }, { type: 'upload', relationTo: 'media', value: 3, fields: {} }),
  content: 'старый HTML', cover: 3, _status: 'published',
};

/** All WordPress articles as CMS documents, grouped as WordPress linked them. */
const imported = (posts: Post[]): NewsDoc[] =>
  posts.map((p) => {
    const { kir, en, ru } = p.head.meta.alternates;
    const versions = Object.fromEntries(Object.entries({ ky: kir, en, ru }).filter(([, v]) => v)) as Translations;
    return postToDoc(p, Object.values(versions).sort().join('|') || undefined);
  });
const all = (of: (lang: 'ky' | 'ru' | 'en') => Post[]) => (['ky', 'ru', 'en'] as const).flatMap(of);

const dirs: string[] = [];
afterEach(() => {
  vi.unstubAllEnvs();
  for (const d of dirs.splice(0)) if (path.basename(d).startsWith('slc-publish-')) fs.rmSync(d, { recursive: true, force: true });
});

describe('siteFiles', () => {
  it('publishes the imported news and projects exactly as they ship with the site', () => {
    const files = siteFiles({ ...none, news: imported(all(wordpressNews.ofLang)), projects: imported(all(cases.ofLang)), imported: { news: true, projects: true } });
    for (const p of all(wordpressNews.ofLang)) expect(files.get(`posts/${p.lang}/${p.wpId}.json`)).toEqual(p);
    for (const p of all(cases.ofLang)) expect(files.get(`cases/${p.lang}/${p.wpId}.json`)).toEqual(p);
    expect(files.get('cases/manifest.json')).toEqual(readBundled('cases/manifest.json'));
  });

  it('adds a new post to what WordPress had, with its month archive', () => {
    const files = siteFiles({ ...none, news: [fresh], media: [image] });
    const manifest = files.get('posts/manifest.json') as PostEntry[];
    expect(manifest[0]).toMatchObject({ wpId: 1_000_007, lang: 'ru', fixture: false });
    expect(manifest).toHaveLength(wordpressNews.entries().length + 1);
    const post = files.get('posts/ru/1000007.json') as Post;
    expect(post.content).toContain('<p><strong>Первый абзац</strong></p>');
    expect(post.content).toContain('src="/wp-content/uploads/cms/e-1280x640.png"');
    expect(post.content).not.toContain('старый');
    expect((files.get('lists/manifest.json') as ListEntry[]).some((l) => l.url === '/ru/2026/12/')).toBe(true);
  });

  it('drops deleted posts once the news are imported', () => {
    const [, ...rest] = imported(all(wordpressNews.ofLang));
    const files = siteFiles({ ...none, news: rest, imported: { news: true, projects: false } });
    expect(files.get('posts/manifest.json')).toHaveLength(rest.length);
    expect(files.get('cases/manifest.json')).toEqual(readBundled('cases/manifest.json'));
  });

  it('gives projects their own page header', () => {
    const files = siteFiles({ ...none, projects: [{ ...fresh, url: '/ru/cases/novaya-tehnika/' }], media: [image] });
    const { head, categories } = files.get('cases/ru/1000007.json') as Post;
    expect(categories).toEqual([]);
    expect(head.bodyClass).toContain('single-portfolio postid-1000007');
    expect(head.contentPrefix).not.toContain('btArticleDate');
    expect(head.jsonLd[0]).not.toContain('"Article"');
  });

  it('refuses two records at one address', () => {
    expect(() => siteFiles({ ...none, news: [fresh, { ...fresh, id: 8 }] })).toThrow(/занят/);
  });
});

describe('releases', () => {
  it('are read by the site at once, the newest three are kept', () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'slc-publish-'));
    dirs.push(root);
    vi.stubEnv('CMS_CONTENT_DIR', root);
    expect(servedPostId(fresh.url)).toBeUndefined();
    const files = siteFiles({ ...none, news: [fresh], media: [image] });
    for (let i = 1; i <= 5; i++) writeRelease(root, files, `2026122205000000${i}`);
    expect(servedPostId(fresh.url)).toBe(1_000_007);
    expect(postsOf('ru')[0].title).toBe('Новая техника');
    expect(readContent('search.json')).toEqual(readBundled('search.json'));
    expect(fs.readdirSync(path.join(root, 'releases'))).toEqual(['20261222050000003', '20261222050000004', '20261222050000005']);
    writeRelease(root, siteFiles(none), '20261222050000006');
    expect(servedPostId(fresh.url)).toBeUndefined();
  });
});

describe('RSS after a publication', () => {
  const feed = () => feedXml(feedId('/ru/feed/')!, 'https://slc.kg')!;
  it('shows new and edited posts, not deleted ones', () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'slc-publish-'));
    dirs.push(root);
    vi.stubEnv('CMS_CONTENT_DIR', root);
    const before = feed();
    const [edited, removed, ...rest] = imported(all(wordpressNews.ofLang).filter((p) => p.lang === 'ru'));
    const others = imported(all(wordpressNews.ofLang).filter((p) => p.lang !== 'ru'));
    const publish = (news: NewsDoc[], name: string) => writeRelease(root, siteFiles({ ...none, news, media: [image], imported: { news: true, projects: false } }), name);
    publish([edited, removed, ...rest, ...others], '20261222050000001');
    expect(feed()).toBe(before);
    expect(before).toContain(`?p=${removed.wpId}<`);
    publish([fresh, { ...edited, title: 'Исправленный заголовок' }, ...rest, ...others], '20261222050000002');
    expect(feed()).toContain('<title>Новая техника</title>');
    expect(feed()).toContain('<title>Исправленный заголовок</title>');
    expect(feed()).not.toContain(`?p=${removed.wpId}<`);
    expect(feed().match(/<item>/g)!.length).toBeLessThanOrEqual(10);
  });
});

describe('richTextToHtml', () => {
  it('escapes text and drops unsafe addresses', () => {
    const html = richTextToHtml(body({ type: 'paragraph', children: [text('<script>'), { type: 'link', fields: { url: 'javascript:alert(1)', linkType: 'custom' }, children: [text('x')] }] }) as never);
    expect(html).toContain('&lt;script&gt;');
    expect(html).not.toContain('javascript:');
  });
  it('knows an empty text and the images in it', () => {
    expect(isEmptyRichText(null)).toBe(true);
    expect(isEmptyRichText(body({ type: 'paragraph', children: [] }))).toBe(true);
    expect(isEmptyRichText(fresh.body)).toBe(false);
    expect(mediaIdsOf(fresh.body)).toEqual([3]);
  });
});
