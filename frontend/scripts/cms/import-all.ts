// Everything the site shows → the CMS, then one publication: npm run cms:import [-- --force]
// Records already in the CMS are left alone; --force overwrites them with the content of src/content.
// The WordPress library is separate: npm run cms:media (it needs the WordPress files and database).
// Each import runs in its own process: Payload keeps its database pool open until the process ends.
import { spawnSync } from 'node:child_process';
import path from 'node:path';

const force = process.argv.includes('--force') ? ['--force'] : [];
const steps = [
  ['news.ts', 'import', ...force],
  ['import-suppliers.mjs', ...force],
  ['pages.ts', 'import', ...force],
  ['site.ts', 'import', ...force],
  ['map.ts', ...force],
  ['news.ts', 'publish'],
];
for (const [script, ...args] of steps) {
  const { status } = spawnSync(process.execPath, ['--no-warnings', path.join(import.meta.dirname, script), ...args], { stdio: 'inherit' });
  if (status !== 0) {
    console.error(`${script} failed; the steps before it are done, it is safe to run again`);
    process.exit(1);
  }
}
