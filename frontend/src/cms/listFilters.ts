// The switches above the lists of news, projects and pages: language and state, which combine with each other.
import type { CollectionSlug, Payload, TypedUser, Where } from 'payload';
import type { UiLang } from './analytics/format.ts';
import { conditionsOf, type Condition, type SearchParams } from './listConditions.ts';
import { SECTIONS } from './sectionTotals.ts';

export type FilterGroup = { label: string; tabs: { label: string; count?: number; href: string; active: boolean }[] };

const GROUPS = [
  { field: 'lang', label: { ru: 'Язык', en: 'Language' }, all: { ru: 'Все', en: 'All' } },
  { field: '_status', label: { ru: 'Состояние', en: 'State' }, all: { ru: 'Все', en: 'All' } },
];
const OWN = GROUPS.map((g) => g.field);
const isOwn = (c: Condition) => OWN.includes(c.field) && c.op === 'equals';

export const hasFilters = (collection: string) => Boolean(SECTIONS[collection]?.counts.some((c) => c.field === 'lang'));

export function listHref(collection: string, conditions: Condition[], search?: string): string {
  const q = new URLSearchParams();
  if (search) q.set('search', search);
  conditions.forEach((c, i) => q.set(`where[or][0][and][${i}][${c.field}][${c.op}]`, c.value));
  return `/admin/collections/${collection}${q.size ? `?${q}` : ''}`;
}

/** A switch keeps the search and the other filters. Its number counts what a click on it will show. */
export async function filterGroups(payload: Payload, user: TypedUser, collection: string, lang: UiLang, params: SearchParams): Promise<FilterGroup[]> {
  const parsed = conditionsOf(params);
  const conditions = parsed ?? [];
  const search = typeof params.search === 'string' && params.search ? params.search : undefined;
  // With a search or a filter of another field the numbers would not be those of the list.
  const counted = parsed !== null && !search && conditions.every(isOwn);
  const count = async (cs: Condition[]) => (await payload.find({
    collection: collection as CollectionSlug, user, overrideAccess: false, draft: true, depth: 0, limit: 1, select: {},
    where: { and: cs.map((c): Where => ({ [c.field]: { equals: c.value } })) },
  })).totalDocs;

  return Promise.all(GROUPS.map(async ({ field, label, all }) => {
    const rest = conditions.filter((c) => !(isOwn(c) && c.field === field));
    const current = conditions.find((c) => isOwn(c) && c.field === field)?.value;
    const options = [{ label: all, value: undefined }, ...SECTIONS[collection].counts.filter((c) => c.field === field)];
    return {
      label: label[lang],
      tabs: await Promise.all(options.map(async (o) => {
        const next = o.value ? [...rest, { field, op: 'equals', value: o.value }] : rest;
        return { label: o.label[lang], href: listHref(collection, next, search), active: parsed !== null && current === o.value, ...(counted && { count: await count(next) }) };
      })),
    };
  }));
}
