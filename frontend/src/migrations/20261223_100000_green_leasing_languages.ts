import { type MigrateUpArgs, type MigrateDownArgs, sql } from '@payloadcms/db-postgres'

// The Kyrgyz and English "green leasing" pages were filed under Russian in WordPress. Their content files moved to
// their own language (src/content/pages), so the CMS documents and the menu links to them move as well. Data only.
const KY = '%d0%b6%d0%b0%d1%88%d1%8b%d0%bb-%d0%bb%d0%b8%d0%b7%d0%b8%d0%bd%d0%b3';
const PAGES = [
  { wpId: 6030, lang: 'ky', from: `/ru/${KY}/`, to: `/${KY}/` },
  { wpId: 6036, lang: 'en', from: '/ru/green-leasing/', to: '/en/green-leasing/' },
];

async function move(db: MigrateUpArgs['db'], wpId: number, lang: string, from: string, to: string) {
  await db.execute(sql`UPDATE "pages" SET "lang" = ${lang}::"enum_pages_lang", "url" = ${to} WHERE "wp_id" = ${wpId}`);
  await db.execute(sql`UPDATE "_pages_v" SET "version_lang" = ${lang}::"enum__pages_v_version_lang", "version_url" = ${to} WHERE "version_wp_id" = ${wpId}`);
  await db.execute(sql`UPDATE "site_settings_menu" SET "href" = ${to} WHERE "href" = ${from}`);
  await db.execute(sql`UPDATE "site_settings_menu_children" SET "href" = ${to} WHERE "href" = ${from}`);
}

export async function up({ db }: MigrateUpArgs): Promise<void> {
  for (const p of PAGES) await move(db, p.wpId, p.lang, p.from, p.to);
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  for (const p of PAGES) await move(db, p.wpId, 'ru', p.to, p.from);
}
