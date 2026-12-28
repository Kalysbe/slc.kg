import { describe, expect, it } from 'vitest';
import { postEntries } from '@/content/posts/load';
import { pathKey } from '@/content/store';
import { assembleReport, type Rows } from './report';
import { siteTitle } from './titles';

const now = new Date('2026-12-23T05:00:00Z');
const empty: Rows = { daily: [], since: null, applications: { current: 0, previous: 0 }, pages: [], sources: [], languages: [], devices: [], files: [], missing: [] };

describe('site analytics report', () => {
  it('shows every day of the period even without visits', () => {
    const r = assembleReport(empty, 7, now, siteTitle);
    expect(r.series.map((d) => d.day)).toEqual(['2026-12-17', '2026-12-18', '2026-12-19', '2026-12-20', '2026-12-21', '2026-12-22', '2026-12-23']);
    expect(r).toMatchObject({ from: '2026-12-17', to: '2026-12-23', previous: null, totals: { views: 0, visitors: 0, files: 0, applications: 0 } });
  });

  it('sums the period and the one before', () => {
    const rows: Rows = {
      ...empty, since: '2026-12-01', applications: { current: 2, previous: 1 },
      daily: [
        { day: '2026-12-10', kind: 'view', n: 4, visitors: 2 }, // first day of the period before
        { day: '2026-12-16', kind: 'view', n: 6, visitors: 3 },
        { day: '2026-12-17', kind: 'view', n: 10, visitors: 5 },
        { day: '2026-12-23', kind: 'view', n: 20, visitors: 7 },
        { day: '2026-12-23', kind: 'file', n: 3, visitors: 1 },
        { day: '2026-12-23', kind: 'missing', n: 9, visitors: 9 },
      ],
    };
    const r = assembleReport(rows, 7, now, siteTitle);
    expect(r.totals).toEqual({ views: 30, visitors: 12, files: 3, applications: 2 });
    expect(r.previous).toEqual({ views: 10, visitors: 5, files: 0, applications: 1 });
    expect(r.series.at(-1)).toEqual({ day: '2026-12-23', views: 20, visitors: 7 });
    // Counting began in the middle of the period before: nothing fair to compare with.
    expect(assembleReport({ ...rows, since: '2026-12-11' }, 7, now, siteTitle).previous).toBeNull();
  });

  it('names pages, sources and documents', () => {
    const row = (key: string) => [{ key, n: 1, visitors: 1 }];
    const r = assembleReport({ ...empty, pages: row('/ru/home/'), sources: row(''), devices: row('phone'), files: row('/wp-content/uploads/2026/План.pdf'), missing: row('/x/') }, 7, now, siteTitle);
    expect([r.pages, r.sources, r.devices, r.files, r.missing].map((l) => l[0].label)).toEqual(['Главная (русский)', 'Прямой заход', 'Телефон', 'План.pdf', '/x/']);
  });

  it('finds the titles of pages and news by their stored address', () => {
    expect(siteTitle(pathKey(postEntries()[0].url))?.length).toBeGreaterThan(5);
    expect(siteTitle('/en/about-us-2/')).toBeTruthy();
    expect(siteTitle('/en/blogs/')).toMatch(/^Все новости/);
    expect(siteTitle('/ru/search/')).toBe('Поиск по сайту (русский)');
    expect(siteTitle('/nope/')).toBeUndefined();
  });
});
