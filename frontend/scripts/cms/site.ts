// Bundled menus and contacts → CMS. Existing language documents are left alone unless --force.
//   node scripts/cms/site.ts import [--force]
// Needs DATABASE_URL and PAYLOAD_SECRET in the process; run only after wiring the collection.
import fs from 'node:fs';
import { getPayload, type CollectionSlug } from 'payload';
import { siteToDoc, type SiteBundle } from '../../src/cms/siteMapping.ts';

const args = process.argv.slice(2);
if (args[0] !== 'import' || args.slice(1).some((arg) => arg !== '--force')) {
  throw new Error('usage: node scripts/cms/site.ts import [--force]');
}
const force = args.includes('--force');
const bundled: SiteBundle = {
  ...JSON.parse(fs.readFileSync(new URL('../../src/content/header.json', import.meta.url), 'utf8')),
  footer: JSON.parse(fs.readFileSync(new URL('../../src/content/footer.json', import.meta.url), 'utf8')),
};
const docs = (['ky', 'ru', 'en'] as const).map((lang) => siteToDoc(lang, bundled.header[lang], bundled.socialLinks, bundled.footer[lang]));
// The generated collection types are wired separately.
const collection = 'site-settings' as CollectionSlug;
const { default: config } = await import('../../src/payload.config.ts');
const payload = await getPayload({ config });
let created = 0;
let updated = 0;
let skipped = 0;
try {
  for (const data of docs) {
    const found = await payload.find({ collection, where: { lang: { equals: data.lang } }, limit: 1, depth: 0, overrideAccess: true });
    if (found.docs[0]) {
      if (!force) { skipped++; continue; }
      await payload.update({ collection, id: found.docs[0].id, data: data as never, overrideAccess: true });
      updated++;
    } else {
      await payload.create({ collection, data: data as never, overrideAccess: true });
      created++;
    }
  }
  console.log(`site settings import: ${created} created, ${updated} updated, ${skipped} skipped (of ${docs.length})`);
} finally {
  await payload.destroy();
}
