import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { SupplierTable } from '../content/suppliers.ts';
import { SupplierTables, validateSupplierLink } from './collections/SupplierTables.ts';
import { toSupplierDoc, toSupplierTables } from './suppliersMapping.ts';

const tables = JSON.parse(fs.readFileSync(new URL('../content/suppliers.json', import.meta.url), 'utf8')) as Record<string, SupplierTable>;
const emptyFields = { name: '', description: '', phone: '', link: '' };

describe('supplier tables survive the trip through the CMS unchanged', () => {
  it.each([3895, 3899, 3901])('table %i', (wpId) => {
    const table = tables[wpId];
    expect(table.rows).toHaveLength(38);
    expect(JSON.stringify(toSupplierTables([toSupplierDoc(wpId, table)])[wpId])).toBe(JSON.stringify(table));
    for (const row of table.rows) {
      expect(row.name.trim()).not.toBe('');
      expect(validateSupplierLink(row.link)).toBe(true);
    }
  });

  it('exports the complete registry in the original JSON shape, without CMS metadata', () => {
    const docs = Object.entries(tables).map(([wpId, table]) => ({
      ...toSupplierDoc(Number(wpId), table), id: Number(wpId) + 1, updatedAt: '2026-12-22T00:00:00.000Z',
      // Database fields need not come back in the same order; array rows also acquire CMS ids.
      headers: Object.fromEntries(Object.entries(table.headers).reverse()),
      rows: table.rows.map((row, i) => ({ id: String(i), link: row.link, phone: row.phone, description: row.description, name: row.name })),
    }));
    expect(JSON.stringify(toSupplierTables(docs.reverse()))).toBe(JSON.stringify(tables));
  });
});

describe('missing supplier values', () => {
  it('normalizes null and missing text fields on import and export', () => {
    const table = { title: null, headers: { name: null, phone: null }, rows: [{ name: null, description: null }, {}, null] };
    const normalized = { title: '', headers: emptyFields, rows: [emptyFields, emptyFields, emptyFields] };
    expect(toSupplierDoc(3895, table)).toEqual({ wpId: 3895, ...normalized });
    expect(toSupplierTables([{ wpId: 3895, ...table }])).toEqual({ '3895': normalized });
  });

  it.each([null, undefined, {}, { headers: null, rows: null }])('normalizes absent groups and arrays: %j', (table) => {
    const normalized = { title: '', headers: emptyFields, rows: [] };
    expect(toSupplierDoc(3895, table)).toEqual({ wpId: 3895, ...normalized });
    expect(toSupplierTables([{ wpId: 3895, ...table }])).toEqual({ '3895': normalized });
  });

  it('exports no tables when there are no documents', () => {
    expect(toSupplierTables([])).toEqual({});
  });

  it.each([0, -1, 1.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1])('rejects invalid WordPress ids: %s', (wpId) => {
    expect(() => toSupplierDoc(wpId, {})).toThrow(/Invalid supplier table WordPress id/);
    expect(() => toSupplierTables([{ wpId }])).toThrow(/Invalid supplier table WordPress id/);
  });

  it('rejects duplicate ids instead of silently losing a table', () => {
    expect(() => toSupplierTables([{ wpId: 3895 }, { wpId: 3895 }])).toThrow(/Duplicate supplier table/);
  });
});

describe('supplier link validation', () => {
  it.each([
    null, undefined, '', 'https://example.com/', 'http://example.com', 'HTTPS://example.com/path?x=1#section',
    'https://ar.kg/%20', 'https://shantui.kg/%20%20%20', '/', '/ru/suppliers/', '/ru/поставщики/?x=1#table',
  ])('accepts %j', (value) => {
    expect(validateSupplierLink(value)).toBe(true);
  });

  it.each([
    'javascript:alert(1)', 'JaVaScRiPt:alert(1)', 'data:text/html,test', 'vbscript:msgbox(1)', 'file:///etc/passwd',
    'ftp://example.com', 'mailto:info@example.com', 'tel:+996123456789', '#table', 'example.com',
    '//example.com/path', '///example.com', '/\\example.com', '\\example.com', '/path\\file',
    'https://', 'http:/example.com', 'https://[invalid', ' https://example.com', 'https://example.com/a b',
    '/\n/evil.example', '/\t/evil.example', '/path\u0000', 'java\nscript:alert(1)', 123, {}, [],
  ])('rejects %j', (value) => {
    expect(validateSupplierLink(value)).toEqual(expect.any(String));
  });
});

describe('supplier table access', () => {
  it.each(['admin', 'editor', 'author', 'operator', undefined])('restricts %s', async (role) => {
    const args = { req: { user: role ? { roles: [role] } : null } } as never;
    expect(await SupplierTables.access!.read!(args)).toBe(!!role);
    expect(await SupplierTables.access!.update!(args)).toBe(role === 'admin' || role === 'editor');
    expect(await SupplierTables.access!.create!(args)).toBe(role === 'admin');
    expect(await SupplierTables.access!.delete!(args)).toBe(role === 'admin');
  });
});
