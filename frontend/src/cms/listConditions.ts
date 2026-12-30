export type Condition = { field: string; op: string; value: string };
export type SearchParams = Record<string, string | string[] | undefined>;

/** The conditions in a list's address, as Payload's own filters write them; null when they are joined by "or". */
export function conditionsOf(params: SearchParams): Condition[] | null {
  const found: Condition[] = [];
  for (const [key, value] of Object.entries(params)) {
    if (!key.startsWith('where')) continue;
    const m = /^where\[or\]\[0\]\[and\]\[\d+\]\[([^\]]+)\]\[([^\]]+)\]$/.exec(key);
    if (!m || typeof value !== 'string') return null;
    found.push({ field: m[1], op: m[2], value });
  }
  return found;
}
