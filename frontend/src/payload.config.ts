import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { buildConfig } from 'payload';
import { postgresAdapter } from '@payloadcms/db-postgres';
import { lexicalEditor } from '@payloadcms/richtext-lexical';
import { ru } from '@payloadcms/translations/languages/ru';
import { en } from '@payloadcms/translations/languages/en';
// Explicit .ts extensions: the Payload CLI loads this file with Node's own TypeScript support
// (`--disable-transpile`), which does not resolve extensionless imports. See DEPLOY.md.
import { Users } from './cms/collections/Users.ts';
import { News } from './cms/collections/News.ts';
import { Media } from './cms/collections/Media.ts';

const dirname = path.dirname(fileURLToPath(import.meta.url));

// Read at run time, not checked here: `next build` loads this file without the secrets (the Docker
// image is built without them). Payload refuses to start without a secret, and the database pool
// fails on first use without a URL — both only when the admin panel or a CMS script runs.
const env = (name: string) => process.env[name] ?? '';

export default buildConfig({
  // Admin panel at /admin; the CMS REST API at /cms-api, apart from the site's own /api routes.
  routes: { admin: '/admin', api: '/cms-api' },
  admin: {
    user: Users.slug,
    meta: { titleSuffix: ' — ОАО «ГЛК»' },
    importMap: { baseDir: dirname },
  },
  i18n: { supportedLanguages: { ru, en }, fallbackLanguage: 'ru' },
  collections: [Users, News, Media],
  // Resizes library images; larger files are refused rather than kept cut off.
  sharp,
  upload: { limits: { fileSize: 20 * 1024 * 1024 }, abortOnLimit: true },
  editor: lexicalEditor(),
  secret: env('PAYLOAD_SECRET'),
  db: postgresAdapter({ pool: { connectionString: env('DATABASE_URL') || undefined } }),
  graphQL: { disable: true },
  telemetry: false,
  // Types are regenerated explicitly (`npm run payload -- generate:types`): the automatic run on dev
  // start spawns the CLI through tsx, which fails on this project's non-ASCII path.
  typescript: { outputFile: path.resolve(dirname, 'payload-types.ts'), autoGenerate: false },
});
