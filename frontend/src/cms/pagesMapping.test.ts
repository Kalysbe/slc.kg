import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import type { BbPageFull } from '../content/pages/load.ts';
import type { PageEntry } from '../content/pages/served.ts';
import type { BbNode } from '../components/bb/engine/shortcodes.mjs';
import { Pages } from './collections/Pages.ts';
import {
  applyPageDoc, assertPageIdentity, pageTexts, pageToDoc, validatePageHtml, validatePageLink, validatePageText,
  type PageDoc, type PageInfo, type PageTextRow,
} from './pagesMapping.ts';

const ROOT = path.resolve(import.meta.dirname, '../content/pages');
const readJson = <T>(file: string): T => JSON.parse(fs.readFileSync(file, 'utf8'));
const manifest = readJson<PageEntry[]>(path.join(ROOT, 'manifest.json'));
const infos = readJson<PageInfo[]>(path.join(ROOT, 'info.json'));
const fixtures = manifest.map((entry) => {
  const page = readJson<BbPageFull>(path.join(ROOT, entry.lang, `${entry.name}.json`));
  const info = infos.find((i) => i.wpId === entry.wpId && i.lang === entry.lang)!;
  return { label: `${entry.lang}/${entry.name}`, entry, page, info };
});
const fixture = fixtures.find((f) => f.entry.wpId === 1569)!;
const docOf = () => pageToDoc(fixture.entry, fixture.page, fixture.info);

function freeze<T>(value: T): T {
  if (value && typeof value === 'object') {
    Object.freeze(value);
    for (const child of Object.values(value)) freeze(child);
  }
  return value;
}

/** Compare the entire result, including all layout attributes and captured WordPress chrome. */
function differences(a: unknown, b: unknown, prefix = ''): string[] {
  if (Object.is(a, b)) return [];
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return [prefix];
  const left = a as Record<string, unknown>;
  const right = b as Record<string, unknown>;
  const keys = new Set([...Object.keys(left), ...Object.keys(right)]);
  return [...keys].flatMap((k) => differences(left[k], right[k], prefix ? `${prefix}.${k}` : k));
}

const leafPath = (p: string) => 'content.' + p.replace(/\.(?=\d)/g, '.children.');

describe('every bundled page, including plain pages and headless home exports', () => {
  it.each(fixtures)('$label: unedited import/export is deeply equal and preserves JSON', ({ entry, page, info }) => {
    const before = JSON.stringify(page);
    const doc = freeze(pageToDoc(entry, freeze(structuredClone(page)), info));
    const back = applyPageDoc(freeze(page), doc);
    expect(back).toEqual(page);
    expect(JSON.stringify(back)).toBe(before);
    expect(JSON.stringify(page)).toBe(before);
    expect(back).not.toBe(page);
    expect(doc.title).toBe(info.title);
    expect('text' in doc).toBe('text' in page);
    expect(new Set(doc.texts.map((row) => row.path)).size).toBe(doc.texts.length);
  });

  it.each(fixtures)('$label: editing available heading and text leaves changes only those values', ({ entry, page, info }) => {
    const doc = pageToDoc(entry, page, info);
    const heading = doc.texts.find((row) => row.kind === 'heading');
    const text = doc.texts.find((row) => row.kind === 'text');
    const edited = [heading, text].filter((row): row is PageTextRow => !!row);
    for (const row of edited) row.value += ' — edited';
    const expectedPaths = edited.map((row) => leafPath(row.path));
    if (typeof page.text === 'string') { doc.text = page.text + 'Edited plain text'; expectedPaths.push('text'); }
    const before = JSON.stringify(page);
    const back = applyPageDoc(page, doc);
    expect(differences(page, back).sort()).toEqual(expectedPaths.sort());
    const rows = pageTexts(back);
    for (const row of edited) expect(rows.find((r) => r.path === row.path)?.value).toBe(row.value);
    expect(JSON.stringify(page)).toBe(before);
  });

  it.each(fixtures)('$label: unknown paths and stale originals fail with page and path', ({ entry, page, info }) => {
    const doc = pageToDoc(entry, page, info);
    const unknown = '999999.atts.headline';
    doc.texts.push({ path: unknown, kind: 'heading', value: 'new', original: 'old' });
    expect(() => applyPageDoc(page, doc)).toThrow(page.url);
    expect(() => applyPageDoc(page, doc)).toThrow(unknown);
    doc.texts.pop();
    // Empty plain pages have no tree originals; the unknown-path assertion still applies to them.
    if (doc.texts[0]) {
      doc.texts[0].original += ' stale';
      expect(() => applyPageDoc(page, doc)).toThrow(page.url);
      expect(() => applyPageDoc(page, doc)).toThrow(doc.texts[0].path);
    }
  });
});

describe('extraction follows the renderers', () => {
  const makePage = (content: BbNode[]): BbPageFull => ({ ...fixture.page, content });
  it('uses display order, includes links/images/counters, and skips non-rendered children and settings', () => {
    const page = makePage([
      ' \n',
      { tag: 'bt_bb_column', atts: { background_image: '123', el_class: 'layout', el_id: 'fixed' }, children: [
        { tag: 'bt_bb_headline', atts: { headline: 'Main', superheadline: 'Super', subheadline: 'Description', url: '/read/' } },
        { tag: 'bt_bb_button', atts: { text: 'Go', url: '/go/', target: '_blank' }, children: ['ignored by button renderer'] },
        { tag: 'bt_bb_image', atts: { image: '456', caption: 'Caption', url: '#lightbox' } },
        { tag: 'bt_bb_counter', atts: { number: '2026', font_color: 'red' } },
        { tag: 'bt_bb_text', atts: {}, children: ['<p>Body</p>', '[suppliers_table id="1"]'] },
        { tag: 'bt_bb_shortcode', atts: { shortcode_content: '`{`suppliers_table id=``1```}`' } },
        { tag: 'bt_bb_masonry_portfolio_tiles', atts: { number: '10', category: '1', show_title: 'show_title' } },
      ] },
    ]);
    expect(pageTexts(page)).toEqual([
      { path: '1.atts.background_image', kind: 'image', value: '123' },
      { path: '1.0.atts.superheadline', kind: 'heading', value: 'Super' },
      { path: '1.0.atts.headline', kind: 'heading', value: 'Main' },
      { path: '1.0.atts.url', kind: 'link', value: '/read/' },
      { path: '1.0.atts.subheadline', kind: 'text', value: 'Description' },
      { path: '1.1.atts.text', kind: 'button', value: 'Go' },
      { path: '1.1.atts.url', kind: 'link', value: '/go/' },
      { path: '1.2.atts.image', kind: 'image', value: '456' },
      { path: '1.2.atts.url', kind: 'link', value: '#lightbox' },
      { path: '1.2.atts.caption', kind: 'text', value: 'Caption' },
      { path: '1.3.atts.number', kind: 'text', value: '2026' },
      { path: '1.4.0', kind: 'text', value: '<p>Body</p>' },
    ]);
  });

  it('skips unpublished parents and their entire subtree using the renderer publish window', () => {
    const item = (atts: Record<string, string>, value: string): BbNode => ({ tag: 'bt_bb_column', atts, children: [value] });
    const page = makePage([
      item({ publish_datetime: '2099-01-01T00:00' }, 'future'),
      item({ expiry_datetime: '2000-01-01T00:00' }, 'expired'),
      item({}, 'visible'),
    ]);
    expect(pageTexts(page, new Date('2026-12-22T12:00:00'))).toEqual([{ path: '2.0', kind: 'text', value: 'visible' }]);
  });

  it('decodes raw HTML for editors and encodes edits without touching its layout', () => {
    const row = docOf().texts.find((r) => r.path.endsWith('.atts.raw_content'))!;
    expect(row.value).toContain('glk-timeline');
    const doc = docOf();
    doc.texts.find((r) => r.path === row.path)!.value = row.value.replace('Запуск компании', 'Создание компании');
    const out = applyPageDoc(fixture.page, doc);
    expect(pageTexts(out).find((r) => r.path === row.path)?.value).toContain('Создание компании');
    expect(differences(fixture.page, out)).toEqual([leafPath(row.path)]);
  });
});

describe('SEO', () => {
  it('changes head.meta and only matching openGraph values', () => {
    const page = structuredClone(fixture.page);
    page.head.meta.description = 'Old description';
    page.head.meta.openGraph.description = 'Old description';
    const doc = pageToDoc(fixture.entry, page, fixture.info);
    doc.seoTitle = 'New title';
    doc.seoDescription = 'New description';
    const out = applyPageDoc(page, doc);
    expect(differences(page, out).sort()).toEqual([
      'head.meta.title', 'head.meta.description', 'head.meta.openGraph.title', 'head.meta.openGraph.description',
    ].sort());
    expect(out.head.meta.openGraph.title).toBe('New title');
    expect(out.head.meta.openGraph.description).toBe('New description');
    const originalOg = fixture.page.head.meta.openGraph.description;
    expect(applyPageDoc(fixture.page, { ...docOf(), seoDescription: 'Custom' }).head.meta.openGraph.description).toBe(originalOg);
  });

  it('adds head.meta only when SEO on a headless home export is edited', () => {
    const home = fixtures.find((f) => f.entry.name === 'home')!;
    const doc = pageToDoc(home.entry, home.page, home.info);
    doc.seoTitle = 'Home';
    expect(applyPageDoc(home.page, doc).head.meta.title).toBe('Home');
    expect(home.page.head).toBeUndefined();
  });
});

describe('validation', () => {
  it('accepts every imported link unchanged; documents the two legacy URL exceptions', () => {
    const links = fixtures.flatMap((f) => pageToDoc(f.entry, f.page, f.info).texts.filter((r) => r.kind === 'link'));
    for (const row of links) expect(validatePageLink(row.value, row.original), row.value).toBe(true);
    expect([...new Set(links.filter((r) => validatePageLink(r.value) !== true).map((r) => r.value))].sort()).toEqual([
      'ky/биз-жөнүндө/', 'Электронная почта доверия: ishenim@slc.kg',
    ].sort());
  });

  it.each(['https://slc.kg/a', 'http://example.com', 'mailto:info@slc.kg', 'tel:+996312430112', 'tel:0312 43-01-12', '#', '#section', '/', '/ru/about/?x=1#top'])('accepts URL %s', (value) => {
    expect(validatePageLink(value)).toBe(true);
  });
  it.each(['javascript:alert(1)', 'data:text/html,hello', '//evil.test', '/\\evil.test', 'ftp://example.com', 'relative/path', '', 'https://', 'java\nscript:alert(1)', '/space path'])('rejects URL %s', (value) => {
    expect(validatePageLink(value)).not.toBe(true);
  });

  it.each([
    '<script>alert(1)</script>', '<IFRAME src="/x"></IFRAME>', '<object data="/x"></object>', '<form></form>',
    '<img src="/image.png" onerror="alert(1)">', '<a href="java&#x73;cript:alert(1)">Click</a>',
    '<a href="java&#10;script:alert(1)">Click</a>', '<svg onload="alert(1)"></svg>',
    '&lt;script&gt;alert(1)&lt;/script&gt;', '<a href="//evil.test">Click</a>',
    '[suppliers_table id="1"]', '&#91;contact-form-7 id="1"&#93;',
  ])('rejects newly active HTML or shortcode: %s', (value) => {
    expect(validatePageHtml(value, 'Old prose')).not.toBe(true);
  });

  it('allows safe HTML, unchanged legacy values and original shortcodes, but no extra shortcode copies', () => {
    expect(validatePageHtml('<p>New <strong>text</strong> <a href="/read/">Read</a></p>', '<p>Old</p>')).toBe(true);
    const legacy = '<iframe src="//legacy.test"></iframe>';
    expect(validatePageHtml(legacy, legacy)).toBe(true);
    expect(validatePageHtml('New [existing id="1"]', 'Old [existing id="1"]')).toBe(true);
    expect(validatePageHtml('[existing][existing]', '[existing]')).not.toBe(true);
    expect(validatePageHtml('[existing id="2"]', '[existing id="1"]')).not.toBe(true);
    expect(validatePageHtml('<p>New <a href="old/path">Read</a></p>', '<p>Old <a href="old/path">Read</a></p>')).toBe(true);
  });

  it('keeps raw layout containers, classes, ids and styles fixed', () => {
    const original = '<section class="timeline"><div id="item" style="color:red">Old</div></section>';
    expect(validatePageHtml(original.replace('Old', 'New'), original)).toBe(true);
    for (const next of [original.replace('timeline', 'changed'), original.replace('id="item"', ''), original.replace('color:red', 'display:none'), '<p>New</p>']) {
      expect(validatePageHtml(next, original)).not.toBe(true);
    }
  });

  it('lets styled prose be removed or repeated, but no new class or style in', () => {
    const original = '<div class="card"><p class="lead">One</p><p>Two <span style="color:red">red</span></p></div>';
    for (const next of [
      '<div class="card"><p>Two</p></div>',
      '<div class="card"><p class="lead">One</p><p class="lead">More</p><p>Two <span style="color:red">red</span></p></div>',
    ]) expect(validatePageHtml(next, original)).toBe(true);
    for (const next of [original.replace('lead', 'other'), original.replace('color:red', 'position:fixed'), original.replace('<p>Two', '<p id="x">Two'), '<p class="lead">One</p>']) {
      expect(validatePageHtml(next, original)).not.toBe(true);
    }
  });

  it('validates image ids and URL replacements, including CSS injection attempts', () => {
    const row = { path: '0.atts.image', kind: 'image' as const, original: '123' };
    for (const value of ['456', '/image.jpg', 'https://slc.kg/image.jpg']) expect(validatePageText({ ...row, value })).toBe(true);
    for (const value of ['javascript:alert(1)', '//evil.test/image', "https://slc.kg/a');color:red;('"]) expect(validatePageText({ ...row, value })).not.toBe(true);
  });

  it('rejects deleted/reordered rows, changed kinds, forged originals and changed bundle values', () => {
    const baseline = docOf();
    for (const edit of [
      (d: PageDoc) => { d.texts.pop(); },
      (d: PageDoc) => { [d.texts[0], d.texts[1]] = [d.texts[1], d.texts[0]]; },
      (d: PageDoc) => { d.texts[0].kind = 'link'; },
      (d: PageDoc) => { d.texts[0].original = 'forged'; },
    ]) {
      const doc = structuredClone(baseline);
      edit(doc);
      expect(() => applyPageDoc(fixture.page, doc)).toThrow('path');
    }
    const editedBundle = applyPageDoc(fixture.page, {
      ...baseline, texts: baseline.texts.map((row, i) => i ? row : { ...row, value: row.value + ' changed in bundle' }),
    });
    expect(() => applyPageDoc(editedBundle, baseline)).toThrow(baseline.texts[0].path);
    expect(() => applyPageDoc(fixture.page, { ...baseline, text: 'cannot inject plain text' })).toThrow('text');
    expect(() => assertPageIdentity({ ...baseline, lang: 'en' }, baseline)).toThrow('lang');
  });
});

describe('collection hooks protect direct API and draft writes without a database', () => {
  for (const name of ['beforeValidate', 'beforeChange'] as const) {
    it(`${name}: rejects layout/identity changes and malicious values`, async () => {
      const hook = Pages.hooks![name]![0];
      for (const edit of [
        (d: PageDoc) => { d.name = '../other'; },
        (d: PageDoc) => { d.texts.pop(); },
        (d: PageDoc) => { d.texts[0].original = 'forged'; },
        (d: PageDoc) => { d.texts[0].kind = 'link'; },
        (d: PageDoc) => { d.texts[0].value = '<script>alert(1)</script>'; },
      ]) {
        const doc = docOf();
        edit(doc);
        await expect(async () => hook({ data: doc, originalDoc: docOf(), req: { user: { roles: ['admin'] } } } as never)).rejects.toThrow('Page');
      }
      expect(await hook({ data: { title: 'Updated admin label' }, originalDoc: docOf(), req: { user: { roles: ['editor'] } } } as never)).toEqual({ title: 'Updated admin label' });
    });
  }

  it('restricts create/delete to admin and keeps author saves from publishing', async () => {
    for (const role of ['admin', 'editor', 'author', 'operator']) {
      const args = { req: { user: { roles: [role] } } } as never;
      expect(await Pages.access!.create!(args)).toBe(role === 'admin');
      expect(await Pages.access!.delete!(args)).toBe(role === 'admin');
    }
    const doc = { ...docOf(), _status: 'published' as const };
    const result = await Pages.hooks!.beforeChange![0]({ data: doc, originalDoc: { ...docOf(), _status: 'draft' }, req: { user: { roles: ['author'] } } } as never);
    expect(result._status).toBe('draft');
  });
});
