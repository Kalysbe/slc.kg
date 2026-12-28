// What an editor can put into the text of a news post or project beyond plain text: blocks (their own button beside "+")
// and text styles. richText.ts turns them into the text of the page, src/components/site/PostBlocks.tsx draws them.
import type { Block, Field } from 'payload';
import type { TextStateFeature } from '@payloadcms/richtext-lexical';
import { isAddress, youtubeId } from './blockMarks.ts';

const published = () => ({ _status: { equals: 'published' } });

const Gallery: Block = {
  slug: 'gallery',
  labels: { singular: { ru: 'Галерея', en: 'Gallery' }, plural: { ru: 'Галереи', en: 'Galleries' } },
  fields: [
    {
      name: 'photos',
      type: 'upload',
      relationTo: 'media',
      hasMany: true,
      required: true,
      label: { ru: 'Фотографии', en: 'Photos' },
      admin: { description: { ru: 'На сайте — крупное фото со стрелками и миниатюрами, в этом же порядке', en: 'Shown as a large photo with arrows and thumbnails, in this order' } },
    },
  ],
};

const Related: Block = {
  slug: 'related',
  labels: { singular: { ru: 'Читайте также', en: 'Read also' }, plural: { ru: 'Читайте также', en: 'Read also' } },
  fields: [
    {
      name: 'article',
      type: 'relationship',
      relationTo: 'news',
      required: true,
      filterOptions: published,
      label: { ru: 'Новость', en: 'News post' },
      admin: { description: { ru: 'Заголовок и картинка возьмутся из самой новости', en: 'The title and picture come from the post itself' } },
    },
  ],
};

const Documents: Block = {
  slug: 'documents',
  labels: { singular: { ru: 'Документы', en: 'Documents' }, plural: { ru: 'Документы', en: 'Documents' } },
  fields: [
    {
      name: 'files',
      type: 'upload',
      relationTo: 'documents',
      hasMany: true,
      required: true,
      label: { ru: 'Файлы', en: 'Files' },
      admin: { description: { ru: 'PDF, Word или Excel. На сайте — название, размер и кнопка «Скачать». Название меняется в разделе «Документы»', en: 'PDF, Word or Excel. Shown with title, size and a download button' } },
    },
  ],
};

const text = (name: string, ru: string, en: string, more: { required?: boolean; width?: string; description?: { ru: string; en: string } } = {}): Field => ({
  name,
  type: 'text',
  required: more.required,
  label: { ru, en },
  admin: { width: more.width, description: more.description },
});
const amount = (name: string, ru: string, en: string, required: boolean, width: string): Field => ({
  name, type: 'number', required, min: 0, label: { ru, en }, admin: { width },
});

const Chart: Block = {
  slug: 'chart',
  labels: { singular: { ru: 'График', en: 'Chart' }, plural: { ru: 'Графики', en: 'Charts' } },
  fields: [
    text('title', 'Заголовок', 'Title', { required: true }),
    text('subtitle', 'Пояснение под заголовком', 'Subtitle'),
    {
      type: 'row',
      fields: [
        {
          name: 'type',
          type: 'select',
          required: true,
          defaultValue: 'bars',
          label: { ru: 'Вид графика', en: 'Type' },
          options: [
            { value: 'bars', label: { ru: 'Полосы (сравнить продукты, районы)', en: 'Bars' } },
            { value: 'columns', label: { ru: 'Столбцы (по годам, месяцам)', en: 'Columns' } },
            { value: 'line', label: { ru: 'Линия (как менялось)', en: 'Line' } },
          ],
          admin: { width: '60%' },
        },
        text('unit', 'Единица', 'Unit', { width: '40%', description: { ru: 'Например: %, млн сом. Встанет после числа', en: 'Printed after the number' } }),
      ],
    },
    {
      name: 'rows',
      type: 'array',
      required: true,
      minRows: 2,
      maxRows: 24,
      label: { ru: 'Данные', en: 'Data' },
      labels: { singular: { ru: 'Строка', en: 'Row' }, plural: { ru: 'Строки', en: 'Rows' } },
      fields: [
        {
          type: 'row',
          fields: [text('label', 'Название', 'Label', { required: true, width: '50%' }), amount('value', 'Число', 'Value', true, '25%'), amount('value2', 'Второе число', 'Second value', false, '25%')],
        },
        {
          type: 'row',
          fields: [
            text('note', 'Мелкая подпись', 'Small note', { width: '50%' }),
            text('text', 'Показать вместо числа', 'Shown instead of the value', { width: '50%', description: { ru: 'Например: 9–10%', en: 'E.g. 9–10%' } }),
          ],
        },
      ],
    },
    {
      type: 'row',
      fields: [
        text('name1', 'Что означает первое число', 'Name of the first value', { width: '50%', description: { ru: 'Нужно, только если есть второе число. Например: 2025', en: 'Only with a second value' } }),
        text('name2', 'Что означает второе число', 'Name of the second value', { width: '50%', description: { ru: 'Например: 2026', en: 'E.g. 2026' } }),
      ],
    },
    text('source', 'Примечание или источник', 'Note or source'),
  ],
};

const Button: Block = {
  slug: 'button',
  labels: { singular: { ru: 'Кнопка', en: 'Button' }, plural: { ru: 'Кнопки', en: 'Buttons' } },
  fields: [
    {
      type: 'row',
      fields: [
        text('label', 'Надпись', 'Label', { required: true, width: '60%', description: { ru: 'Например: Подать заявку', en: 'E.g. Apply' } }),
        {
          name: 'look',
          type: 'select',
          defaultValue: 'filled',
          label: { ru: 'Вид', en: 'Look' },
          options: [{ value: 'filled', label: { ru: 'Заметная', en: 'Filled' } }, { value: 'outline', label: { ru: 'С рамкой', en: 'Outline' } }],
          admin: { width: '40%' },
        },
      ],
    },
    {
      name: 'page',
      type: 'relationship',
      relationTo: ['pages', 'news', 'projects'],
      filterOptions: published,
      label: { ru: 'Страница сайта', en: 'Page of the site' },
    },
    {
      name: 'url',
      type: 'text',
      label: { ru: 'Или адрес', en: 'Or an address' },
      admin: { description: { ru: 'Другой сайт, mailto: или tel:. Не нужен, если выбрана страница', en: 'Another site, mailto: or tel:. Not needed when a page is chosen' } },
      validate: (v: unknown, { siblingData }: { siblingData: object }) => {
        if ((siblingData as { page?: unknown }).page) return true;
        if (!v) return 'Выберите страницу или укажите адрес';
        return isAddress(v) ? true : 'Адрес начинается с «/», https://, mailto: или tel:';
      },
    },
  ],
};

const Video: Block = {
  slug: 'video',
  labels: { singular: { ru: 'Видео', en: 'Video' }, plural: { ru: 'Видео', en: 'Videos' } },
  fields: [
    {
      name: 'url',
      type: 'text',
      required: true,
      label: { ru: 'Ссылка на YouTube', en: 'YouTube link' },
      validate: (v: unknown) => (youtubeId(v) ? true : 'Нужна ссылка на видео YouTube, например https://youtu.be/…'),
    },
    text('title', 'Название видео', 'Title', { required: true }),
  ],
};

const Figures: Block = {
  slug: 'figures',
  labels: { singular: { ru: 'Крупные цифры', en: 'Key figures' }, plural: { ru: 'Крупные цифры', en: 'Key figures' } },
  fields: [
    {
      name: 'items',
      type: 'array',
      required: true,
      minRows: 1,
      maxRows: 6,
      label: { ru: 'Цифры', en: 'Figures' },
      labels: { singular: { ru: 'Цифра', en: 'Figure' }, plural: { ru: 'Цифры', en: 'Figures' } },
      fields: [
        {
          type: 'row',
          fields: [
            text('value', 'Цифра', 'Figure', { required: true, width: '35%', description: { ru: 'Например: от 6%', en: 'E.g. 6%' } }),
            text('caption', 'Подпись', 'Caption', { required: true, width: '65%' }),
          ],
        },
      ],
    },
  ],
};

export const ARTICLE_BLOCKS = [Gallery, Documents, Chart, Figures, Button, Video, Related];

/**
 * Ready-made looks instead of free fonts and sizes, so that every article stays in the site's style. `css` is
 * only for the editor; on the site they are the classes slc-<name> (src/components/site/articleCss.ts).
 */
export const TEXT_STYLES: NonNullable<Parameters<typeof TextStateFeature>[0]>['state'] = {
  style: {
    lead: { label: 'Лид', css: { 'font-size': '1.25em', 'font-weight': '600' } },
    big: { label: 'Крупная цифра', css: { 'font-size': '2em', 'font-weight': '700', color: 'light-dark(#8a6430, #e0b983)' } },
    callout: { label: 'Врезка', css: { 'background-color': 'light-dark(#f8f1e7, #4a3b26)', 'box-shadow': '-4px 0 0 #ca9e67' } },
    note: { label: 'Примечание', css: { 'font-size': '.85em', color: 'light-dark(#6b6760, #aaa59c)' } },
  },
  color: {
    blue: { label: 'Синий', css: { color: 'light-dark(#022068, #9db7f5)' } },
    gold: { label: 'Золотой', css: { color: 'light-dark(#8a6430, #e0b983)' } },
    gray: { label: 'Серый', css: { color: 'light-dark(#6b6760, #aaa59c)' } },
  },
};
/** Looks of a whole paragraph, wherever in it they were applied; the others mark the words alone. */
export const PARAGRAPH_STYLES = new Set(['lead', 'callout', 'note']);
