import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { servedPages } from '@/content/pages/served';
import { servedPage } from '@/content/pages/load';
import { homePage } from '@/content/pages';
import { defaultImage, pageDescription, shortDescription } from './metaFallback';
import { legacyMetadata } from './metadata';

const meta = (over = {}) => ({ title: 't', description: '', robots: '', canonical: '/ru/x/', alternates: {}, openGraph: {}, twitter: {}, ...over });

describe('descriptions', () => {
  it('cuts between words, without markup or entities', () => {
    expect(shortDescription('<p>Один&nbsp;<b>два</b></p>, три')).toBe('Один два, три');
    const long = shortDescription('слово '.repeat(60))!;
    expect(long.length).toBeLessThanOrEqual(161);
    expect(long).toMatch(/слово…$/);
    expect(shortDescription('')).toBeUndefined();
  });

  it('keeps one written by hand, then takes the excerpt, then the page text', () => {
    expect(legacyMetadata(meta({ description: 'Своё', openGraph: { description: 'Анонс' } }), 'Текст').description).toBe('Своё');
    expect(legacyMetadata(meta({ openGraph: { description: 'Анонс' } }), 'Текст').description).toBe('Анонс');
    expect(legacyMetadata(meta(), 'Текст')).toMatchObject({ description: 'Текст', openGraph: { description: 'Текст' } });
  });

  it('ignores the theme sample text on pages that are not English', () => {
    const sample = { openGraph: { description: 'Completely synergize resource taxing relationships' } };
    expect(legacyMetadata(meta(sample), 'О нас')).toMatchObject({ description: 'О нас', openGraph: { description: 'О нас' } });
    expect(legacyMetadata(meta({ ...sample, canonical: '/en/x/' })).description).toMatch(/^Completely/);
  });

  // The rest are lists of documents or partners, forms and the calculator: theirs is written in the admin panel.
  it('home pages and half of the others have text for one', () => {
    for (const lang of ['ky', 'ru', 'en'] as const) expect(pageDescription(homePage(lang)), lang).toMatch(/.{40}/);
    const pages = servedPages().map((e) => pageDescription(servedPage(e.wpId)!.page));
    expect(pages.filter(Boolean).length / pages.length).toBeGreaterThanOrEqual(0.5);
    for (const d of pages) expect(d ?? '').not.toMatch(/<|&[a-z]+;|&#/);
  });
});

it('a page without a picture is shared with the one of its language', () => {
  for (const [url, lang] of [['/', 'ky'], ['/ru/x/', 'ru'], ['https://slc.kg/en/x/', 'en']]) {
    const image = defaultImage(url);
    expect(image.url).toBe(`/og/${lang}.png`);
    expect(fs.existsSync(path.join(process.cwd(), 'public', image.url))).toBe(true);
  }
  expect(legacyMetadata(meta({ openGraph: { image: 'https://slc.kg/a.jpg' } })).openGraph?.images).toMatchObject([{ url: 'https://slc.kg/a.jpg' }]);
});
