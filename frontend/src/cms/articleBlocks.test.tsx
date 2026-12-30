import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { PostText } from '@/components/site/Post';
import { attachment } from '@/components/bb/engine/media';
import { wordpressNews } from '@/content/posts/load';
import { references } from './articleContext';
import { isAddress, publicFileUrl, withoutBlocks, youtubeId } from './blockMarks';
import { excerpt } from './postHead';
import { isEmptyRichText, mediaIdsOf, richTextToHtml } from './richText';

const text = (t: string, more: object = {}) => ({ type: 'text', text: t, format: 0, version: 1, ...more });
const p = (...children: object[]) => ({ type: 'paragraph', children });
const cell = (t: string, headerState: number) => ({ type: 'tablecell', headerState, colSpan: 1, rowSpan: 1, children: [p(text(t))] });
const row = (...children: object[]) => ({ type: 'tablerow', children });
const block = (blockType: string, fields: object) => ({ type: 'block', version: 2, fields: { id: 'x', blockType, ...fields } });
const link = (fields: object, t: string) => ({ type: 'link', version: 3, fields, children: [text(t)] });
const body = (...children: object[]) => ({ root: { type: 'root', children } }) as never;

const post = wordpressNews.ofLang('ru').find((n) => n.thumbnail)!;
const cover = attachment(String(post.thumbnail))!;
const show = (content: string) => renderToStaticMarkup(<PostText content={content} lang="ru" />);
const refs = references(
  {
    news: [{ id: 9, wpId: post.wpId, url: post.url }],
    projects: [],
    pages: [{ id: 4, url: '/ru/submit-a-request/' }],
    documents: [{ id: 5, title: 'Памятка "А"', filename: 'pamyatka.pdf', filesize: 165_982 }],
  },
  (d: { wpId: number }) => d.wpId,
);
const draw = (...children: object[]) => show(richTextToHtml(body(...children), refs));

describe('blocks of the visual editor', () => {
  it('stand between the paragraphs and stay out of excerpts, search and RSS', () => {
    const html = richTextToHtml(body(p(text('До')), block('related', { article: 9 }), p(text('После'))), refs);
    expect(excerpt(html)).toBe('До После');
    expect(withoutBlocks(html)).toBe('<p>До</p>\n\n<p>После</p>');
    const out = show(html);
    expect(out).toMatch(/До[\s\S]*Читайте также:[\s\S]*После/);
    expect(out).toContain(`href="${post.url}"`);
    expect(out).not.toContain('data-block');
  });

  it('show nothing when what they refer to is gone', () => {
    expect(richTextToHtml(body(
      block('gallery', { photos: [1] }), block('related', { article: 8 }), block('documents', { files: [6] }),
      block('button', { label: 'x', page: { relationTo: 'pages', value: 77 } }), block('button', { label: 'x', url: 'javascript:alert(1)' }), block('video', { url: 'https://example.com' }),
    ), refs)).toBe('');
  });

  it('know the photos used, and are not an empty text', () => {
    const gallery = block('gallery', { photos: [1, { id: 2 }] });
    expect(mediaIdsOf(body(gallery))).toEqual([1, 2]);
    expect(isEmptyRichText(body(gallery))).toBe(false);
    expect(richTextToHtml(body(gallery), { attachment: () => cover })).toContain('slc-block');
  });

  it('list documents with their public address and size', () => {
    const out = draw(block('documents', { files: [{ id: 5 }] }));
    expect(out).toContain('href="/wp-content/uploads/cms/documents/pamyatka.pdf"');
    expect(out).toContain('Памятка &quot;А&quot;');
    expect(out).toContain('PDF, 162\u00a0КБ');
    expect(out).toContain('Скачать');
  });

  it('draw charts with every value written out', () => {
    const rows = [{ label: 'Колдоо', value: 6 }, { label: 'Бизнес', value: 10, text: '9–10%', note: 'взнос' }];
    const bars = draw(block('chart', { type: 'bars', title: 'Ставки', unit: '%', rows }));
    expect(bars).toContain('<b>6%</b>');
    expect(bars).toContain('<b>9–10%</b>');
    expect(bars).toContain('* 0.6)');
    const two = rows.map((r) => ({ ...r, value2: 1200.5 }));
    for (const type of ['columns', 'line', 'bars']) {
      const out = draw(block('chart', { type, title: 'Т', unit: 'млн', name1: '2025', name2: '2026', rows: two }));
      expect(out).toMatch(type === 'bars' ? /1\s200,5\sмлн/ : /<span>млн<\/span>[\s\S]*<b>1\s200,5<\/b>/);
      expect(out).toContain('2026');
      expect(out).not.toContain('NaN');
    }
    expect(draw(block('chart', { type: 'line', title: 'Т', rows: [{ label: 'a', value: 0 }, { label: 'b', value: 0 }] }))).not.toContain('NaN');
  });

  it('draw buttons, figures and videos', () => {
    expect(draw(block('button', { label: 'Подать заявку', page: { relationTo: 'pages', value: 4 } }))).toContain('href="/ru/submit-a-request/"');
    expect(draw(block('figures', { items: [{ value: 'от 6%', caption: 'ставка' }] }))).toContain('<b>от 6%</b>');
    const video = draw(block('video', { url: 'https://youtu.be/dQw4w9WgXcQ?t=5', title: 'Ролик' }));
    expect(video).toContain('Ролик');
    expect(video).not.toContain('iframe');
  });
});

describe('text of the visual editor', () => {
  it('links to pages by choice, to files at their public address', () => {
    expect(draw(p(link({ linkType: 'internal', doc: { relationTo: 'pages', value: 4 } }, 'заявка')))).toContain('<a href="/ru/submit-a-request/">заявка</a>');
    expect(draw(p(link({ linkType: 'internal', doc: { relationTo: 'news', value: 1 } }, 'снята')))).toContain('<p>снята</p>');
    expect(draw(p(link({ linkType: 'custom', url: '/cms-api/documents/file/a.pdf/' }, 'файл')))).toContain('href="/wp-content/uploads/cms/documents/a.pdf"');
    expect(publicFileUrl('http://localhost:3100/cms-api/media/file/b.jpg')).toBe('/wp-content/uploads/cms/b.jpg');
    expect(publicFileUrl('https://www.nbkr.kg/')).toBe('https://www.nbkr.kg/');
  });

  it('has ready-made styles', () => {
    expect(draw(p(text('Начало '), text('лида', { $: { style: 'lead' } })))).toContain('<p class="slc-lead">Начало лида</p>');
    expect(draw(p(text('6%', { $: { style: 'big', color: 'blue' } }), text(' годовых')))).toContain('<p><span class="slc-big slc-blue">6%</span> годовых</p>');
    expect(draw(p(text('x', { $: { style: '"><script>', color: 'nope' } })))).toContain('<p>x</p>');
  });

  it('has tables with headings of columns and rows', () => {
    const out = draw({ type: 'table', children: [row(cell('АЗС', 3), cell('АИ-92', 1)), row(cell('Jolgo', 2), cell('87,90', 0))] });
    expect(out).toContain('<th scope="col">АЗС</th>');
    expect(out).toContain('<th scope="row">Jolgo</th>');
    expect(out).toContain('class="slc-table"');
  });

  it('reads addresses', () => {
    for (const u of ['https://www.youtube.com/watch?app=x&v=dQw4w9WgXcQ', 'youtu.be/dQw4w9WgXcQ', 'https://youtube.com/shorts/dQw4w9WgXcQ?si=1']) expect(youtubeId(u)).toBe('dQw4w9WgXcQ');
    expect(youtubeId('https://youtube.com/@slc')).toBeNull();
    expect(['/', '/ru/', 'https://a.kg', 'mailto:a@b.kg', 'tel:+996'].every(isAddress)).toBe(true);
    expect(['//a.kg', 'javascript:x', 'ru/', ''].some(isAddress)).toBe(false);
  });
});
