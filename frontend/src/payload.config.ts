import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { buildConfig } from 'payload';
import { postgresAdapter } from '@payloadcms/db-postgres';
import {
  AlignFeature,
  BlockquoteFeature,
  BoldFeature,
  FixedToolbarFeature,
  HeadingFeature,
  HorizontalRuleFeature,
  InlineToolbarFeature,
  ItalicFeature,
  LinkFeature,
  OrderedListFeature,
  ParagraphFeature,
  StrikethroughFeature,
  UnderlineFeature,
  UnorderedListFeature,
  UploadFeature,
  lexicalEditor,
} from '@payloadcms/richtext-lexical';
import { ru } from '@payloadcms/translations/languages/ru';
import { en } from '@payloadcms/translations/languages/en';
// Explicit .ts extensions: the Payload CLI loads this file with Node's own TypeScript support
// (`--disable-transpile`), which does not resolve extensionless imports. See DEPLOY.md.
import { Users } from './cms/collections/Users.ts';
import { News, Projects } from './cms/collections/News.ts';
import { Media } from './cms/collections/Media.ts';
import { Pages } from './cms/collections/Pages.ts';
import { SupplierTables } from './cms/collections/SupplierTables.ts';
import { SiteSettings } from './cms/collections/SiteSettings.ts';
import { Applications } from './cms/collections/Applications.ts';
import { ApplicationFiles } from './cms/collections/ApplicationFiles.ts';
import { emailAdapter } from './cms/email.ts';
import { migrations } from './migrations/index.ts';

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
  collections: [Applications, ApplicationFiles, News, Projects, Pages, SupplierTables, SiteSettings, Media, Users],
  // Application notices and password resets; without SMTP_HOST Payload only logs them.
  email: emailAdapter(),
  // Resizes library images; larger files are refused rather than kept cut off.
  sharp,
  upload: { limits: { fileSize: 20 * 1024 * 1024 }, abortOnLimit: true },
  // Only what the theme's text styles cover: no code blocks, indentation or block embeds.
  editor: lexicalEditor({
    features: [
      ParagraphFeature(),
      HeadingFeature({ enabledHeadingSizes: ['h2', 'h3', 'h4', 'h5'] }),
      BoldFeature(),
      ItalicFeature(),
      UnderlineFeature(),
      StrikethroughFeature(),
      AlignFeature(),
      UnorderedListFeature(),
      OrderedListFeature(),
      BlockquoteFeature(),
      HorizontalRuleFeature(),
      LinkFeature({ enabledCollections: [] }), // addresses are typed: pages live at their WordPress URLs
      UploadFeature({ enabledCollections: ['media'] }),
      FixedToolbarFeature(),
      InlineToolbarFeature(),
    ],
  }),
  secret: env('PAYLOAD_SECRET'),
  // The schema changes only through migrations (src/migrations): `npm run cms:migration -- <name>` writes one,
  // `npm run payload -- migrate` applies them; the built site applies new ones by itself.
  db: postgresAdapter({
    pool: { connectionString: env('DATABASE_URL') || undefined },
    push: false,
    migrationDir: path.resolve(dirname, 'migrations'),
    prodMigrations: migrations,
  }),
  graphQL: { disable: true },
  telemetry: false,
  // Types are regenerated explicitly (`npm run payload -- generate:types`): the automatic run on dev
  // start spawns the CLI through tsx, which fails on this project's non-ASCII path.
  typescript: { outputFile: path.resolve(dirname, 'payload-types.ts'), autoGenerate: false },
});
