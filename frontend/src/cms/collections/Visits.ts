import type { CollectionConfig } from 'payload';

/** One row per visit, written by src/lib/visits.ts and read by src/cms/analytics; not shown as a list and closed to the REST API. */
export const Visits: CollectionConfig = {
  slug: 'visits',
  labels: { singular: { ru: 'Посещение', en: 'Visit' }, plural: { ru: 'Посещения', en: 'Visits' } },
  admin: { hidden: true },
  access: { create: () => false, read: () => false, update: () => false, delete: () => false },
  timestamps: false,
  fields: [
    { name: 'at', type: 'date', required: true },
    // Calendar day in Bishkek, YYYY-MM-DD.
    { name: 'day', type: 'text', required: true, index: true },
    { name: 'kind', type: 'select', required: true, options: ['view', 'file', 'missing'] },
    { name: 'path', type: 'text', required: true },
    { name: 'lang', type: 'select', required: true, options: ['ky', 'ru', 'en'] },
    // Host the visitor came from; '' = direct visit, null = moving within the site.
    { name: 'source', type: 'text' },
    { name: 'device', type: 'select', required: true, options: ['phone', 'tablet', 'desktop'] },
    // A hash that changes every day: no address or browser can be read from it.
    { name: 'visitor', type: 'text', required: true },
  ],
};
