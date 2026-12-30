import { type MigrateUpArgs, type MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_visits_kind" AS ENUM('view', 'file', 'missing');
  CREATE TYPE "public"."enum_visits_lang" AS ENUM('ky', 'ru', 'en');
  CREATE TYPE "public"."enum_visits_device" AS ENUM('phone', 'tablet', 'desktop');
  CREATE TABLE "visits" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"at" timestamp(3) with time zone NOT NULL,
  	"day" varchar NOT NULL,
  	"kind" "enum_visits_kind" NOT NULL,
  	"path" varchar NOT NULL,
  	"lang" "enum_visits_lang" NOT NULL,
  	"source" varchar,
  	"device" "enum_visits_device" NOT NULL,
  	"visitor" varchar NOT NULL
  );
  
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "visits_id" integer;
  CREATE INDEX "visits_day_idx" ON "visits" USING btree ("day");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_visits_fk" FOREIGN KEY ("visits_id") REFERENCES "public"."visits"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_visits_id_idx" ON "payload_locked_documents_rels" USING btree ("visits_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "visits" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "visits" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_visits_fk";
  
  DROP INDEX "payload_locked_documents_rels_visits_id_idx";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "visits_id";
  DROP TYPE "public"."enum_visits_kind";
  DROP TYPE "public"."enum_visits_lang";
  DROP TYPE "public"."enum_visits_device";`)
}
