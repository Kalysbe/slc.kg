import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadPost, postEntries } from '@/content/posts/load';
import { attachment } from '@/components/bb/engine/media';
import { MEDIA_ID_BASE } from './mediaMapping';
import { CMS_ID_BASE, docToPost, isoToSiteDate, manifestOf, postToDoc, siteDateToIso, translationGroups, translationsByGroup, withUrl } from './newsMapping';
import type { Translations } from './postHead';

describe('site dates (Asia/Bishkek, UTC+6)', () => {
  it.each([
    ['2026-07-28 17:17:35', '2026-07-28T11:17:35.000Z'],
    ['2025-01-01 03:00:00', '2024-12-31T21:00:00.000Z'],
  ])('%s ↔ %s', (site, iso) => {
    expect(siteDateToIso(site)).toBe(iso);
    expect(isoToSiteDate(iso)).toBe(site);
  });
});

/**
 * What PostgreSQL does to a json field (jsonb): object keys come back sorted by length, then bytewise.
 * Applied to the document below, so key order lost in the database shows up here, without a database.
 */
function jsonbRoundTrip<T>(v: T): T {
  if (Array.isArray(v)) return v.map(jsonbRoundTrip) as T;
  if (v && typeof v === 'object') {
    const keys = Object.keys(v).sort((a, b) => Buffer.byteLength(a) - Buffer.byteLength(b) || Buffer.compare(Buffer.from(a), Buffer.from(b)));
    return Object.fromEntries(keys.map((k) => [k, jsonbRoundTrip((v as Record<string, unknown>)[k])])) as T;
  }
  return v;
}

// Moving the news into the CMS must not change a single byte the site renders from.
describe('every news post survives the trip through the CMS unchanged', () => {
  it.each(postEntries().map((e) => e.wpId))('post %i', (id) => {
    const post = loadPost(id)!;
    // Translations as the export finds them: the addresses WordPress printed as hreflang links.
    const { kir, en, ru } = post.head.meta.alternates;
    const translations = Object.fromEntries(Object.entries({ ky: kir, en, ru }).filter(([, v]) => v)) as Translations;
    const back = docToPost(jsonbRoundTrip(postToDoc(post, 'pll_x')), { translations, attachment: (n) => attachment(String(n)) });
    expect(JSON.stringify(back, null, 1)).toBe(JSON.stringify(post, null, 1));
  });

  it('rebuilds the manifest exactly', () => {
    const posts = postEntries().map((e) => loadPost(e.wpId)!);
    const fixtures = new Set(postEntries().filter((e) => e.fixture).map((e) => e.wpId));
    const file = fs.readFileSync(path.join(process.cwd(), 'src/content/posts/manifest.json'), 'utf8');
    expect(JSON.stringify(manifestOf(posts, fixtures), null, 1) + '\n').toBe(file.replace(/\r\n/g, '\n'));
  });
});

describe('posts created in the CMS', () => {
  const base = { title: 'Новая', lang: 'ru' as const, date: '2026-12-22T05:00:00.000Z', url: '/ru/2026/12/22/novaya/', content: 'Текст' };
  it('get an id above WordPress ids, the main category and a page header', () => {
    const post = docToPost({ ...base, id: 7 });
    expect(post.wpId).toBe(CMS_ID_BASE + 7);
    expect(post.categories.map((c) => c.name)).toEqual(['Новости']);
    expect(post.head.contentPrefix).toContain('<span>Новая</span>');
  });
  it('take the cover and photos from the media library', () => {
    const post = docToPost({ ...base, id: 7, thumbnail: 5, cover: 3, photos: [4, 5] });
    expect([post.thumbnail, post.gallery]).toEqual([MEDIA_ID_BASE + 3, [MEDIA_ID_BASE + 4, MEDIA_ID_BASE + 5]]);
  });
  it('get an address from the date (site time) and title when none is given', () => {
    const rest = { ...base, url: undefined };
    expect(withUrl({ ...rest, date: '2026-12-21T19:00:00.000Z' })).toMatchObject({ url: '/ru/2026/12/22/novaya/' });
    expect(withUrl({ ...rest, lang: 'ky', title: 'Өнүктүрөбүз, «жаңы» лизинг!' })).toMatchObject({ url: '/2026/12/22/onukturobuz-zhangy-lizing/' });
    expect(withUrl({ ...base, url: '/ru/keep/' }).url).toBe('/ru/keep/');
  });
  it('are linked with their language versions; two in one language are refused', () => {
    const ky = { ...base, lang: 'ky' as const, url: '/2026/12/22/zhany/', translationGroup: 'a' };
    const ru = { ...base, translationGroup: 'a' };
    expect(translationsByGroup([ky, ru, { ...base, url: '/ru/x/' }])).toEqual(new Map([['a', { ky: ky.url, ru: ru.url }]]));
    expect(() => translationsByGroup([ru, { ...ru, url: '/ru/y/' }])).toThrow(/two news/);
  });
});

it('reads Polylang translation groups', () => {
  const g = translationGroups([{ group: 'pll_a', description: 'a:3:{s:2:"ru";i:6745;s:2:"ky";i:6744;s:2:"en";i:6749;}' }]);
  expect([g.get(6745), g.get(6744), g.get(6749), g.get(1)]).toEqual(['pll_a', 'pll_a', 'pll_a', undefined]);
});
