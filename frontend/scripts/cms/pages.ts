// Bundled site pages → Payload. Run with Node's native TypeScript support after wiring the collection:
//   node scripts/cms/pages.ts import [--force]
// The caller supplies the CMS environment. This script does not load environment files itself.
import fs from 'node:fs';
import path from 'node:path';
import type { CollectionSlug } from 'payload';
import { pageToDoc, type PageInfo } from '../../src/cms/pagesMapping.ts';
import type { PageEntry } from '../../src/content/pages/served.ts';
import type { BbPageFull } from '../../src/content/pages/load.ts';

const PAGES_DIR = path.resolve(import.meta.dirname, '../../src/content/pages');
const readJson = <T>(file: string): T => JSON.parse(fs.readFileSync(file, 'utf8'));

async function importPages(force: boolean) {
  // Validate arguments before importing the CMS config or opening any database connection.
  const { getPayload } = await import('payload');
  const { default: config } = await import('../../src/payload.config.ts');
  const payload = await getPayload({ config });
  try {
    const entries = readJson<PageEntry[]>(path.join(PAGES_DIR, 'manifest.json'));
    const infos = readJson<PageInfo[]>(path.join(PAGES_DIR, 'info.json'));
    let created = 0;
    let updated = 0;
    let skipped = 0;
    for (const entry of entries) {
      const found = await payload.find({
        collection: 'pages' as CollectionSlug, where: { wpId: { equals: entry.wpId } },
        limit: 1, depth: 0, draft: true, overrideAccess: true,
      });
      if (found.docs[0] && !force) { skipped++; continue; }
      const page = readJson<BbPageFull>(path.join(PAGES_DIR, entry.lang, `${entry.name}.json`));
      const info = infos.find((i) => i.wpId === entry.wpId && i.lang === entry.lang);
      if (!info) throw new Error(`Page ${entry.lang}/${entry.name}: missing page info`);
      const data = pageToDoc(entry, page, info);
      if (found.docs[0]) {
        await payload.update({ collection: 'pages' as CollectionSlug, id: found.docs[0].id, data: data as never, overrideAccess: true });
        updated++;
      } else {
        await payload.create({ collection: 'pages' as CollectionSlug, data: data as never, overrideAccess: true });
        created++;
      }
    }
    console.log(`pages import: ${created} created, ${updated} updated, ${skipped} left unchanged (of ${entries.length})`);
  } finally {
    await payload.destroy();
  }
}

const [command, ...flags] = process.argv.slice(2);
if (command === 'import' && flags.every((flag) => flag === '--force')) await importPages(flags.includes('--force'));
else {
  console.error('usage: node scripts/cms/pages.ts import [--force]');
  process.exitCode = 1;
}
