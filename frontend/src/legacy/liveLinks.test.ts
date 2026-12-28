import { describe, expect, it } from 'vitest';
import { servedPages } from '@/content/pages/served';
import { servedPage } from '@/content/pages/load';
import notFoundPages from '@/content/notFound.json';
import { liveHead, liveHomeLinks } from './liveLinks';

const EMPTY_HOME = '%d1%83%d1%81%d1%82%d0%be%d0%b9%d1%87%d0%b8%d0%b2%d0%b0%d1%8f-%d1%80%d0%b0%d0%b7%d0%b2%d0%b8%d1%82%d0%b8%d1%8f';
const heads = servedPages().map((e) => servedPage(e.wpId)!.page.head).filter(Boolean);
const page = (url: string) => heads.find((h) => h.meta.canonical === url)!;

describe('liveHead', () => {
  it('leads home from every page, except the empty pages themselves', () => {
    const own = heads.filter((h) => decodeURIComponent(h.meta.canonical).includes('устойчивая-развития'));
    expect(own).toHaveLength(3);
    for (const h of own) expect(liveHead(h)).toBe(h);
    for (const h of heads.filter((x) => !own.includes(x))) expect(JSON.stringify(liveHead(h)), h.meta.canonical).not.toContain(EMPTY_HOME);
  });

  it('puts the real home pages into breadcrumbs and search engine data', () => {
    const ru = liveHead(page('/ru/services/'));
    expect(ru.contentPrefix).toContain('<a href="/ru/home/">');
    expect(ru.jsonLd[0]).toContain('https://slc.kg/ru/home/');
    for (const json of ru.jsonLd) expect(() => JSON.parse(json)).not.toThrow();
    expect(liveHead(page('/en/products/')).contentPrefix).toContain('<a href="/en/home-english/">');
  });

  it('corrects the 404 page and addresses without the last slash', () => {
    expect(liveHomeLinks(notFoundPages.ru.contentArea)).toContain('<a href="/ru/home/">');
    expect(liveHomeLinks(`<a href="https://slc.kg/en/${EMPTY_HOME}-english">`)).toBe('<a href="https://slc.kg/en/home-english/">');
  });

  it('does not offer the footer block as a translation', () => {
    const h = liveHead(page('/буюм/'));
    expect(h.langLinks.map((l) => l.href)).toContain('/ru/home/');
    expect(JSON.stringify([h.langLinks, h.meta.alternates])).not.toContain('/ru/footer/');
  });
});
