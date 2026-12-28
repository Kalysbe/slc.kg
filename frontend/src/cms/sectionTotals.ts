// The totals above each list of the admin panel: how many records there are, by the signs that matter in that section.
import type { CollectionSlug, Payload, TypedUser, Where } from 'payload';
import { ROLES, ROLE_LABELS } from './access.ts';
import { num, type UiLang } from './analytics/format.ts';
import { INDUSTRIES, METRICS, reportDate, sumOf } from './mapMapping.ts';

type Text = { ru: string; en: string };
type Doc = Record<string, unknown>;
/** `where` is a filter of one field; the tile then opens the list with this filter. */
type Count = { label: Text; field?: string; value?: string; operator?: 'equals' | 'contains'; /** Shown only when there are any. */ optional?: true };
type Section = { counts: Count[]; /** Numbers that are not records of the list, made from these fields. */ sum?: { fields: string[]; tiles: (docs: Doc[], lang: UiLang) => { label: Text; value: string }[] };
  more?: (payload: Payload, lang: UiLang) => Promise<Total[]> };
export type Total = { label: string; value: string; href?: string };

const list = (v: unknown): Doc[] => (Array.isArray(v) ? v : []);
const LANGS: Count[] = [
  { label: { ru: 'Кыргызча', en: 'Kyrgyz' }, field: 'lang', value: 'ky' },
  { label: { ru: 'Русский', en: 'Russian' }, field: 'lang', value: 'ru' },
  { label: { ru: 'English', en: 'English' }, field: 'lang', value: 'en' },
];
const content = (label: Text): Section => ({
  counts: [
    { label },
    { label: { ru: 'Опубликовано', en: 'Published' }, field: '_status', value: 'published' },
    { label: { ru: 'Черновики', en: 'Drafts' }, field: '_status', value: 'draft' },
    ...LANGS,
  ],
});

/** Bytes as "1,3 ГБ". */
export function fileSize(bytes: number, lang: UiLang): string {
  const units = lang === 'en' ? ['KB', 'MB', 'GB'] : ['КБ', 'МБ', 'ГБ'];
  let n = bytes / 1024;
  let i = 0;
  while (n >= 1024 && i < units.length - 1) {
    n /= 1024;
    i++;
  }
  return `${num(Number(n.toFixed(n < 10 && i > 0 ? 1 : 0)), lang)} ${units[i]}`;
}
const SIZE: Section['sum'] = {
  fields: ['filesize'],
  tiles: (docs, lang) => [{ label: { ru: 'Общий размер', en: 'Total size' }, value: fileSize(docs.reduce((n, d) => n + (Number(d.filesize) || 0), 0), lang) }],
};
const type = (label: string, value: string, optional?: true): Count => ({ label: { ru: label, en: label }, field: 'mimeType', value, ...(optional && { optional }) });
const OFFICE = 'application/vnd.openxmlformats-officedocument.';

export const SECTIONS: Record<string, Section> = {
  news: content({ ru: 'Всего новостей', en: 'All news' }),
  projects: content({ ru: 'Всего проектов', en: 'All projects' }),
  pages: content({ ru: 'Всего страниц', en: 'All pages' }),
  'supplier-tables': {
    counts: [{ label: { ru: 'Таблиц', en: 'Tables' } }],
    sum: { fields: ['rows'], tiles: (docs, lang) => [{ label: { ru: 'Поставщиков во всех таблицах', en: 'Suppliers in all tables' }, value: num(docs.reduce((n, d) => n + list(d.rows).length, 0), lang) }] },
  },
  'map-figures': {
    counts: [{ label: { ru: 'Населённых пунктов', en: 'Places' } }],
    sum: {
      fields: INDUSTRIES.flatMap(({ key }) => METRICS.map((m) => `${key}_${m}`)),
      tiles: (docs, lang) => [
        { label: { ru: 'Единиц техники', en: 'Machines' }, value: num(sumOf(docs, 'equipment_quantity'), lang) },
        { label: { ru: 'Млн сом', en: 'Million soms' }, value: num(sumOf(docs, 'leasing_amount'), lang) },
      ],
    },
    more: async (payload, lang) => {
      const { date } = await payload.findGlobal({ slug: 'map-report', depth: 0, overrideAccess: true });
      return [{ label: lang === 'en' ? 'Report date (change)' : 'Дата отчёта (изменить)', value: date ? reportDate(date) : '—', href: '/admin/globals/map-report' }];
    },
  },
  'site-settings': {
    counts: [{ label: { ru: 'Языков', en: 'Languages' } }],
    sum: {
      fields: ['menu', 'social'],
      tiles: (docs, lang) => {
        const items = (menu: unknown): number => list(menu).reduce((n, i) => n + 1 + items(i.children), 0);
        return [
          { label: { ru: 'Пунктов меню на всех языках', en: 'Menu items in all languages' }, value: num(docs.reduce((n, d) => n + items(d.menu), 0), lang) },
          { label: { ru: 'Соцсетей', en: 'Social networks' }, value: num(docs.reduce((n, d) => n + list(d.social).length, 0), lang) },
        ];
      },
    },
  },
  media: {
    counts: [{ label: { ru: 'Всего картинок', en: 'All images' } }, type('JPEG', 'image/jpeg'), type('PNG', 'image/png'), type('WebP', 'image/webp', true), type('AVIF', 'image/avif', true), type('GIF', 'image/gif', true)],
    sum: SIZE,
  },
  documents: {
    counts: [{ label: { ru: 'Всего документов', en: 'All documents' } }, type('PDF', 'application/pdf'), type('Word', `${OFFICE}wordprocessingml.document`), type('Excel', `${OFFICE}spreadsheetml.sheet`)],
    sum: SIZE,
  },
  applications: {
    counts: [
      { label: { ru: 'Всего заявок', en: 'All applications' } },
      { label: { ru: 'Новые', en: 'New' }, field: 'status', value: 'new' },
      { label: { ru: 'В работе', en: 'In progress' }, field: 'status', value: 'in progress' },
      { label: { ru: 'Завершены', en: 'Done' }, field: 'status', value: 'done' },
      { label: { ru: 'Отклонены', en: 'Rejected' }, field: 'status', value: 'rejected' },
      { label: { ru: 'Письмо не ушло', en: 'E-mail failed' }, field: 'mailStatus', value: 'failed', optional: true },
    ],
  },
  'application-files': { counts: [{ label: { ru: 'Всего документов', en: 'All files' } }], sum: SIZE },
  users: {
    counts: [{ label: { ru: 'Всего пользователей', en: 'All users' } }, ...ROLES.map((role): Count => ({ label: ROLE_LABELS[role], field: 'roles', value: role, operator: 'contains' }))],
  },
};

const whereOf = (c: Count): Where | undefined => (c.field ? { [c.field]: { [c.operator ?? 'equals']: c.value } } : undefined);
/** The list with the filter of this tile, as Payload's own filters write it. */
export const hrefOf = (collection: string, c: Count): string =>
  `/admin/collections/${collection}${c.field ? `?${new URLSearchParams({ [`where[or][0][and][0][${c.field}][${c.operator ?? 'equals'}]`]: c.value! })}` : ''}`;

/** Counts only what this user may read. Drafts count as in the list: by the latest version of each record. */
export async function sectionTotals(payload: Payload, user: TypedUser, collection: string, lang: UiLang): Promise<Total[]> {
  const section = SECTIONS[collection];
  if (!section) return [];
  const base = { collection: collection as CollectionSlug, user, overrideAccess: false, draft: true, depth: 0 } as const;
  const [counts, docs] = await Promise.all([
    Promise.all(section.counts.map(async (c) => (await payload.find({ ...base, limit: 1, select: {}, where: whereOf(c) })).totalDocs)),
    section.sum
      ? payload.find({ ...base, pagination: false, select: Object.fromEntries(section.sum.fields.map((f) => [f, true])) as never }).then((r) => r.docs as unknown as Doc[])
      : [],
  ]);
  return [
    ...section.counts.flatMap((c, i) => (c.optional && !counts[i] ? [] : [{ label: c.label[lang], value: num(counts[i], lang), href: hrefOf(collection, c) }])),
    ...(section.sum?.tiles(docs, lang).map((t) => ({ label: t.label[lang], value: t.value })) ?? []),
    ...((await section.more?.(payload, lang)) ?? []),
  ];
}
