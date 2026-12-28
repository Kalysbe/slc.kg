// npm run cms:migration -- <name>: writes a migration for the collections' changes (src/migrations).
// `payload migrate:create` writes extensionless and value-style type imports, which Node's native
// TypeScript support (how the Payload CLI runs in this project) cannot load; they are corrected here.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const name = process.argv[2];
if (!/^[a-z][a-z0-9_-]*$/.test(name ?? '')) {
  console.error('usage: npm run cms:migration -- <name>   (latin letters, digits, _ and -)');
  process.exit(1);
}
const root = path.resolve(import.meta.dirname, '..', '..');
const { status } = spawnSync(process.execPath, ['--no-warnings', 'node_modules/payload/bin.js', '--disable-transpile', 'migrate:create', name], { cwd: root, stdio: 'inherit' });
if (status !== 0) process.exit(status ?? 1);

const dir = path.join(root, 'src', 'migrations');
for (const file of fs.readdirSync(dir).filter((f) => f.endsWith('.ts'))) {
  const before = fs.readFileSync(path.join(dir, file), 'utf8');
  const after = before
    .replace(/from '(\.\/[\w-]+)'/g, "from '$1.ts'")
    .replace('import { MigrateUpArgs, MigrateDownArgs, sql }', 'import { type MigrateUpArgs, type MigrateDownArgs, sql }');
  if (after !== before) fs.writeFileSync(path.join(dir, file), after);
}
