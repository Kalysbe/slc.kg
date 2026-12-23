import { describe, expect, it } from 'vitest';
import type { Attachment } from '@/components/bb/engine/media';
import type { BbPageFull } from '@/content/pages/load';
import type { PageEntry } from '@/content/pages/served';
import { readBundled } from '@/content/store';
import { headerPhoto, isHeaderPhoto } from './pageHead';
import { applyPageDoc, pageToDoc, type PageInfo } from './pagesMapping';

const infos = readBundled<PageInfo[]>('pages/info.json');
const pages = readBundled<PageEntry[]>('pages/manifest.json').map((entry) => {
  const page = readBundled<BbPageFull>(`pages/${entry.lang}/${entry.name}.json`);
  const info = infos.find((i) => i.wpId === entry.wpId)!;
  return { at: `${entry.lang}/${entry.name}`, page, info, doc: pageToDoc(entry, page, info) };
});
const withHeader = pages.filter((p) => headerPhoto(p.page) !== null);
const PHOTO = '/wp-content/uploads/cms/tractor.jpg';
const image = { file: 'cms/tractor.jpg', width: 1600, height: 900, mime: 'image/jpeg' } as Attachment;
const graph = (p: BbPageFull) => JSON.parse(p.head.jsonLd[0])['@graph'] as Record<string, never>[];
const h1 = (p: BbPageFull) => /<h1[^>]*>([\s\S]*?)<\/h1>/.exec(p.head.contentPrefix!)![1].replace(/<[^>]*>/g, '');

describe('page headers', () => {
  it('62 pages have a headline section', () => expect(withHeader).toHaveLength(62));

  it.each(pages)('$at stays byte for byte as it was while title and photo are not changed', ({ page, info, doc }) => {
    for (const headerImage of [undefined, null, '', headerPhoto(page)]) expect(applyPageDoc(page, { ...doc, headerImage }, { title: info.title })).toEqual(page);
  });

  it.each(withHeader)('$at shows a new title and photo', ({ page, info, doc }) => {
    const out = applyPageDoc(page, { ...doc, title: 'Новый "заголовок" <b>&', headerImage: PHOTO }, { title: info.title, image: (f) => (f === image.file ? image : undefined) });
    expect(h1(out)).toBe('Новый «заголовок» &lt;b&gt;&amp;'.replace(/[«»]/g, (c) => (doc.lang === 'ru' ? c : c === '«' ? '“' : '”')));
    expect(headerPhoto(out)).toBe(PHOTO);
    expect(out.head.contentPrefix).toContain('bt_bb_background_image bt_bb_background_overlay_light_solid bt_bb_parallax btLightSkin ');
    const old = headerPhoto(page);
    if (old) expect(JSON.stringify(out.head)).not.toContain(`${old}"`);
    expect(out.head.meta.openGraph).toMatchObject({ image: `https://slc.kg${PHOTO}`, 'image:width': '1600', 'image:height': '900', 'image:type': 'image/jpeg' });
    const nodes = graph(out);
    expect(nodes.filter((n) => n['@type'] === 'ImageObject')).toHaveLength(1);
    expect(nodes.find((n) => n['@type'] === 'ImageObject')).toMatchObject({ url: `https://slc.kg${PHOTO}`, width: 1600 });
    expect((nodes.find((n) => n['@type'] === 'BreadcrumbList')!.itemListElement as { name: string }[]).at(-1)!.name).toBe('Новый "заголовок" <b>&');
    expect(out.head.jsonLd[0]).not.toContain('<b>');
    // Everything else on the page stays.
    expect({ ...out, head: null }).toEqual({ ...page, head: null });
    expect(out.head.langLinks).toEqual(page.head.langLinks);
  });

  it('a photo of unknown size leaves no size of the old one', () => {
    const { page, doc } = withHeader.find((p) => headerPhoto(p.page))!;
    const og = applyPageDoc(page, { ...doc, headerImage: PHOTO }).head.meta.openGraph;
    expect(Object.keys(og).filter((k) => k.startsWith('image'))).toEqual(['image']);
  });

  it('every photo in use can be chosen, nothing else', () => {
    for (const { page } of withHeader) if (headerPhoto(page)) expect(isHeaderPhoto(headerPhoto(page)!), page.url).toBe(true);
    const { page, doc } = withHeader[0];
    for (const bad of ['javascript:alert(1)', 'https://evil.example/a.jpg', '/wp-content/uploads/a.php', "/wp-content/uploads/a').jpg", '/wp-content/uploads/a b.jpg', '/wp-content/uploads/../../x.jpg', '/other/a.jpg', '293']) {
      expect(() => applyPageDoc(page, { ...doc, headerImage: bad }), bad).toThrow('headerImage');
    }
  });

  it('refuses an empty title and a photo on a page without a header', () => {
    const { page, info, doc } = withHeader[0];
    expect(() => applyPageDoc(page, { ...doc, title: ' ' }, { title: info.title })).toThrow('title');
    const plain = pages.find((p) => headerPhoto(p.page) === null)!;
    expect(() => applyPageDoc(plain.page, { ...plain.doc, headerImage: PHOTO })).toThrow('headerImage');
  });
});
