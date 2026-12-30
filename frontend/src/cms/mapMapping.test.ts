import { describe, expect, it } from 'vitest';
import fixture from '@/test/fixtures/kmap/ajax.json';
import { readBundled } from '@/content/store';
import { kmapPlaces, kmapStats, withReportDate, type KmapData } from '@/lib/kmap';
import { placeToDoc, reportDate, sumOf, toKmap, totalsOf } from './mapMapping';
import { MAP_REGIONS } from './mapRegions';

const bundled = readBundled<KmapData>('kmap.json');
const docs = bundled.places.map(placeToDoc);
const answers = fixture as unknown as { params: Record<string, string>; body: string }[];

describe('figures of the map in the CMS', () => {
  it('knows the regions of the map', () => expect(MAP_REGIONS).toEqual(bundled.terms));

  it('gives every answer WordPress gave after a trip through the CMS', () => {
    const data = toKmap([...docs].reverse(), null, bundled);
    expect(data.places.map((p) => p.id)).toEqual(bundled.places.map((p) => p.id));
    for (const { params: p, body } of answers) {
      const mine = p.action === 'kmap_get_stats' ? kmapStats(p.level, p.name, p.code ?? '', data) : kmapPlaces(p.district, data);
      expect(mine, JSON.stringify(p)).toEqual(JSON.parse(body));
    }
  });

  it('adds a new place to its district, region and the country', () => {
    const place = { ...docs[100], id: 5, wpId: null, title: 'Жаңы айыл', code: 'new', transport_equipment_quantity: 7 };
    const data = toKmap([...docs, place], '2026-12-01T12:00:00.000Z', bundled);
    const machines = (d: KmapData, level: string, id = 0) => kmapStats(level, MAP_REGIONS.find((r) => r.id === id)?.name ?? '', '', d).transport.equipment_quantity;
    for (const [level, id] of [['country'], ['region', Number(place.region)], ['district', Number(place.districts![0])]] as [string, number?][]) {
      expect(machines(data, level, id) - machines(bundled, level, id), level).toBe(7);
    }
    expect(data.updated).toBe('01.12.2026');
  });

  it('keeps the totals of a place', () => {
    expect(totalsOf({ transport_equipment_quantity: 163, construction_equipment_quantity: 43, transport_leasing_amount: 0.1, energy_leasing_amount: 0.2 })).toEqual({ totalEquipment: 206, totalAmount: 0.3 });
    expect(docs.reduce((n, d) => n + d.totalEquipment!, 0)).toBe(689);
  });

  it('adds up the figures of the list', () => {
    expect([sumOf(docs, 'equipment_quantity'), sumOf(docs, 'leasing_amount')]).toEqual([689, 1851.4]);
  });

  it('writes the date of the day in Bishkek and leaves scripts alone without one', () => {
    expect(reportDate('2026-03-11T12:00:00.000Z')).toBe('11.03.2026');
    const scripts = [{ code: 'var kmapData = {"lastUpdated":"11.03.2026"};' }];
    expect(withReportDate(scripts)).toBe(scripts);
  });
});
