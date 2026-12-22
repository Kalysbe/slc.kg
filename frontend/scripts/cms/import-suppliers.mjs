// src/content/suppliers.json → CMS (by WordPress id; existing tables are skipped unless --force).
// Run with DATABASE_URL and PAYLOAD_SECRET available to the process:
//   node scripts/cms/import-suppliers.mjs [--force]
import fs from 'node:fs';
import path from 'node:path';
import { getPayload } from 'payload';
import { toSupplierDoc } from '../../src/cms/suppliersMapping.ts';

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const SUPPLIERS_FILE = path.join(ROOT, 'src', 'content', 'suppliers.json');
const collection = /** @type {import('payload').CollectionSlug} */ ('supplier-tables');

async function importSuppliers() {
  const args = process.argv.slice(2);
  if (args.some((arg) => arg !== '--force')) throw new Error('usage: node scripts/cms/import-suppliers.mjs [--force]');
  const force = args.includes('--force');
  const tables = JSON.parse(fs.readFileSync(SUPPLIERS_FILE, 'utf8'));
  const docs = Object.entries(tables).map(([wpId, table]) => toSupplierDoc(Number(wpId), table));
  const { default: config } = await import('../../src/payload.config.ts');
  const payload = await getPayload({ config });
  let created = 0;
  let updated = 0;
  let skipped = 0;
  try {
    for (const data of docs) {
      const found = await payload.find({ collection, where: { wpId: { equals: data.wpId } }, limit: 1, depth: 0, overrideAccess: true });
      if (found.docs[0]) {
        if (!force) { skipped++; continue; }
        await payload.update({ collection, id: found.docs[0].id, data: /** @type {never} */ (data), overrideAccess: true });
        updated++;
      } else {
        await payload.create({ collection, data: /** @type {never} */ (data), overrideAccess: true });
        created++;
      }
    }
    console.log(`supplier tables import: ${created} created, ${updated} updated, ${skipped} skipped (of ${docs.length})`);
  } finally {
    await payload.destroy();
  }
}

await importSuppliers();
