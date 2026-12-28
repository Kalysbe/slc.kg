// Figures of the Kyrgyzstan map between the CMS ("map-figures", one record per place) and src/content/kmap.json.
import type { KmapData } from '../lib/kmap.ts';
import { TIME_ZONE } from './analytics/types.ts';
import { MAP_REGIONS } from './mapRegions.ts';

export const INDUSTRIES = [
  { key: 'agriculture', ru: 'Сельское хозяйство', en: 'Agriculture' },
  { key: 'processing', ru: 'Перерабатывающая промышленность', en: 'Processing industry' },
  { key: 'transport', ru: 'Транспорт и логистика', en: 'Transport and logistics' },
  { key: 'construction', ru: 'Строительство и инфраструктура', en: 'Construction and infrastructure' },
  { key: 'industry', ru: 'Промышленность', en: 'Industry' },
  { key: 'energy', ru: 'Энергетика и ВИЭ', en: 'Energy' },
  { key: 'education', ru: 'Образование', en: 'Education' },
  { key: 'healthcare', ru: 'Здравоохранение', en: 'Healthcare' },
] as const;
/** In the order of the file. */
export const METRICS = ['leasing_amount', 'equipment_quantity'] as const;
type Metric = (typeof METRICS)[number];

export type MapDoc = {
  id?: number;
  wpId?: number | null;
  title: string;
  code: string;
  /** Ids of MAP_REGIONS as text (options of a select). */
  region: string;
  districts?: string[] | null;
  /** Over all industries, for the list; the site adds up the figures itself. */
  totalEquipment?: number | null;
  totalAmount?: number | null;
} & { [K in `${(typeof INDUSTRIES)[number]['key']}_${Metric}`]?: number | null };
type Place = KmapData['places'][number];

/** Ids of places added in the CMS: far above WordPress' own. */
const CMS_ID_BASE = 1_000_000;

export function placeToDoc(p: Place): MapDoc {
  const terms = p.terms.map((id) => MAP_REGIONS.find((r) => r.id === id)!);
  const region = terms.find((t) => !t.parent)!;
  const doc: MapDoc = { wpId: p.id, title: p.title, code: p.meta.code, region: String(region.id), districts: terms.filter((t) => t.parent).map((t) => String(t.id)) };
  for (const { key } of INDUSTRIES) for (const m of METRICS) doc[`${key}_${m}`] = Number(p.meta[`${key}_${m}`]);
  return { ...doc, ...totalsOf(doc) };
}

function docToPlace(d: MapDoc): Place {
  const meta: Record<string, string> = { code: d.code };
  for (const { key } of INDUSTRIES) for (const m of METRICS) meta[`${key}_${m}`] = String(d[`${key}_${m}`] ?? 0);
  return { id: d.wpId ?? CMS_ID_BASE + (d.id ?? 0), title: d.title, terms: [d.region, ...(d.districts ?? [])].map(Number), meta };
}

/** Bishkek date of a timestamp as the site prints it: "11.03.2026". */
export const reportDate = (iso: string) => new Date(iso).toLocaleDateString('ru-RU', { timeZone: TIME_ZONE, day: '2-digit', month: '2-digit', year: 'numeric' });

/** Places keep WordPress' order, new ones come first: sums of fractions depend on it in the last digits. */
export function toKmap(docs: MapDoc[], date: string | null, bundled: KmapData): KmapData {
  const order = new Map(bundled.places.map((p, i) => [p.id, i]));
  const at = (p: Place) => order.get(p.id) ?? -p.id;
  return { terms: bundled.terms, places: docs.map(docToPlace).sort((a, b) => at(a) - at(b)), ...(date && { updated: reportDate(date) }) };
}

/** Totals of one place, kept with it so that the list can sort by them. */
export function totalsOf(doc: Record<string, unknown>) {
  const total = (metric: Metric) => Math.round(INDUSTRIES.reduce((n, { key }) => n + (Number(doc[`${key}_${metric}`]) || 0), 0) * 100) / 100;
  return { totalEquipment: total('equipment_quantity'), totalAmount: total('leasing_amount') };
}

/** One metric over all industries of these records, to one decimal. */
export function sumOf(docs: Record<string, unknown>[], metric: Metric): number {
  let n = 0;
  for (const d of docs) for (const { key } of INDUSTRIES) n += Number(d[`${key}_${metric}`]) || 0;
  return Math.round(n * 10) / 10;
}
