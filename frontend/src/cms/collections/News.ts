import type { CollectionConfig } from 'payload';
import { canPublish, canWrite, publishedOrWriter } from '../access.ts';
import { withUrl } from '../newsMapping.ts';

const LANG_OPTIONS = [
  { value: 'ky', label: { ru: 'Кыргызча', en: 'Kyrgyz' } },
  { value: 'ru', label: { ru: 'Русский', en: 'Russian' } },
  { value: 'en', label: { ru: 'English', en: 'English' } },
];

/**
 * News posts. One document per language version, as on the WordPress site (Polylang keeps each
 * language as its own post, with its own URL); versions of one story share `translationGroup`.
 *
 * Imported posts keep their WordPress id and URL, so links and the rendered page stay identical.
 * The content is stored as the HTML WordPress kept (the site adds paragraphs on output, as WordPress
 * does); a visual editor replaces this field in a later step.
 */
export const News: CollectionConfig = {
  slug: 'news',
  labels: { singular: { ru: 'Новость', en: 'News post' }, plural: { ru: 'Новости', en: 'News' } },
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['title', 'lang', 'date', '_status'],
    listSearchableFields: ['title', 'url'],
    group: { ru: 'Контент', en: 'Content' },
  },
  versions: { drafts: true, maxPerDoc: 50 },
  access: {
    read: publishedOrWriter,
    create: canWrite,
    update: canWrite,
    delete: canPublish,
    readVersions: canWrite,
  },
  hooks: {
    beforeValidate: [({ data }) => (data ? withUrl(data) : data)],
    beforeChange: [
      ({ data, req, originalDoc }) => {
        // Authors cannot publish: their saves stay drafts.
        const roles = (req.user as { roles?: string[] } | null)?.roles ?? [];
        if (req.user && data._status === 'published' && !roles.includes('admin') && !roles.includes('editor')) {
          data._status = originalDoc?._status === 'published' ? 'published' : 'draft';
        }
        return data;
      },
    ],
  },
  fields: [
    { name: 'title', type: 'text', required: true, label: { ru: 'Заголовок', en: 'Title' } },
    {
      type: 'row',
      fields: [
        { name: 'lang', type: 'select', required: true, options: LANG_OPTIONS, label: { ru: 'Язык', en: 'Language' }, admin: { width: '33%' } },
        {
          name: 'date',
          type: 'date',
          required: true,
          label: { ru: 'Дата публикации', en: 'Publication date' },
          admin: { width: '33%', date: { pickerAppearance: 'dayAndTime', displayFormat: 'dd.MM.yyyy HH:mm' } },
        },
        {
          name: 'translationGroup',
          type: 'text',
          index: true,
          label: { ru: 'Группа переводов', en: 'Translation group' },
          admin: {
            width: '33%',
            description: { ru: 'Одинаковое значение у версий одной новости на разных языках', en: 'Same value for the language versions of one story' },
          },
        },
      ],
    },
    {
      name: 'url',
      type: 'text',
      required: true,
      unique: true,
      index: true,
      label: { ru: 'Адрес страницы', en: 'Page URL' },
      admin: { description: { ru: 'Оставьте пустым — составится из даты и заголовка. У перенесённых новостей не менять', en: 'Leave empty to build it from the date and title. Keep it for imported posts' } },
      validate: (v: unknown) => (typeof v === 'string' && /^\/[^\s?#]*\/$/.test(v) ? true : 'Адрес начинается и заканчивается на «/», без пробелов'),
    },
    {
      name: 'content',
      type: 'code',
      required: true,
      label: { ru: 'Текст (HTML)', en: 'Text (HTML)' },
      admin: { language: 'html', description: { ru: 'Абзацы — пустой строкой, как в WordPress', en: 'Separate paragraphs with a blank line, as in WordPress' } },
    },
    {
      type: 'row',
      fields: [
        {
          name: 'cover',
          type: 'upload',
          relationTo: 'media',
          label: { ru: 'Обложка', en: 'Cover' },
          admin: { width: '50%', description: { ru: 'Фон шапки новости и картинка в лентах', en: 'Headline background and the picture in lists' } },
        },
        {
          name: 'photos',
          type: 'upload',
          relationTo: 'media',
          hasMany: true,
          label: { ru: 'Фотографии', en: 'Photos' },
          admin: { width: '50%', description: { ru: 'Слайдер над текстом', en: 'Slider above the text' } },
        },
      ],
    },
    {
      type: 'collapsible',
      label: { ru: 'Изображения и рубрики (перенесены из WordPress)', en: 'Images and terms (from WordPress)' },
      admin: { initCollapsed: true },
      fields: [
        { name: 'thumbnail', type: 'number', label: { ru: 'Обложка: id вложения WordPress', en: 'Cover: WordPress attachment id' } },
        { name: 'gallery', type: 'json', label: { ru: 'Галерея: id вложений WordPress', en: 'Gallery: WordPress attachment ids' } },
        { name: 'categories', type: 'json', label: { ru: 'Рубрики', en: 'Categories' } },
        { name: 'tags', type: 'json', label: { ru: 'Метки', en: 'Tags' } },
      ],
    },
    // Generated page chrome captured from WordPress (headline section, SEO tags): not edited by hand.
    // Kept as JSON text, not a json field: PostgreSQL's jsonb reorders object keys, and their order
    // decides the order of tags on the page (hreflang links, meta).
    { name: 'head', type: 'textarea', admin: { hidden: true } },
    {
      name: 'wpId',
      type: 'number',
      unique: true,
      index: true,
      admin: { readOnly: true, position: 'sidebar', description: { ru: 'id в WordPress (у перенесённых)', en: 'WordPress id (imported posts)' } },
    },
  ],
};
