import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadPost, postEntries } from '@/content/posts/load';
import { CMS_ID_BASE, docToPost, isoToSiteDate, manifestOf, postToDoc, siteDateToIso, translationGroups } from './newsMapping';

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
  it.each(postEntries.map((e) => e.wpId))('post %i', (id) => {
    const post = loadPost(id)!;
    const back = docToPost(jsonbRoundTrip(postToDoc(post, 'pll_x')));
    expect(JSON.stringify(back, null, 1)).toBe(JSON.stringify(post, null, 1));
  });

  it('rebuilds the manifest exactly', () => {
    const posts = postEntries.map((e) => loadPost(e.wpId)!);
    const fixtures = new Set(postEntries.filter((e) => e.fixture).map((e) => e.wpId));
    const file = fs.readFileSync(path.join(process.cwd(), 'src/content/posts/manifest.json'), 'utf8');
    expect(JSON.stringify(manifestOf(posts, fixtures), null, 1) + '\n').toBe(file.replace(/\r\n/g, '\n'));
  });
});

describe('posts created in the CMS', () => {
  const base = { title: 'Новая', lang: 'ru' as const, date: '2026-12-22T05:00:00.000Z', url: '/ru/2026/12/22/novaya/', content: 'Текст' };
  it('get an id above WordPress ids', () => {
    expect(docToPost({ ...base, id: 7, head: '{"contentPrefix":""}' }).wpId).toBe(CMS_ID_BASE + 7);
  });
  it('cannot be exported without page header data yet', () => {
    expect(() => docToPost({ ...base, id: 7 })).toThrow(/head/);
  });
});

it('reads Polylang translation groups', () => {
  const g = translationGroups([{ group: 'pll_a', description: 'a:3:{s:2:"ru";i:6745;s:2:"ky";i:6744;s:2:"en";i:6749;}' }]);
  expect([g.get(6745), g.get(6744), g.get(6749), g.get(1)]).toEqual(['pll_a', 'pll_a', 'pll_a', undefined]);
});
