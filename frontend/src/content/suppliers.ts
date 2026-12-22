// Supplier registries (one table per language), shown by the [suppliers_table id=…] shortcode.
// Data: suppliers.json, extracted once from WordPress (scripts/legacy/extract-suppliers.mjs), then kept in the admin panel.
import { readContent } from './store';

export type SupplierRow = { name: string; description: string; phone: string; link: string };
export type SupplierTable = {
  title: string;
  headers: { name: string; description: string; phone: string; link: string };
  rows: SupplierRow[];
};

export const supplierTable = (id: number) => readContent<Record<string, SupplierTable>>('suppliers.json')[id] as SupplierTable | undefined;
