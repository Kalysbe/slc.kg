import { describe, expect, it } from 'vitest';
import { siteHeader, socialLinks } from '@/content/header';
import { normalizedHtml } from '@/test/html';
import { withMovedLinks } from '@/test/movedPages';
import { MainHeader, VerticalHeaderTop } from './Header';
import * as kyHome from '@/legacy/generated/ky/home';
import * as ruHome from '@/legacy/generated/ru/home';
import * as enHome from '@/legacy/generated/en/home';

// The data-driven header must render exactly what WordPress rendered on each imported page.
const cases = [
  { lang: 'ky', path: '/', legacy: kyHome },
  { lang: 'ru', path: '/ru/home/', legacy: ruHome },
  { lang: 'en', path: '/en/home-english/', legacy: enHome },
] as const;

describe.each(cases)('header $lang on $path', ({ lang, path, legacy }) => {
  it('vertical header top matches WordPress markup', () => {
    expect(normalizedHtml(<VerticalHeaderTop content={siteHeader(lang)} />)).toBe(normalizedHtml(<legacy.VerticalHeaderTop />));
  });

  it('main header matches WordPress markup', () => {
    expect(normalizedHtml(<MainHeader content={siteHeader(lang)} social={socialLinks()} currentPath={path} />)).toBe(
      withMovedLinks(normalizedHtml(<legacy.MainHeader />)),
    );
  });
});
