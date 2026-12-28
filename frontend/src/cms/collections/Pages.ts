import { APIError, type CollectionConfig } from 'payload';
import { canWrite, isAdmin, publishedOrWriter } from '../access.ts';
import { applyPageDoc, assertPageIdentity, pageToDoc, type PageDoc, type PageInfo } from '../pagesMapping.ts';
import type { BbPageFull } from '../../content/pages/load.ts';
import type { PageEntry } from '../../content/pages/served.ts';
import { readBundled } from '../../content/store.ts';
import { publishHooks } from '../publishHooks.ts';

/** Resolve filenames from the trusted manifest, never from an incoming CMS name or URL. */
function checkDocument(data: PageDoc, original?: PageDoc) {
  if (original?.wpId) assertPageIdentity(data, original); // Payload passes {} on create
  const entries = readBundled<PageEntry[]>('pages/manifest.json');
  const entry = entries.find((e) => e.wpId === data.wpId);
  if (!entry) throw new Error(`Page ${data.url}, path wpId: page is not in the bundled manifest`);
  const page = readBundled<BbPageFull>(`pages/${entry.lang}/${entry.name}.json`);
  const info = readBundled<PageInfo[]>('pages/info.json').find((i) => i.wpId === entry.wpId && i.lang === entry.lang);
  if (!info) throw new Error(`Page ${entry.url}: missing page info`);
  assertPageIdentity(data, pageToDoc(entry, page, info));
  applyPageDoc(page, data, { title: info.title });
}

/** The reason is shown to the editor; other errors only say that something went wrong. */
function validateDocument(data: PageDoc, original?: PageDoc) {
  try {
    checkDocument(data, original);
  } catch (e) {
    throw new APIError((e as Error).message, 400, undefined, true);
  }
}

export const Pages: CollectionConfig = {
  slug: 'pages',
  labels: { singular: { ru: 'Страница', en: 'Page' }, plural: { ru: 'Страницы', en: 'Pages' } },
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['title', 'lang', 'url', '_status'],
    listSearchableFields: ['title', 'url'],
    group: { ru: 'Контент', en: 'Content' },
  },
  disableDuplicate: true,
  versions: { drafts: true, maxPerDoc: 50 },
  access: {
    read: publishedOrWriter,
    create: isAdmin,
    update: canWrite,
    delete: isAdmin,
    readVersions: canWrite,
  },
  hooks: {
    ...publishHooks,
    beforeValidate: [({ data, originalDoc }) => {
      if (data) validateDocument({ ...originalDoc, ...data } as PageDoc, originalDoc as PageDoc | undefined);
      return data;
    }],
    beforeChange: [({ data, originalDoc, req }) => {
      // Draft saves may skip field validation; enforce the layout boundary here too.
      validateDocument({ ...originalDoc, ...data } as PageDoc, originalDoc as PageDoc | undefined);
      const roles = (req.user as { roles?: string[] } | null)?.roles ?? [];
      if (req.user && data._status === 'published' && !roles.includes('admin') && !roles.includes('editor')) {
        data._status = originalDoc?._status === 'published' ? 'published' : 'draft';
      }
      return data;
    }],
  },
  fields: [
    {
      type: 'ui', name: 'viewOnSite',
      admin: { position: 'sidebar', components: { Field: '/cms/components/PageHeaderFields.tsx#ViewOnSite' } },
    },
    { name: 'title', type: 'text', required: true, label: { ru: 'Заголовок', en: 'Title' }, admin: { components: { Description: '/cms/components/PageHeaderFields.tsx#TitleNote' } } },
    {
      name: 'headerImage', type: 'text', label: { ru: 'Фото в шапке', en: 'Header photo' },
      admin: { components: { Field: '/cms/components/PageHeaderFields.tsx#HeaderPhotoField' } },
    },
    {
      name: 'text', type: 'code', label: { ru: 'Текст страницы', en: 'Page text' },
      admin: {
        language: 'html',
        components: { Field: '/cms/components/HtmlField.tsx#PageBodyField' },
        // Even an empty string marks a plain page. Payload may return null for builder pages.
        condition: (data) => typeof data.text === 'string',
      },
    },
    {
      // Its own table name: Payload keeps "<collection>_texts" for itself.
      name: 'texts', type: 'array', dbName: 'page_text_rows', label: { ru: 'Тексты страницы', en: 'Page texts' },
      labels: { singular: { ru: 'Текст', en: 'Text' }, plural: { ru: 'Тексты', en: 'Texts' } },
      admin: {
        isSortable: false,
        initCollapsed: true,
        description: { ru: 'Нажмите на строку, чтобы изменить текст, ссылку или изображение. Расположение блоков не меняется.', en: 'Click a line to edit its text, link or image. The layout of the blocks stays.' },
        components: {
          Field: '/cms/components/PageTextRowLabel.tsx#PageTextsField',
          RowLabel: '/cms/components/PageTextRowLabel.tsx#PageTextRowLabel',
        },
      },
      fields: [
        { name: 'path', type: 'text', required: true, admin: { hidden: true } },
        { name: 'original', type: 'textarea', admin: { hidden: true } },
        {
          name: 'kind', type: 'select', required: true, label: { ru: 'Тип', en: 'Kind' }, admin: { readOnly: true },
          options: [
            { value: 'heading', label: { ru: 'Заголовок', en: 'Heading' } },
            { value: 'text', label: { ru: 'Текст', en: 'Text' } },
            { value: 'button', label: { ru: 'Кнопка', en: 'Button' } },
            { value: 'link', label: { ru: 'Ссылка', en: 'Link' } },
            { value: 'image', label: { ru: 'Изображение', en: 'Image' } },
          ],
        },
        { name: 'value', type: 'textarea', label: { ru: 'Значение', en: 'Value' } },
      ],
    },
    {
      type: 'collapsible', label: { ru: 'Для поисковиков (SEO)', en: 'SEO' },
      admin: { initCollapsed: true },
      fields: [
        { name: 'seoTitle', type: 'text', label: { ru: 'Название вкладки браузера и строки в поиске', en: 'SEO title' } },
        { name: 'seoDescription', type: 'textarea', label: { ru: 'Описание в поиске', en: 'SEO description' } },
      ],
    },
    {
      name: 'lang', type: 'select', required: true, admin: { readOnly: true, position: 'sidebar' }, label: { ru: 'Язык', en: 'Language' },
      options: [
        { value: 'ky', label: { ru: 'Кыргызча', en: 'Kyrgyz' } },
        { value: 'ru', label: { ru: 'Русский', en: 'Russian' } },
        { value: 'en', label: { ru: 'English', en: 'English' } },
      ],
    },
    { name: 'url', type: 'text', required: true, unique: true, label: { ru: 'Адрес страницы', en: 'Page URL' }, admin: { readOnly: true, position: 'sidebar' } },
    { name: 'name', type: 'text', required: true, label: { ru: 'Имя файла', en: 'File name' }, admin: { hidden: true } },
    {
      name: 'wpId', type: 'number', required: true, unique: true, index: true,
      label: { ru: 'ID в WordPress', en: 'WordPress id' }, admin: { hidden: true },
    },
  ],
};
