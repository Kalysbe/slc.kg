import type { Payload } from 'payload';
import { sql } from '@payloadcms/db-postgres';
import { bishkekDay, shiftDay } from './days.ts';
import { siteTitle } from './titles.ts';
import type { AnalyticsReport, Period, ReportRow, Totals } from './types.ts';

type DailyRow = { day: string; kind: string; n: number; visitors: number };
type GroupRow = { key: string; n: number; visitors: number };
export type Rows = {
  daily: DailyRow[]; // this period and the one before
  since: string | null;
  applications: { current: number; previous: number };
  pages: GroupRow[]; sources: GroupRow[]; languages: GroupRow[]; devices: GroupRow[]; files: GroupRow[]; missing: GroupRow[];
};

const LABELS: Record<string, string> = { ky: 'Кыргызский', ru: 'Русский', en: 'Английский', phone: 'Телефон', tablet: 'Планшет', desktop: 'Компьютер' };

const range = (period: Period, now: Date) => {
  const to = bishkekDay(now);
  const from = shiftDay(to, 1 - period);
  return { from, to, before: shiftDay(from, -period) };
};

export function assembleReport(rows: Rows, period: Period, now: Date, titles: (path: string) => string | undefined): AnalyticsReport {
  const { from, to, before } = range(period, now);
  const totals = (first: string, last: string, applications: number): Totals => {
    const sum = (kind: string, field: 'n' | 'visitors') => rows.daily.reduce((s, r) => (r.kind === kind && r.day >= first && r.day <= last ? s + r[field] : s), 0);
    return { views: sum('view', 'n'), visitors: sum('view', 'visitors'), files: sum('file', 'n'), applications };
  };
  const views = new Map(rows.daily.filter((r) => r.kind === 'view').map((r) => [r.day, r]));
  const list = (group: GroupRow[], label: (key: string) => string): ReportRow[] => group.map((r) => ({ key: r.key, label: label(r.key), views: r.n, visitors: r.visitors }));
  return {
    period, from, to, since: rows.since,
    totals: totals(from, to, rows.applications.current),
    previous: rows.since !== null && rows.since <= before ? totals(before, shiftDay(from, -1), rows.applications.previous) : null,
    series: Array.from({ length: period }, (_, i) => {
      const day = shiftDay(from, i);
      return { day, views: views.get(day)?.n ?? 0, visitors: views.get(day)?.visitors ?? 0 };
    }),
    pages: list(rows.pages, (key) => titles(key) || key),
    sources: list(rows.sources, (key) => key || 'Прямой заход'),
    languages: list(rows.languages, (key) => LABELS[key] ?? key),
    devices: list(rows.devices, (key) => LABELS[key] ?? key),
    files: list(rows.files, (key) => key.slice(key.lastIndexOf('/') + 1)),
    missing: list(rows.missing, (key) => key),
  };
}

export async function buildReport(payload: Payload, period: Period, now = new Date()): Promise<AnalyticsReport> {
  const { from, to, before } = range(period, now);
  const run = async <T>(query: ReturnType<typeof sql>) => (await payload.db.drizzle.execute(query)).rows as T[];
  const top = (column: 'path' | 'source' | 'lang' | 'device', kind: 'view' | 'file' | 'missing') => {
    const name = sql.raw(`"${column}"`); // one of the four names above, never a visitor's text
    return run<GroupRow>(sql`SELECT ${name} AS "key", count(*)::int AS "n", count(DISTINCT "visitor")::int AS "visitors" FROM "visits"
      WHERE "kind" = ${kind} AND "day" BETWEEN ${from} AND ${to} AND ${name} IS NOT NULL GROUP BY 1 ORDER BY 2 DESC, 1 LIMIT 15`);
  };
  const start = (day: string) => `${day}T00:00:00+06:00`;
  const [daily, first, applications, pages, sources, languages, devices, files, missing] = await Promise.all([
    run<DailyRow>(sql`SELECT "day", "kind", count(*)::int AS "n", count(DISTINCT "visitor")::int AS "visitors" FROM "visits"
      WHERE "day" BETWEEN ${before} AND ${to} GROUP BY 1, 2`),
    run<{ since: string | null }>(sql`SELECT min("day") AS "since" FROM "visits"`),
    run<Rows['applications']>(sql`SELECT count(*) FILTER (WHERE "submitted_at" >= ${start(from)}::timestamptz)::int AS "current",
      count(*) FILTER (WHERE "submitted_at" < ${start(from)}::timestamptz)::int AS "previous"
      FROM "applications" WHERE "submitted_at" >= ${start(before)}::timestamptz`),
    top('path', 'view'), top('source', 'view'), top('lang', 'view'), top('device', 'view'), top('path', 'file'), top('path', 'missing'),
  ]);
  return assembleReport({ daily, since: first[0]?.since ?? null, applications: applications[0], pages, sources, languages, devices, files, missing }, period, now, siteTitle);
}
