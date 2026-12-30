import { createElement } from 'react';
import { APIError, type CollectionBeforeValidateHook, type CollectionConfig, type Field } from 'payload';
import { canPublish, isAdmin } from '../access.ts';
import { publishHooks } from '../publishHooks.ts';
import { applySiteDocs, siteToDoc, type SiteBundle, type SiteDoc, type SiteMenuItem } from '../siteMapping.ts';
import { readBundled } from '../../content/store.ts';
import type { MenuItem } from '../../content/types.ts';

const bundled: SiteBundle = {
  ...readBundled<Omit<SiteBundle, 'footer'>>('header.json'),
  footer: readBundled('footer.json'),
};

const menuDepth = (items: MenuItem[]): number => Math.max(1, ...items.map((item) => 1 + (item.children?.length ? menuDepth(item.children) : 0)));
const maxDepth = Math.max(...Object.values(bundled.header).map((header) => menuDepth(header.menu.items)));
const footerCounts = (['ky', 'ru', 'en'] as const).map((lang) => siteToDoc(lang, bundled.header[lang], bundled.socialLinks, bundled.footer[lang]).footerTexts.length);

const ROW_LABEL = '/cms/components/SiteRowLabel.tsx#SiteRowLabel';

const menuFields = (depth: number): Field[] => [
  { name: 'itemId', type: 'number', admin: { hidden: true } },
  { name: 'label', type: 'text', required: true, label: { ru: 'Название', en: 'Label' } },
  { name: 'href', type: 'text', label: { ru: 'Адрес ссылки', en: 'Link address' } },
  ...(depth > 1 ? [{
    name: 'children', type: 'array', label: { ru: 'Подменю', en: 'Submenu' },
    labels: { singular: { ru: 'Пункт', en: 'Item' }, plural: { ru: 'Пункты', en: 'Items' } },
    admin: { initCollapsed: true, components: { RowLabel: ROW_LABEL } },
    fields: menuFields(depth - 1),
  } satisfies Field] : []),
];

/** Payload 3.97 has isSortable, but no array setting to disable add/remove independently of editing.
 * This server component hides those controls only on the fixed footer array. The hook also enforces
 * its structure for API writes. It lives here to keep native TypeScript and the collection together.
 */
export function FixedFooterControls() {
  return createElement('style', null, `
    .site-footer-texts > .array-field__add-row,
    .site-footer-texts .array-actions,
    .site-footer-texts > .array-field__header .clipboard-action__popup { display: none; }
  `);
}

/** Persist allocated ids, so a new custom item keeps its identity when subsequently reordered. */
const menuWithIds = (items: SiteMenuItem[], rendered: MenuItem[]): SiteMenuItem[] => items.map((item, i) => ({
  ...item, itemId: rendered[i].id,
  ...(item.children != null ? { children: menuWithIds(item.children, rendered[i].children ?? []) } : {}),
}));

export const validateSiteSettings: CollectionBeforeValidateHook = ({ data, originalDoc }) => {
  if (!data) return data;
  if (originalDoc?.lang && data.lang !== undefined && data.lang !== originalDoc.lang) {
    throw new APIError('Язык документа менять нельзя / Document language is read-only', 400, undefined, true);
  }
  const doc = { ...originalDoc, ...data } as SiteDoc;
  try {
    const files = applySiteDocs(bundled, [doc]);
    return { ...data, menu: menuWithIds(doc.menu, files['header.json'].header[doc.lang].menu.items) };
  } catch (error) {
    throw new APIError(`Меню и контакты / Menu and contacts: ${(error as Error).message}`, 400, undefined, true);
  }
};

export const SiteSettings: CollectionConfig = {
  slug: 'site-settings',
  labels: {
    singular: { ru: 'Меню и контакты', en: 'Menu and contacts' },
    plural: { ru: 'Меню и контакты', en: 'Menu and contacts' },
  },
  admin: {
    useAsTitle: 'lang', defaultColumns: ['lang', 'updatedAt'],
    group: { ru: 'Контент', en: 'Content' },
  },
  versions: false,
  access: { read: ({ req }) => !!req.user, update: canPublish, create: isAdmin, delete: isAdmin },
  hooks: { ...publishHooks, beforeValidate: [validateSiteSettings] },
  fields: [
    {
      name: 'lang', type: 'select', required: true, unique: true,
      label: { ru: 'Язык', en: 'Language' },
      options: [
        { value: 'ky', label: { ru: 'Кыргызча', en: 'Kyrgyz' } },
        { value: 'ru', label: { ru: 'Русский', en: 'Russian' } },
        { value: 'en', label: { ru: 'English', en: 'English' } },
      ],
      access: { update: () => false },
      admin: { readOnly: true, position: 'sidebar' },
    },
    {
      name: 'menu', type: 'array', label: { ru: 'Главное меню', en: 'Main menu' },
      labels: { singular: { ru: 'Пункт', en: 'Item' }, plural: { ru: 'Пункты', en: 'Items' } },
      admin: { initCollapsed: true, components: { RowLabel: ROW_LABEL } },
      fields: menuFields(maxDepth),
    },
    {
      name: 'footerTexts', type: 'array', label: { ru: 'Контакты и тексты подвала', en: 'Footer contacts and text' },
      labels: { singular: { ru: 'Текст или ссылка', en: 'Text or link' }, plural: { ru: 'Тексты и ссылки', en: 'Text and links' } },
      minRows: Math.min(...footerCounts), maxRows: Math.max(...footerCounts),
      admin: {
        isSortable: false, initCollapsed: true, className: 'site-footer-texts',
        description: {
          ru: 'Меняйте только значение. Одинаковые тексты и ссылки обновляются везде в подвале этого языка.',
          en: 'Edit only the value. Identical text and links update everywhere in this language’s footer.',
        },
        components: { RowLabel: ROW_LABEL, beforeInput: [{ path: '/cms/collections/SiteSettings.ts', exportName: 'FixedFooterControls' }] },
      },
      fields: [
        { name: 'path', type: 'text', required: true, admin: { hidden: true } },
        {
          name: 'kind', type: 'select', required: true, label: { ru: 'Вид', en: 'Kind' }, admin: { readOnly: true },
          options: [{ value: 'text', label: { ru: 'Текст', en: 'Text' } }, { value: 'link', label: { ru: 'Ссылка', en: 'Link' } }],
        },
        { name: 'value', type: 'textarea', label: { ru: 'Значение', en: 'Value' } },
        { name: 'original', type: 'textarea', required: true, admin: { hidden: true } },
      ],
    },
    {
      name: 'social', type: 'array', label: { ru: 'Социальные сети в шапке (для всех языков)', en: 'Header social links (all languages)' },
      labels: { singular: { ru: 'Социальная сеть', en: 'Social link' }, plural: { ru: 'Социальные сети', en: 'Social links' } },
      admin: { condition: (data) => data.lang === 'ky' },
      fields: [
        {
          name: 'network', type: 'select', required: true, label: { ru: 'Социальная сеть', en: 'Network' },
          options: ['facebook', 'telegram', 'instagram', 'whatsapp'].map((value) => ({ value, label: { ru: value, en: value } })),
        },
        { name: 'href', type: 'text', required: true, label: { ru: 'Адрес ссылки', en: 'Link address' } },
      ],
    },
  ],
};
