import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { boldBuilderNormalization, normalizeHtml, normalizedHtml, type NormalizeOptions } from '@/test/html';
import { wordpressNews } from '@/content/posts/load';
import { search } from '@/lib/search';
import { searchRequest } from '@/lib/searchRequest';
import { searchPage } from '@/legacy/searchPage';
import { SearchHolder } from './SearchResults';
import templates from '@/content/search.json';

const FIXTURES = path.resolve(import.meta.dirname, '../../test/fixtures/search');
const WORD = { ky: 'лизинг', ru: 'лизинг', en: 'leasing' };

const normalization: NormalizeOptions = {
  ...boldBuilderNormalization,
  dropElement: (attrs) => boldBuilderNormalization.dropElement!(attrs) || attrs.some((a) => a.name === 'class' && a.value === 'btSidebar'),
};

describe('search', () => {
  it.each((['ky', 'ru', 'en'] as const).flatMap((lang) => [1, 2].map((page) => ({ lang, page }))))('$lang page $page matches WordPress', ({ lang, page }) => {
    const results = search(lang, WORD[lang], wordpressNews.ofLang);
    const actual = normalizedHtml(<SearchHolder results={results} query={WORD[lang]} page={page} lang={lang} nothing={templates[lang].nothing} allPosts={[]} />, normalization).trim();
    const snapshot = fs.readFileSync(path.join(FIXTURES, `${lang}-${page}.html`), 'utf8').replace(/<!--[\s\S]*?-->/g, '');
    const expected = normalizeHtml(`<div class="btContent">${snapshot}</div>`, normalization).trim();
    if (process.env.LIST_DUMP && actual !== expected) {
      fs.writeFileSync(path.join(process.env.LIST_DUMP, `s-${lang}-${page}-a.html`), actual.replace(/></g, '>\n<'));
      fs.writeFileSync(path.join(process.env.LIST_DUMP, `s-${lang}-${page}-e.html`), expected.replace(/></g, '>\n<'));
    }
    expect(actual).toBe(expected);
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
