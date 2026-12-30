import { describe, expect, it } from 'vitest';
import { SECTIONS, fileSize, hrefOf } from './sectionTotals';

describe('section totals', () => {
  it('writes sizes in readable units', () => {
    expect(fileSize(0, 'ru')).toBe('0 КБ');
    expect(fileSize(2.5 * 1024 ** 2, 'ru')).toBe('2,5 МБ');
    expect(fileSize(1.25 * 1024 ** 3, 'en')).toBe('1.3 GB');
  });

  it('links a tile to the list with its filter', () => {
    const [all, , drafts] = SECTIONS.news.counts;
    expect(hrefOf('news', all)).toBe('/admin/collections/news');
    expect(decodeURIComponent(hrefOf('news', drafts))).toBe('/admin/collections/news?where[or][0][and][0][_status][equals]=draft');
  });

  it('counts suppliers and menu items with their submenus', () => {
    expect(SECTIONS['supplier-tables'].sum!.tiles([{ rows: [{}, {}] }, { rows: null }], 'ru')[0].value).toBe('2');
    expect(SECTIONS['site-settings'].sum!.tiles([{ menu: [{ children: [{}, {}] }, {}], social: [{}] }, {}], 'ru').map((t) => t.value)).toEqual(['4', '1']);
  });
});
