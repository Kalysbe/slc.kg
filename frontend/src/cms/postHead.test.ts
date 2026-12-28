import { describe, expect, it } from 'vitest';
import { attachment } from '@/components/bb/engine/media';
import { wordpressNews } from '@/content/posts/load';
import { currentHead, excerpt, postHead, type Translations } from './postHead';

const cover = (id: number) => attachment(String(id));
const translationsOf = (alternates: Record<string, string>) =>
  Object.fromEntries(Object.entries({ ky: alternates.kir, en: alternates.en, ru: alternates.ru }).filter(([, v]) => v)) as Translations;

// The generated header is what WordPress printed, for every post it had.
describe('page header computed from the post', () => {
  it.each(wordpressNews.entries().map((e) => [e.lang, e.wpId] as const))('%s #%i equals WordPress', (_, id) => {
    const { head, ...post } = wordpressNews.load(id)!;
    const mine = postHead(post, { translations: translationsOf(head.meta.alternates), attachment: cover });
    expect(mine.contentPrefix).toBe(head.contentPrefix);
    for (const k of ['bodyClass', 'htmlAttrs', 'pageWrapAttrs', 'langLinks'] as const) expect(mine[k], k).toEqual(head[k]);
    for (const k of ['title', 'canonical', 'robots', 'alternates'] as const) expect(mine.meta[k], k).toEqual(head.meta[k]);
    // #4261: Yoast printed a smaller copy of the cover, the only such post.
    const image = id === 4261 ? [] : (['image', 'image:width', 'image:height'] as const);
    for (const k of ['type', 'title', 'url', ...image]) expect(mine.meta.openGraph[k], k).toBe(head.meta.openGraph[k]);
  });
});

describe('an edited imported post', () => {
  const { head, ...post } = wordpressNews.load(6745)!;
  const ctx = { translations: translationsOf(head.meta.alternates), attachment: cover };
  it('keeps the WordPress header while nothing it shows changes', () => {
    expect(currentHead(post, head, ctx)).toBe(head);
  });
  it('gets a new <h1>, <title> and structured data with a new title', () => {
    const h = currentHead({ ...post, title: 'Другой заголовок' }, head, ctx);
    expect(h.contentPrefix).toContain('<span>Другой заголовок</span>');
    expect(h.meta.title).toBe('Другой заголовок - ОАО ГЛК');
    expect(JSON.parse(h.jsonLd[0])['@graph'][0].headline).toBe('Другой заголовок');
  });
  it('gets new language links when a translation appears or goes', () => {
    expect(currentHead(post, head, { ...ctx, translations: {} }).meta.alternates).toEqual({});
  });
});

it('markup in a title cannot break out of the page or the JSON-LD script', () => {
  const post = { ...wordpressNews.load(6745)!, title: '</script><img src=x onerror=alert(1)>' };
  const h = postHead(post, {});
  expect(h.contentPrefix).not.toContain('<img');
  expect(h.jsonLd[0]).not.toContain('<');
  expect(JSON.parse(h.jsonLd[0])['@graph'][0].headline).toBe(post.title);
});

it('excerpt: 55 words, tags and entities resolved', () => {
  expect(excerpt('<p>Один&nbsp;два</p>\n<b>три</b>')).toBe('Один два три');
  expect(excerpt('слово '.repeat(60))).toBe('слово '.repeat(55).trim() + '...');
});
