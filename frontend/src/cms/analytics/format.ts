// How the statistics screens write numbers, days and changes.
export type UiLang = 'ru' | 'en';

const locale = (lang: UiLang) => (lang === 'en' ? 'en-GB' : 'ru-RU');

export const num = (n: number, lang: UiLang) => n.toLocaleString(locale(lang));

/** "2026-12-23" as "23 дек." or, in full, "23 декабря 2026 г." */
export const dayLabel = (day: string, lang: UiLang, full = false) =>
  new Date(`${day}T00:00:00Z`).toLocaleDateString(locale(lang), { timeZone: 'UTC', day: 'numeric', month: full ? 'long' : 'short', ...(full && { year: 'numeric' }) });

/** Axis marks from 0 to a round number not below `max`; whole numbers only. */
export function niceTicks(max: number): number[] {
  const rough = Math.max(max, 4) / 4;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = Math.max(1, [1, 2, 2.5, 5, 10].map((m) => m * power).find((s) => s >= rough && Number.isInteger(s)) ?? 10 * power);
  return Array.from({ length: Math.ceil(Math.max(max, 1) / step) + 1 }, (_, i) => i * step);
}

/** Change against the period before: "+12 %"; null when there is nothing to compare with. */
export function change(now: number, before: number | undefined, lang: UiLang): { text: string; trend: 'up' | 'down' | 'same' } | null {
  if (before === undefined) return null;
  if (now === before) return { text: '0 %', trend: 'same' };
  const trend = now > before ? 'up' : 'down';
  const sign = trend === 'up' ? '+' : '−';
  // From zero there is no percentage: the difference itself.
  if (before === 0) return { text: `${sign}${num(now, lang)}`, trend };
  return { text: `${sign}${num(Math.max(1, Math.round((Math.abs(now - before) / before) * 100)), lang)} %`, trend };
}
