/** Calendar day in Bishkek (UTC+6 all year), YYYY-MM-DD. */
export const bishkekDay = (at: Date): string => new Date(at.getTime() + 6 * 60 * 60 * 1000).toISOString().slice(0, 10);

/** The day `n` days later (earlier when negative). */
export function shiftDay(day: string, n: number): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
