import { describe, expect, it } from 'vitest';
import { siteFooter } from '@/content/footer';
import { pageFooter } from './pageFooter';

describe('pageFooter', () => {
  it('has the English logo on the English pages', () => {
    const text = JSON.stringify(pageFooter('en'));
    expect(text).toContain('fooen-e1759832763637.png');
    expect(text).toContain('-ogos-05-e1759832486571.png');
    expect(text).not.toMatch(/foo-e1759832613573|ogos-04/);
  });

  it('leaves the other languages alone', () => {
    for (const lang of ['ky', 'ru'] as const) expect(pageFooter(lang)).toEqual(siteFooter(lang));
  });
});