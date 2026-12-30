// Pure conversion between the bundled site data and one CMS document per language.
import type { FooterContent, HeaderContent, Lang, MenuItem, SocialLink } from '../content/types.ts';

export type SiteMenuItem = {
  itemId?: number | null;
  label: string;
  href: string | null;
  children?: SiteMenuItem[] | null;
};
export type FooterText = { path: string; kind: 'text' | 'link'; value: string; original: string };
export type SocialNetwork = 'facebook' | 'telegram' | 'instagram' | 'whatsapp';
export type SiteDoc = {
  lang: Lang;
  menu: SiteMenuItem[];
  footerTexts: FooterText[];
  social?: { href: string; network: SocialNetwork }[] | null;
};
export type SiteBundle = {
  header: Record<Lang, HeaderContent>;
  socialLinks: SocialLink[];
  footer: Record<Lang, FooterContent>;
};

const LANGS: Lang[] = ['ky', 'ru', 'en'];
const ICONS: Record<SocialNetwork, Omit<SocialLink, 'href'>> = {
  facebook: { iconSet: 'fontawesome5brands', glyph: '\uf39e' },
  telegram: { iconSet: 'fontawesome', glyph: '\uf2c6' },
  instagram: { iconSet: 'fontawesome', glyph: '\uf16d' },
  whatsapp: { iconSet: 'fontawesome', glyph: '\uf232' },
};

function networkOf(link: SocialLink): SocialNetwork {
  const network = (Object.keys(ICONS) as SocialNetwork[]).find((name) => ICONS[name].glyph === link.glyph);
  if (!network) throw new Error(`Unknown social network glyph: ${link.glyph}`);
  return network;
}

/** Invalid legacy values are allowed only at the same item/slot, while unchanged. */
export function validateSiteLink(value: unknown, original?: string | null): true | string {
  if (original !== undefined && value === original) return true;
  const error = 'Укажите http(s), mailto, tel, #якорь или путь с одним / / Enter http(s), mailto, tel, #anchor or a path starting with a single /';
  if (typeof value !== 'string' || !value || /[\s\\\u0000-\u001f\u007f]/.test(value)) return error;
  if (value.startsWith('#')) return true;
  if (value.startsWith('/')) return !value.startsWith('//') || error;
  if (/^(mailto|tel):.+$/i.test(value)) return true;
  if (!/^https?:\/\//i.test(value)) return error;
  try { return !!new URL(value).hostname || error; } catch { return error; }
}

function checkLink(value: unknown, original: string | null | undefined, path: string): void {
  const result = validateSiteLink(value, original);
  if (result !== true) throw new Error(`${path}: ${result} (${String(value)})`);
}

type Slot = { path: string; kind: FooterText['kind']; value: string; set: (value: string) => void };

/** Only copy and link destinations, never layout, ids, colours, image assets or icon glyphs. */
function footerSlots(footer: FooterContent): Slot[] {
  const slots: Slot[] = [];
  const add = (path: string, kind: Slot['kind'], value: string | undefined | null, set: Slot['set']) => {
    if (typeof value === 'string') slots.push({ path, kind, value, set });
  };
  footer.sections.forEach((section, s) => section.rows.forEach((row, r) => row.columns.forEach((column, c) => {
    column.elements.forEach((element, e) => {
      const path = `sections.${s}.rows.${r}.columns.${c}.elements.${e}`;
      if (element.type === 'heading' || element.type === 'contact') {
        add(`${path}.text`, 'text', element.text, (value) => { element.text = value; });
      }
      if (element.type === 'heading') {
        add(`${path}.superheadline`, 'text', element.superheadline, (value) => { element.superheadline = value; });
      }
      if (element.type === 'contact' || element.type === 'social') {
        add(`${path}.href`, 'link', element.href, (value) => { element.href = value; });
      }
      if (element.type === 'text') element.parts.forEach((part, p) => {
        if (typeof part === 'string') {
          add(`${path}.parts.${p}`, 'text', part, (value) => { element.parts[p] = value; });
        } else {
          add(`${path}.parts.${p}.strong`, 'text', part.strong, (value) => { part.strong = value; });
        }
      });
    });
  })));
  const menuSlots = (items: MenuItem[], path: string) => items.forEach((item, i) => {
    add(`${path}.${i}.label`, 'text', item.label, (value) => { item.label = value; });
    add(`${path}.${i}.href`, 'link', item.href, (value) => { item.href = value; });
    if (item.children) menuSlots(item.children, `${path}.${i}.children`);
  });
  if (footer.menu) menuSlots(footer.menu.items, 'menu.items');
  return slots;
}

const slotKey = (slot: Pick<Slot, 'kind' | 'value'>) => JSON.stringify([slot.kind, slot.value]);
function footerRows(footer: FooterContent): FooterText[] {
  const seen = new Set<string>();
  return footerSlots(footer).flatMap((slot) => {
    const key = slotKey(slot);
    if (seen.has(key)) return [];
    seen.add(key);
    return [{ path: slot.path, kind: slot.kind, value: slot.value, original: slot.value }];
  });
}

const menuToDoc = (items: MenuItem[]): SiteMenuItem[] => items.map((item) => ({
  itemId: item.id, label: item.label, href: item.href, children: menuToDoc(item.children ?? []),
}));

export function siteToDoc(lang: Lang, header: HeaderContent, socialLinks: SocialLink[], footer: FooterContent): SiteDoc {
  if (!LANGS.includes(lang) || header.lang !== lang) throw new Error(`Invalid site language: ${lang}`);
  return {
    lang, menu: menuToDoc(header.menu.items), footerTexts: footerRows(footer),
    ...(lang === 'ky' ? { social: socialLinks.map((link) => ({ href: link.href, network: networkOf(link) })) } : {}),
  };
}

const walkMenu = (items: MenuItem[]): MenuItem[] => items.flatMap((item): MenuItem[] => [item, ...walkMenu(item.children ?? [])]);
const walkDocMenu = (items: SiteMenuItem[]): SiteMenuItem[] => {
  if (!Array.isArray(items)) throw new Error('menu: expected an array');
  return items.flatMap((item): SiteMenuItem[] => {
    if (!item || typeof item !== 'object') throw new Error('menu: invalid item');
    return [item, ...walkDocMenu(item.children ?? [])];
  });
};

export function applySiteDocs(bundled: SiteBundle, docs: SiteDoc[]): {
  'header.json': Pick<SiteBundle, 'header' | 'socialLinks'>;
  'footer.json': SiteBundle['footer'];
} {
  const result = structuredClone(bundled);
  const byLang = new Map<Lang, SiteDoc>();
  for (const doc of docs) {
    if (!LANGS.includes(doc.lang)) throw new Error(`Invalid site language: ${doc.lang}`);
    if (byLang.has(doc.lang)) throw new Error(`Duplicate site language: ${doc.lang}`);
    byLang.set(doc.lang, doc);
  }
  const originalIds = new Map<number, Lang>();
  const reserved = new Set<number>();
  for (const lang of LANGS) {
    for (const item of walkMenu(bundled.header[lang].menu.items)) {
      originalIds.set(item.id, lang);
      reserved.add(item.id);
    }
    for (const item of walkMenu(bundled.footer[lang].menu?.items ?? [])) reserved.add(item.id);
  }
  const suppliedIds = new Set<number>();
  for (const doc of docs) for (const item of walkDocMenu(doc.menu)) {
    if (item.itemId == null) continue;
    const id = item.itemId;
    if (!Number.isSafeInteger(id) || id < 1) throw new Error(`Invalid menu itemId: ${id}`);
    if (suppliedIds.has(id)) throw new Error(`Duplicate menu itemId: ${id}`);
    if (originalIds.has(id) && originalIds.get(id) !== doc.lang) throw new Error(`menu itemId ${id} belongs to ${originalIds.get(id)}`);
    if (reserved.has(id) && !originalIds.has(id)) throw new Error(`Reserved menu itemId: ${id}`);
    suppliedIds.add(id);
  }
  suppliedIds.forEach((id) => reserved.add(id));
  let nextId = Math.max(0, ...reserved) + 1;
  const allocateId = (lang: Lang) => {
    // Separate language namespaces also keep ids unique when documents are saved individually.
    while (nextId % LANGS.length !== LANGS.indexOf(lang)) nextId++;
    if (!Number.isSafeInteger(nextId)) throw new Error('No unique menu ids available');
    return nextId++;
  };

  for (const lang of LANGS) {
    const doc = byLang.get(lang);
    if (!doc) continue;
    const originals = new Map(walkMenu(bundled.header[lang].menu.items).map((item) => [item.id, item]));
    const applyMenu = (items: SiteMenuItem[], path: string): MenuItem[] => items.map((item, i) => {
      const at = `${path}.${i}`;
      if (typeof item.label !== 'string' || !item.label.trim()) throw new Error(`${at}.label: expected a label`);
      const original = item.itemId == null ? undefined : originals.get(item.itemId);
      checkLink(item.href, original?.href, `${at}.href`);
      const id = original?.id ?? item.itemId ?? allocateId(lang);
      const mapped: MenuItem = original ? structuredClone(original) : { id, type: 'custom', object: 'custom', objectId: id, label: '', href: null };
      mapped.label = item.label;
      mapped.href = item.href;
      const children = applyMenu(item.children ?? [], `${at}.children`);
      if (children.length || original?.children) mapped.children = children;
      else delete mapped.children;
      return mapped;
    });
    result.header[lang].menu.items = applyMenu(doc.menu, `${lang}.menu`);

    const expected = footerRows(bundled.footer[lang]);
    if (!Array.isArray(doc.footerTexts)) throw new Error(`${lang}.footerTexts: expected rows`);
    if (doc.footerTexts.length !== expected.length) {
      const missing = expected.find((row) => !doc.footerTexts.some((actual) => actual?.path === row.path));
      const extra = doc.footerTexts.find((row) => !expected.some((actual) => actual.path === row?.path));
      throw new Error(`${lang}.footerTexts: fixed rows; path ${missing?.path ?? extra?.path ?? 'row count'}`);
    }
    const slots = footerSlots(result.footer[lang]);
    doc.footerTexts.forEach((row, i) => {
      const before = expected[i];
      if (!row || row.path !== before.path) throw new Error(`${lang}.footerTexts path ${row?.path}: expected ${before.path} (fixed order)`);
      if (row.kind !== before.kind) throw new Error(`${lang}.${row.path}: kind no longer matches`);
      if (row.original !== before.original) throw new Error(`${lang}.${row.path}: original no longer matches: ${row.original}`);
      if (typeof row.value !== 'string') throw new Error(`${lang}.${row.path}: expected a string`);
      if (row.kind === 'link') checkLink(row.value, before.original, `${lang}.${row.path}`);
      // Slots were captured before any edits, so newly equal values cannot cause cascading edits.
      slots.filter((slot) => slot.kind === row.kind && slot.value === row.original).forEach((slot) => slot.set(row.value));
    });

    if (lang !== 'ky') {
      if (doc.social?.length) throw new Error(`${lang}.social: social links belong to the ky document`);
    } else if (doc.social !== undefined) {
      if (!Array.isArray(doc.social)) throw new Error('ky.social: expected an array');
      result.socialLinks = doc.social.map((link, i) => {
        if (!link || !Object.hasOwn(ICONS, link.network)) throw new Error(`ky.social.${i}: unknown network ${link?.network}`);
        const original = bundled.socialLinks.find((old) => networkOf(old) === link.network);
        checkLink(link.href, original?.href, `ky.social.${i}.href`);
        return { ...(original ?? ICONS[link.network]), href: link.href };
      });
    }
  }
  return { 'header.json': { socialLinks: result.socialLinks, header: result.header }, 'footer.json': result.footer };
}
