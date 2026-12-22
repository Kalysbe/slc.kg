import fs from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import type { ArrayField, Field } from 'payload';
import type { Lang, MenuItem } from '../content/types.ts';
import { applySiteDocs, siteToDoc, validateSiteLink, type SiteBundle, type SiteDoc } from './siteMapping.ts';

// Collection validation is tested without invoking publishing or any database-backed code.
vi.mock('./publishHooks.ts', () => ({ publishHooks: { afterChange: [], afterDelete: [] } }));
import { FixedFooterControls, SiteSettings, validateSiteSettings } from './collections/SiteSettings.ts';

const bundled: SiteBundle = {
  ...JSON.parse(fs.readFileSync(new URL('../content/header.json', import.meta.url), 'utf8')),
  footer: JSON.parse(fs.readFileSync(new URL('../content/footer.json', import.meta.url), 'utf8')),
};
const langs: Lang[] = ['ky', 'ru', 'en'];
const docOf = (lang: Lang): SiteDoc => siteToDoc(lang, bundled.header[lang], bundled.socialLinks, bundled.footer[lang]);
const filesOf = (docs: SiteDoc[]) => applySiteDocs(bundled, docs);
const allItems = (items: MenuItem[]): MenuItem[] => items.flatMap((item): MenuItem[] => [item, ...allItems(item.children ?? [])]);
const atPath = (value: unknown, path: string): unknown => path.split('.').reduce((current, key) => (current as Record<string, unknown>)[key], value);
const save = (data: Partial<SiteDoc>, originalDoc?: SiteDoc): SiteDoc => validateSiteSettings({ data, originalDoc } as never);
const fieldOf = (name: string): Field => SiteSettings.fields.find((field) => 'name' in field && field.name === name)!;

describe('site data round trip', () => {
  it.each(langs)('preserves every bundled field for %s', (lang) => {
    const doc = docOf(lang);
    const files = filesOf([doc]);
    expect(files['header.json']).toStrictEqual({ socialLinks: bundled.socialLinks, header: bundled.header });
    expect(files['footer.json']).toStrictEqual(bundled.footer);
    expect(doc.social !== undefined).toBe(lang === 'ky');
  });

  it('ignores CMS metadata and document order, and leaves inputs untouched', () => {
    const docs = langs.map(docOf).reverse().map((doc) => ({
      ...doc, id: 42, updatedAt: '2026-12-22T00:00:00Z',
      menu: doc.menu.map((item) => ({ ...item, id: 'cms-row-id' })),
      footerTexts: doc.footerTexts.map((row) => ({ ...row, id: 'footer-row-id' })),
    }));
    const before = structuredClone({ bundled, docs });
    const files = filesOf(docs);
    expect(JSON.stringify(files)).toBe(JSON.stringify({
      'header.json': { socialLinks: bundled.socialLinks, header: bundled.header }, 'footer.json': bundled.footer,
    }));
    expect({ bundled, docs }).toStrictEqual(before);
    expect(filesOf([])).toStrictEqual(files);
  });
});

describe('editable menus', () => {
  it('changes a label while keeping WordPress metadata and CSS classes', () => {
    const doc = docOf('ru');
    doc.menu[0].label = 'Начало';
    const files = filesOf([doc]);
    expect(files['header.json'].header.ru.menu.items[0]).toStrictEqual({ ...bundled.header.ru.menu.items[0], label: 'Начало' });
    expect(files['header.json'].header.ky).toStrictEqual(bundled.header.ky);
    expect(bundled.header.ru.menu.items[0].label).toBe('Главная');
  });

  it('adds, removes, reparents and reorders entries, preserving ids by itemId', () => {
    const doc = docOf('ru');
    const [removed, company, ...rest] = doc.menu;
    const promoted = company.children!.shift()!;
    doc.menu = [...rest.reverse(), { label: 'Новое', href: '/ru/new/', children: [company] }, promoted];
    const items = filesOf([doc])['header.json'].header.ru.menu.items;
    const flat = allItems(items);
    expect(flat.some((item) => item.id === removed.itemId)).toBe(false);
    const newItem = items[items.length - 2];
    expect(newItem).toMatchObject({ type: 'custom', object: 'custom', objectId: newItem.id, label: 'Новое', href: '/ru/new/' });
    expect(allItems(Object.values(bundled.header).flatMap((header) => header.menu.items)).some((item) => item.id === newItem.id)).toBe(false);
    expect(items.at(-1)).toStrictEqual(bundled.header.ru.menu.items[1].children![0]);
    expect(newItem.children![0].id).toBe(company.itemId);
    expect(new Set(flat.map((item) => item.id)).size).toBe(flat.length);
  });

  it('assigns distinct ids across languages, including nested new items', () => {
    const docs = langs.map(docOf);
    for (const doc of docs) doc.menu.push({ label: 'New', href: '/new/', children: [{ label: 'Child', href: '#child' }] });
    const files = filesOf(docs);
    const ids = Object.values(files['header.json'].header).flatMap((header) => allItems(header.menu.items).map((item) => item.id));
    expect(new Set(ids).size).toBe(ids.length);
    expect(filesOf([...docs].reverse())).toStrictEqual(files);
    const separatelySaved = docs.map((doc) => ({ ...doc, menu: save(doc).menu }));
    expect(() => filesOf(separatelySaved)).not.toThrow();
  });

  it('persists a new custom id through subsequent saves and reordering', () => {
    const doc = docOf('ky');
    doc.menu.push({ label: 'New', href: '/new/' });
    const first = save(doc);
    const id = first.menu.at(-1)!.itemId;
    first.menu.reverse();
    const second = save({ menu: first.menu }, { ...doc, menu: first.menu });
    expect(second.menu[0].itemId).toBe(id);
    expect(filesOf([{ ...doc, menu: second.menu }])['header.json'].header.ky.menu.items[0]).toMatchObject({ id, objectId: id, type: 'custom', object: 'custom' });
  });

  it('rejects duplicate item ids and duplicate language documents', () => {
    const doc = docOf('en');
    doc.menu.push(structuredClone(doc.menu[0]));
    expect(() => filesOf([doc])).toThrow(/Duplicate menu itemId/);
    expect(() => filesOf([docOf('ky'), docOf('ky')])).toThrow(/Duplicate site language/);
  });
});

describe('footer copy and repeated contacts', () => {
  it('shows a matching contact once and applies its text and link to desktop and mobile', () => {
    const doc = docOf('ky');
    const textRows = doc.footerTexts.filter((row) => row.kind === 'text' && row.original === '0312 43-01-12');
    const linkRows = doc.footerTexts.filter((row) => row.kind === 'link' && row.original === 'tel:0312430112');
    expect(textRows).toHaveLength(1);
    expect(linkRows).toHaveLength(1);
    textRows[0].value = 'Новый телефон';
    linkRows[0].value = 'tel:+996555123456';
    const footer = filesOf([doc])['footer.json'].ky;
    const rows = footer.sections[0].rows;
    expect(rows[0].columns[0].elements[2]).toMatchObject({ text: 'Новый телефон', href: 'tel:+996555123456' });
    expect(rows[1].columns[0].elements[2]).toMatchObject({ text: 'Новый телефон', href: 'tel:+996555123456' });
  });

  it('keeps text and links separate when their original strings are equal', () => {
    const doc = docOf('ru');
    const original = 'Электронная почта доверия: ishenim@slc.kg';
    const text = doc.footerTexts.find((row) => row.kind === 'text' && row.original === original)!;
    const link = doc.footerTexts.find((row) => row.kind === 'link' && row.original === original)!;
    text.value = 'Свяжитесь с нами';
    const footer = filesOf([doc])['footer.json'].ru;
    expect(atPath(footer, text.path)).toBe(text.value);
    expect(atPath(footer, link.path)).toBe(original);
  });

  it('edits headings, bold licence text, footer menu labels and social destinations', () => {
    const doc = docOf('ky');
    for (const row of doc.footerTexts.filter((row) => row.path.endsWith('.strong') || row.path === 'menu.items.0.label' || row.path.endsWith('.superheadline'))) row.value = 'Обновлено';
    const social = doc.footerTexts.find((row) => row.kind === 'link' && row.original.includes('instagram.com'))!;
    social.value = 'https://www.instagram.com/new-account';
    const footer = filesOf([doc])['footer.json'].ky;
    expect(atPath(footer, doc.footerTexts.find((row) => row.path.endsWith('.strong'))!.path)).toBe('Обновлено');
    expect(footer.menu!.items[0].label).toBe('Обновлено');
    for (const row of footer.sections[0].rows) {
      expect(row.columns.flatMap((column) => column.elements).some((element) => element.type === 'social' && element.href === social.value)).toBe(true);
    }
    expect(doc.footerTexts.every((row) => !/\.(id|glyph|color|background|iconSet|htmlId|type)$/.test(row.path))).toBe(true);
  });

  it('does not cascade edits when a new value equals another original', () => {
    const doc = docOf('ky');
    const [first, second] = doc.footerTexts.filter((row) => row.kind === 'text');
    first.value = second.original;
    second.value = 'Other text';
    const footer = filesOf([doc])['footer.json'].ky;
    expect(atPath(footer, first.path)).toBe(second.original);
    expect(atPath(footer, second.path)).toBe('Other text');
  });

  it.each(['path', 'original', 'kind'] as const)('rejects stale %s with the offending path in the error', (field) => {
    const doc = docOf('ru');
    const path = doc.footerTexts[0].path;
    if (field === 'kind') doc.footerTexts[0].kind = 'link';
    else doc.footerTexts[0][field] = 'does-not-match';
    expect(() => filesOf([doc])).toThrow(field === 'path' ? /does-not-match/ : path);
  });

  it.each(['add', 'remove', 'reorder'])('rejects footer row %s in the mapper and collection hook', (operation) => {
    const doc = docOf('ru');
    if (operation === 'add') doc.footerTexts.push({ ...doc.footerTexts[0], path: 'invented.path' });
    if (operation === 'remove') doc.footerTexts.shift();
    if (operation === 'reorder') doc.footerTexts.reverse();
    expect(() => filesOf([doc])).toThrow(/path/);
    expect(() => save(doc, docOf('ru'))).toThrow(/path/);
  });
});

describe('link validation', () => {
  it.each(['https://example.com', 'http://example.com/a', 'mailto:info@slc.kg', 'tel:+996555123456', '#', '#contacts', '/', '/ru/контакты/?x=1#location'])('accepts %s', (href) => {
    expect(validateSiteLink(href)).toBe(true);
    const doc = docOf('ru');
    doc.menu[0].href = href;
    doc.social = [];
    expect(filesOf([doc])['header.json'].header.ru.menu.items[0].href).toBe(href);
  });

  it.each(['javascript:alert(1)', 'data:text/html,test', 'ftp://example.com', '//example.com', '///example.com', '/\\evil.example', 'relative/path', 'https://', 'http:/example.com', 'https://[invalid', 'mailto:', 'tel:', ' https://example.com', '/a b', '/a\n', '/a\u0000', '', null])('rejects a changed or new link %j in menus, footer and social links', (href) => {
    expect(validateSiteLink(href)).toEqual(expect.any(String));
    const menu = docOf('ru');
    menu.menu[0].href = href;
    expect(() => filesOf([menu])).toThrow(/href/);
    const footer = docOf('ru');
    const link = footer.footerTexts.find((row) => row.kind === 'link')!;
    link.value = href as string;
    expect(() => filesOf([footer])).toThrow(link.path);
    const social = docOf('ky');
    social.social![0].href = href as string;
    expect(() => filesOf([social])).toThrow(/social.0.href/);
  });

  it('accepts invalid legacy values unchanged, but refuses changes or copying them to new items', () => {
    const doc = docOf('ru');
    const link = doc.footerTexts.find((row) => row.kind === 'link' && validateSiteLink(row.original) !== true)!;
    expect(link).toBeDefined();
    expect(() => filesOf([doc])).not.toThrow();
    doc.menu.push({ label: 'Copied invalid link', href: link.original });
    expect(() => filesOf([doc])).toThrow(/href/);
    doc.menu.pop();
    link.value += ' changed';
    expect(() => filesOf([doc])).toThrow(link.path);
    link.value = 'mailto:ishenim@slc.kg';
    expect(() => filesOf([doc])).not.toThrow();
    const parent = doc.menu.find((item) => item.href === null)!;
    expect(parent).toBeDefined();
    parent.label = 'New parent label';
    expect(() => filesOf([doc])).not.toThrow();
    parent.href = '';
    expect(() => filesOf([doc])).toThrow(/href/);
  });
});

describe('social settings and collection access', () => {
  it('edits, reorders, adds and removes social links with the right icon metadata', () => {
    const doc = docOf('ky');
    doc.social = [
      { network: 'instagram', href: 'https://instagram.com/new' },
      { network: 'whatsapp', href: 'https://wa.me/996555123456' },
    ];
    const social = filesOf([doc])['header.json'].socialLinks;
    expect(social[0]).toStrictEqual({ ...bundled.socialLinks[2], href: doc.social[0].href });
    expect(social[1]).toMatchObject({ href: doc.social[1].href, iconSet: 'fontawesome', glyph: '\uf232' });
    expect(filesOf([{ ...doc, social: [] }])['header.json'].socialLinks).toStrictEqual([]);
    expect(() => filesOf([{ ...docOf('en'), social: doc.social }])).toThrow(/ky document/);
    expect(() => filesOf([{ ...doc, social: [{ network: 'unknown', href: '/ok' }] } as never])).toThrow(/unknown network/);
  });

  it.each(['admin', 'editor', 'author', 'operator', undefined])('restricts %s', async (role) => {
    const args = { req: { user: role ? { roles: [role] } : null } } as never;
    expect(await SiteSettings.access!.read!(args)).toBe(!!role);
    expect(await SiteSettings.access!.update!(args)).toBe(role === 'admin' || role === 'editor');
    expect(await SiteSettings.access!.create!(args)).toBe(role === 'admin');
    expect(await SiteSettings.access!.delete!(args)).toBe(role === 'admin');
  });

  it('locks language and footer structure in admin settings and server validation', () => {
    expect(fieldOf('lang')).toMatchObject({ unique: true, admin: { readOnly: true } });
    expect(SiteSettings.versions).toBe(false);
    const field = fieldOf('footerTexts') as ArrayField;
    expect(field.admin?.isSortable).toBe(false);
    expect(field.admin?.components?.beforeInput).toBeDefined();
    expect(FixedFooterControls().props.children).toContain('.array-actions');
    expect(FixedFooterControls().props.children).toContain('.array-field__add-row');
    expect(() => save({ lang: 'en' }, docOf('ru'))).toThrow(/read-only/);
    const doc = docOf('ky');
    expect(() => save(doc)).not.toThrow();
    const children = (fieldOf('menu') as ArrayField).fields.find((field) => 'name' in field && field.name === 'children');
    expect(children).toMatchObject({ type: 'array' });
  });
});
