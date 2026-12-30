import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { boldBuilderNormalization, normalizeHtml, normalizedHtml, type NormalizeOptions } from '@/test/html';
import { wordpressNews } from '@/content/posts/load';
import { search, type SearchResult } from '@/lib/search';
import { searchRequest } from '@/lib/searchRequest';
import { searchPage } from '@/legacy/searchPage';
import { MOVED } from '@/test/movedPages';
import { SearchHolder } from './SearchResults';
import templates from '@/content/search.json';

const FIXTURES = path.resolve(import.meta.dirname, '../../test/fixtures/search');
const WORD = { ky: 'лизинг', ru: 'лизинг', en: 'leasing' };

const normalization: NormalizeOptions = {
  ...boldBuilderNormalization,
  dropElement: (attrs) => boldBuilderNormalization.dropElement!(attrs) || attrs.some((a) => a.name === 'class' && a.value === 'btSidebar'),
};

/** The results as WordPress had them, with the pages that were moved to their own language back under Russian. */
function wordpressResults(lang: 'ky' | 'ru' | 'en', word: string): SearchResult[] {
  const moved = (r: SearchResult) => (r.type === 'page' ? MOVED.find((m) => m.wpId === r.page.wpId) : undefined);
  const results = search(lang, word, wordpressNews.ofLang).filter((r) => !moved(r));
  if (lang !== 'ru') return results;
  const about = (r: SearchResult) => (r.type === 'page' ? r.page : r.post);
  const inTitle = (r: SearchResult) => about(r).title.toLowerCase().includes(word);
  for (const other of ['ky', 'en'] as const) {
    for (const r of search(other, word, wordpressNews.ofLang)) {
      const was = moved(r)?.was;
      if (!was || r.type !== 'page') continue;
      const old: SearchResult = { type: 'page', page: { ...r.page, lang: 'ru', url: was } };
      const after = results.findIndex((x) => (inTitle(x) === inTitle(old) ? about(x).date < about(old).date : inTitle(old)));
      results.splice(after < 0 ? results.length : after, 0, old);
    }
  }
  return results;
}

describe('search', () => {
  it.each((['ky', 'ru', 'en'] as const).flatMap((lang) => [1, 2].map((page) => ({ lang, page }))))('$lang page $page matches WordPress', ({ lang, page }) => {
    const results = wordpressResults(lang, WORD[lang]);
    const actual = normalizedHtml(<SearchHolder results={results} query={WORD[lang]} page={page} lang={lang} nothing={templates[lang].nothing} allPosts={[]} />, normalization).trim();
    const snapshot = fs.readFileSync(path.join(FIXTURES, `${lang}-${page}.html`), 'utf8').replace(/<!--[\s\S]*?-->/g, '');
    const expected = normalizeHtml(`<div class="btContent">${snapshot}</div>`, normalization).trim();
    if (process.env.LIST_DUMP && actual !== expected) {
      fs.writeFileSync(path.join(process.env.LIST_DUMP, `s-${lang}-${page}-a.html`), actual.replace(/></g, '>\n<'));
      fs.writeFileSync(path.join(process.env.LIST_DUMP, `s-${lang}-${page}-e.html`), expected.replace(/></g, '>\n<'));
    }
    expect(actual).toBe(expected);
  });

  it('finds each version of a page in its own language', () => {
    const found = (lang: 'ky' | 'ru' | 'en', word: string) => search(lang, word).flatMap((r) => (r.type === 'page' ? [r.page.url] : []));
    for (const m of MOVED) {
      const word = m.lang === 'ky' ? 'жашыл лизинг' : 'green leasing';
      expect(found(m.lang, word)).toContain(m.url);
      expect(found('ru', word)).not.toContain(m.url);
    }
  });

  it('finds nothing for an unknown word, every word must match', () => {
    expect(search('ru', 'qqqzzz')).toEqual([]);
    expect(search('ru', 'лизинг qqqzzz')).toEqual([]);
    expect(search('ru', 'лизинг компания').length).toBeGreaterThan(0);
  });

  it('puts the query into the page escaped', () => {
    const evil = `"><script>alert(1)</script>'`;
    const { head, results } = searchPage('ru', evil, 1);
    expect(results).toEqual([]);
    expect(head.contentPrefix).not.toContain('<script');
    expect(head.jsonLd.join('')).not.toContain('<script');
    for (const json of head.jsonLd) expect(() => JSON.parse(json)).not.toThrow();
    expect(head.meta.title).toBe(`Вы искали ${evil} - ОАО ГЛК`);
    expect(head.langLinks.every((l) => !l.href.includes('<'))).toBe(true);
    const html = normalizedHtml(<SearchHolder results={[]} query={evil} page={1} lang="ru" nothing={templates.ru.nothing} allPosts={[]} />, normalization);
    expect(html).not.toContain('<script');
  });

  it.each([
    ['/', '?s=a', { lang: 'ky', page: 1, query: 'a' }],
    ['/ru/', '?s=%D0%B0+%D0%B1', { lang: 'ru', page: 1, query: 'а б' }],
    ['/ru/home/', '?s=', { lang: 'ru', page: 1, query: '' }],
    ['/en/page/3/', '?s=x', { lang: 'en', page: 3, query: 'x' }],
    ['/ru/services/', '?s=x', null],
    ['/ru/', '', null],
  ])('%s%s', (p, q, expected) => expect(searchRequest(p, new URLSearchParams(q))).toEqual(expected));
});
