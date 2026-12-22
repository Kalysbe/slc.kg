// Supplier tables between the site's JSON and the CMS. No runtime imports from the site loader:
// this module also runs under Node's native TypeScript support in the import script.
import type { SupplierRow, SupplierTable } from '../content/suppliers.ts';

type SupplierFields = { [K in keyof SupplierRow]?: string | null };
type SupplierTableInput = {
  title?: string | null;
  headers?: SupplierFields | null;
  rows?: (SupplierFields | null)[] | null;
};

export type SupplierDoc = SupplierTableInput & { wpId: number };

const fieldsOf = (fields?: SupplierFields | null): SupplierRow => ({
  name: fields?.name ?? '',
  description: fields?.description ?? '',
  phone: fields?.phone ?? '',
  link: fields?.link ?? '',
});

/** Explicit fields discard CMS row ids and timestamps and preserve the legacy JSON field order. */
const tableOf = (table?: SupplierTableInput | null): SupplierTable => ({
  title: table?.title ?? '',
  headers: fieldsOf(table?.headers),
  rows: (table?.rows ?? []).map(fieldsOf),
});

function checkWpId(wpId: number): void {
  if (!Number.isSafeInteger(wpId) || wpId < 1) throw new Error(`Invalid supplier table WordPress id: ${wpId}`);
}

export function toSupplierDoc(wpId: number, table: SupplierTableInput | null | undefined): SupplierDoc {
  checkWpId(wpId);
  return { wpId, ...tableOf(table) };
}

export function toSupplierTables(docs: SupplierDoc[]): Record<string, SupplierTable> {
  const tables: Record<string, SupplierTable> = {};
  for (const doc of docs) {
    checkWpId(doc.wpId);
    if (Object.hasOwn(tables, doc.wpId)) throw new Error(`Duplicate supplier table WordPress id: ${doc.wpId}`);
    tables[doc.wpId] = tableOf(doc);
  }
  return tables;
}
