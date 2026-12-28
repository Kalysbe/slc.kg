import { type MigrateUpArgs, type MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "news" DROP COLUMN "format";
  ALTER TABLE "_news_v" DROP COLUMN "version_format";
  ALTER TABLE "projects" DROP COLUMN "format";
  ALTER TABLE "_projects_v" DROP COLUMN "version_format";
  DROP TYPE "public"."enum_news_format";
  DROP TYPE "public"."enum__news_v_version_format";
  DROP TYPE "public"."enum_projects_format";
  DROP TYPE "public"."enum__projects_v_version_format";`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_news_format" AS ENUM('visual', 'html');
  CREATE TYPE "public"."enum__news_v_version_format" AS ENUM('visual', 'html');
  CREATE TYPE "public"."enum_projects_format" AS ENUM('visual', 'html');
  CREATE TYPE "public"."enum__projects_v_version_format" AS ENUM('visual', 'html');
  ALTER TABLE "news" ADD COLUMN "format" "enum_news_format" DEFAULT 'visual';
  ALTER TABLE "_news_v" ADD COLUMN "version_format" "enum__news_v_version_format" DEFAULT 'visual';
  ALTER TABLE "projects" ADD COLUMN "format" "enum_projects_format" DEFAULT 'visual';
  ALTER TABLE "_projects_v" ADD COLUMN "version_format" "enum__projects_v_version_format" DEFAULT 'visual';`)
}
