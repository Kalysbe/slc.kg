import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { servedPage } from '@/content/pages/load';
import { servedPages, servedPageId } from '@/content/pages/served';
import { UnderDevelopment, isUnderDevelopment } from './UnderDevelopment';

describe('sustainable development pages without content', () => {
  it('are only the known ones', () => {
    const empty = servedPages().filter((e) => isUnderDevelopment(servedPage(e.wpId)!.page)).map((e) => decodeURIComponent(e.url));
    expect(empty.sort()).toEqual([
      '/en/sustainable-development/',
      '/en/устойчивая-развития-english/',
      '/ru/устойчивая-развития-русский/',
      '/ru/устойчивое-развитие/',
      '/туруктуу-өнүгүү/',
      '/устойчивая-развития/',
    ]);
  });

  it('are not empty once they have a text', () => {
    expect(isUnderDevelopment({ wpId: 7032, content: [], text: '<p>Текст</p>' })).toBe(false);
    expect(isUnderDevelopment({ wpId: 7032, content: [], text: '&nbsp;\r\n' })).toBe(true);
  });

  it('link to pages that exist', () => {
    for (const lang of ['ky', 'ru', 'en'] as const) {
      const hrefs = [...renderToStaticMarkup(<UnderDevelopment lang={lang} />).matchAll(/href="([^"]+)"/g)].map((m) => m[1]);
      expect(hrefs).toHaveLength(2);
      expect(servedPageId(hrefs[1]), hrefs[1]).toBeDefined();
    }
  });
});