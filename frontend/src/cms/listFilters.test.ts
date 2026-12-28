import type { Payload, TypedUser } from 'payload';
import { describe, expect, it } from 'vitest';
import { conditionsOf } from './listConditions';
import { filterGroups, hasFilters, listHref } from './listFilters';
import { versionsByStory } from './storyVersions';

const DOCS = [
  { lang: 'ru', _status: 'published' }, { lang: 'ru', _status: 'draft' }, { lang: 'ky', _status: 'published' },
];
const payload = {
  find: async ({ where }: { where: { and: Record<string, { equals: string }>[] } }) => ({
    totalDocs: DOCS.filter((d) => where.and.every((w) => Object.entries(w).every(([k, v]) => d[k as 'lang'] === v.equals))).length,
  }),
} as unknown as Payload;
const groups = (params: Record<string, string>) => filterGroups(payload, {} as TypedUser, 'news', 'ru', params);
const RU = { 'where[or][0][and][0][lang][equals]': 'ru' };
const query = (href: string) => Object.fromEntries(new URL(href, 'http://x').searchParams);

describe('list switches', () => {
  it('are for sections with languages', () => {
    expect(['news', 'projects', 'pages', 'media', 'users'].filter(hasFilters)).toEqual(['news', 'projects', 'pages']);
  });

  it('count what a click will show and mark the present choice', async () => {
    const [lang, state] = await groups(RU);
    expect(lang.tabs.map((t) => [t.label, t.count, t.active])).toEqual([['Все', 3, false], ['Кыргызча', 1, false], ['Русский', 2, true], ['English', 0, false]]);
    expect(state.tabs.map((t) => [t.label, t.count, t.active])).toEqual([['Все', 2, true], ['Опубликовано', 1, false], ['Черновики', 1, false]]);
  });

  it('combine, and keep the search and filters of other fields', async () => {
    const params = { ...RU, 'where[or][0][and][1][title][like]': 'лизинг', search: 'техника' };
    const [lang, state] = await groups(params);
    expect(query(state.tabs[2].href)).toEqual({ ...params, 'where[or][0][and][2][_status][equals]': 'draft' });
    expect(query(lang.tabs[0].href)).toEqual({ 'where[or][0][and][0][title][like]': 'лизинг', search: 'техника' });
    expect(state.tabs[2].count).toBeUndefined();
  });

  it('do not guess at filters joined by "or"', async () => {
    const params = { ...RU, 'where[or][1][and][0][lang][equals]': 'ky' };
    expect(conditionsOf(params)).toBeNull();
    expect((await groups(params)).flatMap((g) => g.tabs).some((t) => t.active)).toBe(false);
  });

  it('lead to the plain list without conditions', () => {
    expect(listHref('news', [])).toBe('/admin/collections/news');
  });
});

it('joins the language versions of a story', () => {
  const stories = versionsByStory([
    { id: 1, lang: 'en', translationGroup: 'a' }, { id: 2, lang: 'ky', translationGroup: 'a' },
    { id: 3, lang: 'ru', translationGroup: 'b' }, { id: 4, lang: 'ru', translationGroup: null }, { id: 5, translationGroup: 'a' },
  ]);
  expect([...stories]).toEqual([['a', { en: 1, ky: 2 }], ['b', { ru: 3 }]]);
});
