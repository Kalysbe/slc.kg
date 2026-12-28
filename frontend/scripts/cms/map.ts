// Figures of the map (src/content/kmap.json) and the date of their report → CMS; part of npm run cms:import.
// Only into an empty section; --force brings every place back to WordPress' figures, removed ones too.
import { getPayload } from 'payload';
import config from '../../src/payload.config.ts';
import { placeToDoc } from '../../src/cms/mapMapping.ts';
import { readBundled } from '../../src/content/store.ts';
import type { KmapData } from '../../src/lib/kmap.ts';

/** What WordPress printed under the map (noon UTC: the same day in Bishkek). */
const REPORT_DATE = '2026-03-11T12:00:00.000Z';

const force = process.argv.includes('--force');
const payload = await getPayload({ config });
const collection = 'map-figures';
const { docs } = await payload.find({ collection, pagination: false, depth: 0, overrideAccess: true, select: { wpId: true } });
const known = new Map(docs.map((d) => [d.wpId, d.id]));
const count = { created: 0, updated: 0, skipped: 0 };
for (const place of readBundled<KmapData>('kmap.json').places) {
  const data = placeToDoc(place) as never;
  const id = known.get(place.id);
  // A place missing from a filled section was removed in the admin panel (say, merged with its double).
  if (known.size && !force) count.skipped++;
  else if (id) {
    await payload.update({ collection, id, data, overrideAccess: true });
    count.updated++;
  } else {
    // Straight to the database: a few places of WordPress share a territory code, which the form refuses.
    await payload.db.create({ collection, data });
    count.created++;
  }
}
const report = await payload.findGlobal({ slug: 'map-report', depth: 0, overrideAccess: true });
if (!report.date || force) await payload.updateGlobal({ slug: 'map-report', data: { date: REPORT_DATE }, overrideAccess: true });
console.log(`map import: ${count.created} created, ${count.updated} updated, ${count.skipped} left alone`);
process.exit(0);
