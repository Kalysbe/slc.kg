import type { CollectionConfig } from 'payload';
import { canPublish, canWrite, publishedOrWriter } from '../access.ts';
import { withUrl, type ArticleKind } from '../newsMapping.ts';
import { publishHooks } from '../publishHooks.ts';
import { isEmptyRichText } from '../richText.ts';

const LANG_OPTIONS = [
  { value: 'ky', label: { ru: 'Кыргызча', en: 'Kyrgyz' } },
  { value: 'ru', label: { ru: 'Русский', en: 'Russian' } },
  { value: 'en', label: { ru: 'English', en: 'English' } },
];

/**
 * News posts. One document per language version, as on the WordPress site (Polylang keeps each
 * language as its own post, with its own URL); versions of one story share `translationGroup`.
 *
 * Imported posts keep their WordPress id and URL, so links stay the same. Every text is written in the
 * visual editor; those of WordPress were turned into it (htmlToRichText.ts).
 *
 * Completed projects ("cases") are the same kind of document at other addresses.
 */
const LABELS = {
  news: { singular: { ru: 'Новость', en: 'News post' }, plural: { ru: 'Новости', en: 'News' } },
  project: { singular: { ru: 'Проект', en: 'Project' }, plural: { ru: 'Проекты', en: 'Projects' } },
};

const articles = (slug: string, kind: ArticleKind): CollectionConfig => ({
  slug,
  labels: LABELS[kind],
  defaultSort: '-date',
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['title', 'lang', 'date', '_status'],
    listSearchableFields: ['title', 'url'],
    pagination: { defaultLimit: 25, limits: [10, 25, 50, 100] },
    group: { ru: 'Контент', en: 'Content' },
    // The saved draft on a page of the site, for signed-in users (src/app/(bb)/bb-preview).
    preview: (doc) => (doc?.id ? `/bb-preview/${slug}/${doc.id}/` : null),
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
    ...publishHooks,
    beforeValidate: [({ data }) => (data ? withUrl(data.url === '' ? { ...data, url: null } : data, kind) : data)],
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
    { name: 'title', type: 'text', required: true, label: { ru: 'Заголовок', en: 'Title' }, admin: { components: { Cell: '/cms/components/ArticleCells.tsx#TitleCell' } } },
    {
      type: 'row',
      fields: [
        { name: 'lang', type: 'select', required: true, options: LANG_OPTIONS, label: { ru: 'Язык', en: 'Language' }, admin: { width: '33%', components: { Cell: '/cms/components/ArticleCells.tsx#LanguageCell' } } },
        {
          name: 'date',
          type: 'date',
          required: true,
          defaultValue: () => new Date().toISOString(),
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
      // Not `required`: the form is checked before beforeValidate makes the address, and would refuse an empty one.
      unique: true,
      index: true,
      label: { ru: 'Адрес страницы', en: 'Page URL' },
      admin: { description: { ru: 'Оставьте пустым — составится из даты и заголовка. У перенесённых новостей не менять', en: 'Leave empty to build it from the date and title. Keep it for imported posts' } },
      validate: (v: unknown, { data }: { data: object }) => {
        if (typeof v === 'string' && /^\/[^\s?#]*\/$/.test(v)) return true;
        if (v) return 'Адрес начинается и заканчивается на «/», без пробелов';
        const d = data as { title?: unknown; lang?: unknown; date?: unknown };
        if (!d.title || !d.lang || !d.date) return true; // those fields report themselves
        return withUrl({ ...d, url: '' }, kind).url ? true : 'Укажите адрес: из заголовка он не составляется';
      },
    },
    {
      name: 'body',
      type: 'richText',
      label: { ru: 'Текст', en: 'Text' },
      validate: (v: unknown) => (isEmptyRichText(v) ? 'Введите текст' : true),
    },
    // The HTML an imported article had in WordPress: kept as it was, not shown while there is a text above.
    { name: 'content', type: 'textarea', admin: { hidden: true } },
    {
      type: 'row',
      fields: [
        {
          name: 'cover',
          type: 'upload',
          relationTo: 'media',
          label: { ru: 'Обложка', en: 'Cover' },
          admin: { width: '50%', description: { ru: 'Фон шапки и картинка в лентах. Без обложки белый заголовок на странице почти не виден', en: 'Headline background and the picture in lists' } },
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
        { name: 'excerpt', type: 'textarea', label: { ru: 'Анонс (если пусто — начало текста)', en: 'Excerpt (empty: the start of the text)' } },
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
      admin: { condition: (data) => !!data?.wpId, readOnly: true, position: 'sidebar', description: { ru: 'id в WordPress (у перенесённых)', en: 'WordPress id (imported posts)' } },
    },
  ],
});

export const News = articles('news', 'news');
export const Projects = articles('projects', 'project');
