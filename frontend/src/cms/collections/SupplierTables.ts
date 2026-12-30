import type { CollectionConfig } from 'payload';
import { canPublish, isAdmin } from '../access.ts';
import { publishHooks } from '../publishHooks.ts';

/** Links are used as hrefs; keep legacy encoded spaces, but reject other schemes and host-relative URLs. */
export function validateSupplierLink(value: unknown): true | string {
  if (value == null || value === '') return true;
  const error = 'Укажите http(s) URL или путь с одним «/» / Enter an http(s) URL or a path starting with a single "/"';
  if (typeof value !== 'string' || /[\s\\\u0000-\u001f\u007f]/.test(value)) return error;
  if (value.startsWith('/')) return value.startsWith('//') ? error : true;
  if (!/^https?:\/\//i.test(value)) return error;
  try {
    return new URL(value).hostname ? true : error;
  } catch {
    return error;
  }
}

export const SupplierTables: CollectionConfig = {
  slug: 'supplier-tables',
  labels: { singular: { ru: 'Таблица поставщиков', en: 'Supplier table' }, plural: { ru: 'Таблицы поставщиков', en: 'Supplier tables' } },
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['title', 'wpId', 'updatedAt'],
    group: { ru: 'Контент', en: 'Content' },
  },
  access: { read: ({ req }) => !!req.user, create: isAdmin, update: canPublish, delete: isAdmin }, // no drafts here: a save is on the site at once
  hooks: publishHooks,
  fields: [
    {
      name: 'wpId', type: 'number', required: true, unique: true,
      label: { ru: 'id таблицы в WordPress', en: 'WordPress table id' },
      admin: { readOnly: true, position: 'sidebar' },
    },
    { name: 'title', type: 'text', required: true, label: { ru: 'Заголовок', en: 'Title' } },
    {
      name: 'headers', type: 'group', label: { ru: 'Заголовки столбцов', en: 'Column headers' },
      fields: [
        { name: 'name', type: 'text', label: { ru: 'Компания', en: 'Company' } },
        { name: 'description', type: 'text', label: { ru: 'Описание', en: 'Description' } },
        { name: 'phone', type: 'text', label: { ru: 'Телефон', en: 'Phone' } },
        { name: 'link', type: 'text', label: { ru: 'Ссылка', en: 'Link' } },
      ],
    },
    {
      name: 'rows', type: 'array', label: { ru: 'Поставщики', en: 'Suppliers' },
      labels: { singular: { ru: 'Поставщик', en: 'Supplier' }, plural: { ru: 'Поставщики', en: 'Suppliers' } },
      fields: [
        { name: 'name', type: 'text', required: true, label: { ru: 'Название компании', en: 'Company name' } },
        { name: 'description', type: 'textarea', label: { ru: 'Описание', en: 'Description' } },
        { name: 'phone', type: 'text', label: { ru: 'Телефон', en: 'Phone' } },
        { name: 'link', type: 'text', label: { ru: 'Ссылка', en: 'Link' }, validate: validateSupplierLink },
      ],
    },
  ],
};
