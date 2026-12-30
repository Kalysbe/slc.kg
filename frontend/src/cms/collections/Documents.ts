import path from 'node:path';
import type { CollectionConfig } from 'payload';
import { canPublish, canWrite } from '../access.ts';
import { asciiSlug } from '../slug.ts';
import { publishHooks } from '../publishHooks.ts';
import { mediaDir } from './Media.ts';

/** Where the site serves them from (src/lib/media.ts). */
export const DOCUMENTS_URL = '/wp-content/uploads/cms/documents/';
export const documentsDir = path.join(mediaDir, 'documents');

/** Files for visitors to open or download; the site links to them by address. Not the documents of applications, which are private. */
export const Documents: CollectionConfig = {
  slug: 'documents',
  labels: { singular: { ru: 'Документ', en: 'Document' }, plural: { ru: 'Документы', en: 'Documents' } },
  defaultSort: '-createdAt',
  admin: {
    useAsTitle: 'title',
    group: { ru: 'Контент', en: 'Content' },
    defaultColumns: ['title', 'filename', 'createdAt'],
    listSearchableFields: ['title', 'filename'],
    description: {
      ru: 'PDF, Word (.docx) и Excel (.xlsx) для посетителей, до 20 МБ. В новость документ вставляется кнопкой «Блоки» (фигуры на панели редактора) → «Документы», в страницу — ссылкой по адресу документа. Загруженный документ доступен всем, у кого есть адрес.',
      en: 'PDF, Word (.docx) and Excel (.xlsx) for visitors, up to 20 MB. Insert it into news with the blocks button of the editor → "Documents"; in pages, link to its address. Anyone with the address can open it.',
    },
  },
  access: { read: canWrite, create: canWrite, update: canWrite, delete: canPublish },
  upload: {
    staticDir: documentsDir,
    mimeTypes: [
      'application/pdf',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    ],
    crop: false, focalPoint: false, pasteURL: false,
  },
  hooks: {
    ...publishHooks, // titles and sizes are shown in articles
    beforeOperation: [({ args, operation }) => {
      const file = operation === 'create' || operation === 'update' ? args.req.file : undefined;
      if (file) {
        const ext = path.extname(file.name).toLowerCase();
        file.name = `${asciiSlug(path.basename(file.name, path.extname(file.name))).slice(0, 120).replace(/-+$/, '') || 'document'}${ext}`;
      }
      return args;
    }],
  },
  fields: [
    { name: 'title', type: 'text', required: true, label: { ru: 'Название', en: 'Title' }, admin: { description: { ru: 'По названию документ можно найти в списке', en: 'For finding the document in the list' } } },
    { name: 'address', type: 'ui', label: { ru: 'Адрес на сайте', en: 'Address on the site' }, admin: { components: { Field: '/cms/components/DocumentAddress.tsx#DocumentAddress' } } },
    // Where it came from: { ids, files } of WordPress (scripts/cms/media.ts).
    { name: 'wordpress', type: 'json', admin: { hidden: true } },
  ],
};
